import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { reportingWindowSql, BUSINESS_TIME_ZONE } from "../lib/dashboard/reporting-window.ts";
import { readDashboard, dashboardQueries } from "../lib/dashboard/read-dashboard.ts";
import { maximumVolume, volumeBarHeight } from "../lib/dashboard/chart-math.ts";

const clock = new Date("2020-01-01T06:00:00Z");
const weeks = ["2019-11-11", "2019-11-18", "2019-11-25", "2019-12-02", "2019-12-09", "2019-12-16", "2019-12-23", "2019-12-30"];
const window = {
  dayStart: "2019-12-31T18:30:00.000Z", weekStart: "2019-12-29T18:30:00.000Z",
  chartStart: "2019-11-10T18:30:00.000Z", dayLabel: "2020-01-01", weekLabel: "2019-12-30", weeks,
};

test("reporting-window SQL uses bound IST clock, local truncation and Monday-based eight-week slots", () => {
  assert.equal(BUSINESS_TIME_ZONE, "Asia/Kolkata");
  const sql = reportingWindowSql(clock);
  assert.ok(sql.values.includes(clock.toISOString()));
  assert.ok(sql.values.includes("Asia/Kolkata"));
  assert.match(sql.text, /date_trunc\('day', local_time\)/);
  assert.match(sql.text, /date_trunc\('week', local_time\)/);
  assert.match(sql.text, /interval '7 weeks'/);
  assert.match(sql.text, /generate_series/);
  assert.ok(!sql.text.includes(clock.toISOString()));
  assert.throws(() => reportingWindowSql(new Date("invalid")), /Invalid dashboard clock/);
});

test("dashboard query contracts distinguish true low stock, business operations and receipt/issue volumes", () => {
  const sql = dashboardQueries(window, clock);
  assert.match(sql.headlines.text, /COUNT\(DISTINCT "itemId"\)/);
  assert.match(sql.headlines.text, /COALESCE\(t.quantity, 0::numeric\) <= i\."reorderLevel"/);
  assert.ok(!sql.headlines.text.includes("low_stock_episode"));
  assert.ok(sql.headlines.values.includes(window.dayStart));
  assert.ok(sql.headlines.values.includes(window.weekStart));
  assert.ok(sql.headlines.values.includes(clock.toISOString()));
  assert.match(sql.headlines.text, /"recordedAt" >=/);
  assert.match(sql.headlines.text, /"recordedAt" </);
  assert.match(sql.locations.text, /"sourceLocationId"/);
  assert.match(sql.locations.text, /"destinationLocationId"/);
  assert.match(sql.categories.text, /GROUP BY.*"unitOfMeasure"/);
  assert.match(sql.weekly.text, /IN \('RECEIPT', 'ISSUE'\)/);
  assert.match(sql.weekly.text, /CROSS JOIN weeks/);
  assert.match(sql.weekly.text, /GROUP BY 1, 2/);
  assert.ok(sql.weekly.values.includes(BUSINESS_TIME_ZONE));
  assert.ok(sql.weekly.values.includes(window.chartStart));
});

test("dashboard reads five sequential queries and preserves exact quantities and unit groups", async () => {
  let busy = false;
  let index = 0;
  const results = [
    [window],
    [{ activeItems: "3", lowStockItems: "2", movementsToday: "6", distinctItemsThisWeek: "3" }],
    [
      { id: "category", name: "Mixed", unit: "pieces", quantity: "1000000000000000.001" },
      { id: "category", name: "Mixed", unit: "litres", quantity: "2.500" },
    ],
    [{ id: "location", name: "Warehouse", unit: null, quantity: "0" }],
    [
      { unit: "pieces", week: weeks[0], receipts: "1.125", issues: "0.000" },
      { unit: "pieces", week: weeks[1], receipts: "0.000", issues: "0.125" },
      { unit: "litres", week: weeks[0], receipts: "2.500", issues: "0.000" },
    ],
  ];
  const report = await readDashboard({ $queryRaw: async () => {
    assert.equal(busy, false, "Dashboard overlapped queries on one pg connection");
    busy = true;
    await new Promise((resolve) => setImmediate(resolve));
    busy = false;
    return results[index++];
  } }, clock);
  assert.equal(index, 5);
  assert.deepEqual(report.headlines, { activeItems: 3, lowStockItems: 2, movementsToday: 6, distinctItemsThisWeek: 3 });
  assert.equal(report.categories[0].quantity, "1000000000000000.001");
  assert.equal(report.categories[1].quantity, "2.5");
  assert.equal(report.locations[0].unit, null);
  assert.equal(report.series.length, 2);
  assert.equal(report.series[0].weeks[1].issues, "0.125");
  assert.equal(report.asOf.toISOString(), clock.toISOString());
  assert.notEqual(report.asOf, clock);
});

test("dashboard empty results remain honest and invalid clocks/counts fail instead of showing fake zero", async () => {
  const zero = { activeItems: "0", lowStockItems: "0", movementsToday: "0", distinctItemsThisWeek: "0" };
  let calls = 0;
  const report = await readDashboard({ $queryRaw: async () => {
    calls++;
    return calls === 1 ? [window] : calls === 2 ? [zero] : [];
  } }, clock);
  assert.equal(report.headlines.activeItems, 0);
  assert.deepEqual(report.series, []);
  assert.equal(report.window.weeks.length, 8);
  for (const value of ["9007199254740992", "-1", "not-a-count"]) {
    let step = 0;
    await assert.rejects(() => readDashboard({ $queryRaw: async () => {
      step++;
      return step === 1 ? [window] : step === 2 ? [{ ...zero, activeItems: value }] : [];
    } }, clock), /safe display/);
  }
  await assert.rejects(() => readDashboard({ $queryRaw: async () => assert.fail("Invalid clock reached DB") }, new Date("invalid")), /Invalid dashboard clock/);
  await assert.rejects(() => readDashboard({ $queryRaw: async () => { throw new Error("database unavailable"); } }, clock), /database unavailable/);
});

test("chart avoids SVG title elements that React 19 hoists as document metadata", async () => {
  const source = await readFile(new URL("../components/dashboard/weekly-volume.tsx", import.meta.url), "utf8");
  assert.ok(!/<title[\s>]/.test(source), "SVG title elements can cause a hydration mismatch");
  assert.match(source, /aria-label=/);
  assert.match(source, /<desc>/);
});

test("chart scaling only converts bounded coordinates and handles zeros and large fractional totals", () => {
  const maximum = maximumVolume([
    { receipts: "1000000000000000.001", issues: "0.001" }, { receipts: "0", issues: "2.5" },
  ]);
  assert.equal(maximum, BigInt("1000000000000000001"));
  assert.equal(volumeBarHeight("1000000000000000.001", maximum), 120);
  assert.equal(volumeBarHeight("0.001", maximum), 1);
  assert.equal(volumeBarHeight("0", maximum), 0);
  assert.equal(volumeBarHeight("-1", maximum), 0);
  assert.equal(volumeBarHeight("1", BigInt(0)), 0);
  assert.equal(maximumVolume([]), BigInt(0));
  assert.equal(volumeBarHeight("100", BigInt(1)), 120);
});
