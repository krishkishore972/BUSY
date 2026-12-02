import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardOverview } from "../components/dashboard/dashboard-overview.tsx";
import { WeeklyVolume } from "../components/dashboard/weekly-volume.tsx";
import type { DashboardReport } from "../lib/dashboard/read-dashboard.ts";

const weeks = ["2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02",
  "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];
function report(): DashboardReport {
  return {
    asOf: new Date("2026-12-02T09:00:00Z"),
    timeZone: "Asia/Kolkata",
    window: { dayStart: "", weekStart: "", chartStart: "", dayLabel: "2026-12-02", weekLabel: "2026-11-30", weeks },
    headlines: { activeItems: 12, lowStockItems: 3, movementsToday: 7, distinctItemsThisWeek: 4 },
    categories: [
      { id: "category", name: "Mixed category", unit: "pieces", quantity: "1000000000000000.001" },
      { id: "category", name: "Mixed category", unit: "litres", quantity: "2.5" },
    ],
    locations: [
      { id: "location-a", name: "Same site", unit: "pieces", quantity: "1" },
      { id: "location-b", name: "Same site", unit: null, quantity: "0" },
    ],
    series: [{
      unit: "pieces",
      weeks: weeks.map((week, index) => ({ week, receipts: index === 0 ? "1.125" : "0", issues: "0" })),
    }],
  };
}

test("dashboard markup preserves exact quantities, distinct units and duplicate site identities", () => {
  const html = renderToStaticMarkup(createElement(DashboardOverview, { report: report() }));
  for (const text of ["1000000000000000.001", "litres", "pieces", "2.5",
    "location-a", "location-b", "No active stock recorded", "Includes dismissed alerts"]) {
    assert.ok(html.includes(text), `Missing ${text}`);
  }
  assert.match(html, /href="\/stock\?lowStock=true"/);
  assert.match(html, /Asia\/Kolkata/);
  assert.match(html, /Weeks start Monday/);
  assert.match(html, /Distinct items/);
});

test("empty dashboard shows honest zero counts and all eight no-activity weeks", () => {
  const empty = report();
  empty.categories = [];
  empty.locations = [];
  empty.series = [];
  empty.headlines = { activeItems: 0, lowStockItems: 0, movementsToday: 0, distinctItemsThisWeek: 0 };
  const html = renderToStaticMarkup(createElement(DashboardOverview, { report: empty }));
  assert.match(html, /No receipt or issue activity/);
  assert.match(html, /No category groups yet/);
  assert.match(html, /No location groups yet/);
  for (const week of weeks) assert.ok(html.includes(week));
  assert.equal((html.match(/No activity/g) ?? []).length, 8);
  assert.ok(!html.includes("bg-amber-50"));
});

test("chart renders exact table, matching legend colours and accessible SVG without title hoisting", () => {
  const html = renderToStaticMarkup(createElement(WeeklyVolume, { series: report().series[0] }));
  assert.match(html, /role="img"/);
  assert.match(html, /aria-label="Eight-week receipt and issue volumes/);
  assert.match(html, /<desc>/);
  assert.doesNotMatch(html, /<title[\s>]/);
  assert.match(html, /fill="#0f766e"/);
  assert.match(html, /fill="#c2410c"/);
  assert.ok(html.includes("1.125"));
  assert.match(html, /This week/);
  assert.match(html, /Each unit chart has its own scale/);
  assert.equal((html.match(/scope="row"/g) ?? []).length, 8);
});
