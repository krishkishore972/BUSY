// Frozen-clock reporting fixtures, deliberately rolled back with their ledger rows.
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { readDashboard } from "../lib/dashboard/read-dashboard.ts";
import { reportingWindowSql, type ReportingWindow } from "../lib/dashboard/reporting-window.ts";

test("dashboard IST boundaries, unique activity, unit-separated exact stock, historical volumes and zero weeks (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const marker = randomUUID();
  const email = `dashboard-${marker}@example.invalid`;
  const itemIds: string[] = [];
  const categoryIds: string[] = [];
  const locationIds: string[] = [];
  const rollback = new Error("Intentional dashboard rollback");
const clock = new Date("2020-01-01T06:00:00Z");
  try {
    try {
      await prisma.$transaction(async (tx) => {
        // Exercise timezone independence from the database/session's default.
        await tx.$executeRawUnsafe("SET LOCAL TIME ZONE 'America/New_York'");
        const windows = [
          { instant: "2019-12-29T18:29:59.999Z", day: "2019-12-29", week: "2019-12-23" },
          { instant: "2019-12-29T18:30:00.000Z", day: "2019-12-30", week: "2019-12-30" },
          { instant: "2020-01-01T18:29:59.999Z", day: "2020-01-01", week: "2019-12-30" },
          { instant: "2020-01-01T18:30:00.000Z", day: "2020-01-02", week: "2019-12-30" },
          { instant: "2020-01-05T18:30:00.000Z", day: "2020-01-06", week: "2020-01-06" },
        ];
        for (const fixture of windows) {
          const [window] = await tx.$queryRaw<ReportingWindow[]>(reportingWindowSql(new Date(fixture.instant)));
          assert.equal(window.dayLabel, fixture.day);
          assert.equal(window.weekLabel, fixture.week);
          assert.equal(window.weeks.length, 8);
          assert.equal(window.weeks[7], fixture.week);
          assert.equal(window.dayStart, new Date(`${fixture.day}T00:00:00+05:30`).toISOString());
          assert.equal(window.weekStart, new Date(`${fixture.week}T00:00:00+05:30`).toISOString());
        }
        const baseline = await readDashboard(tx, clock);
        assert.equal(baseline.window.dayStart, "2019-12-31T18:30:00.000Z");
        assert.equal(baseline.window.weekStart, "2019-12-29T18:30:00.000Z");
        assert.equal(baseline.window.chartStart, "2019-11-10T18:30:00.000Z");
        assert.deepEqual(baseline.window.weeks, ["2019-11-11", "2019-11-18", "2019-11-25", "2019-12-02", "2019-12-09", "2019-12-16", "2019-12-23", "2019-12-30"]);
        const manager = await tx.user.create({ data: { name: "Dashboard test manager", email, role: "MANAGER" } });
        const category = await tx.category.create({ data: { name: `Mixed-${marker}`, createdById: manager.id } });
        const emptyCategory = await tx.category.create({ data: { name: `Empty-${marker}`, createdById: manager.id } });
        categoryIds.push(category.id, emptyCategory.id);
        // Duplicate location names must remain separate by ID.
        const warehouse = await tx.location.create({ data: { name: `Site-${marker}`, createdById: manager.id } });
        const store = await tx.location.create({ data: { name: `Site-${marker}`, createdById: manager.id } });
        const emptyLocation = await tx.location.create({ data: { name: `Empty site-${marker}`, createdById: manager.id } });
        locationIds.push(warehouse.id, store.id, emptyLocation.id);
        const base = { description: "", categoryId: category.id, createdById: manager.id };
        const a = await tx.item.create({ data: { ...base, sku: `A-${marker}`, name: "Dashboard pieces", unitOfMeasure: "pieces", reorderLevel: "5" } });
        const b = await tx.item.create({ data: { ...base, sku: `B-${marker}`, name: "Dashboard liquid", unitOfMeasure: "litres", reorderLevel: "2.5" } });
        const c = await tx.item.create({ data: { ...base, sku: `C-${marker}`, name: "Dashboard zero", unitOfMeasure: "pieces", reorderLevel: "0" } });
        const archived = await tx.item.create({ data: { ...base, sku: `D-${marker}`, name: "Dashboard archived", unitOfMeasure: "pieces", reorderLevel: "10000", archivedAt: new Date() } });
        itemIds.push(a.id, b.id, c.id, archived.id);
        const movement = (itemId: string, time: string, extra: Partial<Prisma.StockMovementCreateManyInput>) => ({
          itemId, kind: "RECEIPT" as const, quantity: "1", locationId: warehouse.id,
          recordedById: manager.id, requestId: randomUUID(), recordedAt: new Date(time), ...extra,
        });
        // Explicit-offset fixture inserts avoid the adapter's Date serializer
        // shifting test instants when this session deliberately is not UTC.
        const insertMovements = async (rows: Prisma.StockMovementCreateManyInput[]) => {
          for (const row of rows) {
            const recordedAt = row.recordedAt instanceof Date ? row.recordedAt.toISOString() : row.recordedAt;
            await tx.$executeRaw`
              INSERT INTO "stock_movement" ("id", "itemId", "kind", "quantity", "locationId",
                "sourceLocationId", "destinationLocationId", "reason", "recordedById", "recordedAt", "requestId")
              VALUES (${row.id ?? randomUUID()}::uuid, ${row.itemId}::uuid, ${row.kind}::"MovementKind",
                ${String(row.quantity)}::numeric, ${row.locationId ?? null}::uuid, ${row.sourceLocationId ?? null}::uuid,
                ${row.destinationLocationId ?? null}::uuid, ${row.reason ?? null}, ${row.recordedById}::uuid,
                ${recordedAt}::timestamptz, ${row.requestId}::uuid)
            `;
          }
        };
        await insertMovements([
          movement(a.id, "2019-11-10T18:29:59.999Z", { quantity: "100" }),
          movement(a.id, "2019-11-10T18:30:00Z", { quantity: "10" }),
          movement(a.id, "2019-12-24T06:00:00Z", { kind: "ISSUE", quantity: "5" }),
          movement(a.id, "2019-12-29T18:29:59.999Z", { quantity: "2" }),
          movement(a.id, "2019-12-29T18:30:00Z", { quantity: "3" }),
          movement(a.id, "2019-12-31T18:29:59.999Z", { kind: "ISSUE" }),
          movement(a.id, "2019-12-31T18:30:00Z", { kind: "TRANSFER", quantity: "7", locationId: null, sourceLocationId: warehouse.id, destinationLocationId: store.id }),
          movement(a.id, "2019-12-31T19:00:00Z", { kind: "ISSUE", quantity: "4" }),
          movement(a.id, "2020-01-01T01:00:00Z", { kind: "ADJUSTMENT", quantity: "-0.125", reason: "Synthetic count" }),
          movement(a.id, "2020-01-01T02:00:00Z", { quantity: "0.125" }),
          movement(b.id, "2020-01-01T03:00:00Z", { quantity: "2.5" }),
          movement(archived.id, "2019-12-30T06:00:00Z", { quantity: "9" }),
          movement(archived.id, "2020-01-01T04:00:00Z", { kind: "ISSUE" }),
          movement(archived.id, "2020-01-01T06:00:00Z", { quantity: "500" }),
          movement(archived.id, "2020-01-01T07:00:00Z", { kind: "ISSUE", quantity: "100" }),
        ]);
        // A dismissed low-stock episode must not reduce true low-stock count.
        await tx.lowStockEpisode.create({ data: { itemId: b.id, dismissedAt: new Date(), dismissedById: manager.id } });
        const report = await readDashboard(tx, clock);
        assert.equal(report.headlines.activeItems, baseline.headlines.activeItems + 3);
        assert.equal(report.headlines.lowStockItems, baseline.headlines.lowStockItems + 2);
        assert.equal(report.headlines.movementsToday, baseline.headlines.movementsToday + 6);
        assert.equal(report.headlines.distinctItemsThisWeek, baseline.headlines.distinctItemsThisWeek + 3);
        const categoryRows = report.categories.filter((row) => row.id === category.id);
        assert.equal(categoryRows.length, 2);
        assert.equal(categoryRows.find((row) => row.unit === "pieces")?.quantity, "105");
        assert.equal(categoryRows.find((row) => row.unit === "litres")?.quantity, "2.5");
        assert.equal(report.categories.find((row) => row.id === emptyCategory.id)?.unit, null);
        assert.equal(report.categories.find((row) => row.id === emptyCategory.id)?.quantity, "0");
        assert.equal(report.locations.find((row) => row.id === warehouse.id && row.unit === "pieces")?.quantity, "98");
        assert.equal(report.locations.find((row) => row.id === warehouse.id && row.unit === "litres")?.quantity, "2.5");
        assert.equal(report.locations.find((row) => row.id === store.id && row.unit === "pieces")?.quantity, "7");
        assert.equal(report.locations.find((row) => row.id === emptyLocation.id)?.quantity, "0");
        assert.equal(report.locations.find((row) => row.id === emptyLocation.id)?.unit, null);
        const chart = (unit: string, week: string) => report.series.find((series) => series.unit === unit)?.weeks.find((row) => row.week === week);
        const previousChart = (unit: string, week: string) => baseline.series.find((series) => series.unit === unit)?.weeks.find((row) => row.week === week);
        const units = (value: string) => {
          const [whole, fraction = ""] = value.split(".");
          return BigInt(whole) * BigInt(1000) + BigInt(fraction.padEnd(3, "0"));
        };
        const assertVolumeDelta = (unit: string, week: string, receipts: string, issues: string) => {
          assert.equal(units(chart(unit, week)!.receipts) - units(previousChart(unit, week)?.receipts ?? "0"), units(receipts));
          assert.equal(units(chart(unit, week)!.issues) - units(previousChart(unit, week)?.issues ?? "0"), units(issues));
        };
        assertVolumeDelta("pieces", "2019-11-11", "10", "0");
        assertVolumeDelta("pieces", "2019-12-23", "2", "5");
        assertVolumeDelta("pieces", "2019-12-30", "12.125", "6");
        assertVolumeDelta("litres", "2019-12-30", "2.5", "0");
        for (const series of report.series) {
          assert.equal(series.weeks.length, 8);
          assert.deepEqual(series.weeks.map((row) => row.week), report.window.weeks);
        }
        for (const week of ["2019-11-18", "2019-11-25", "2019-12-02", "2019-12-09", "2019-12-16"]) {
          assertVolumeDelta("pieces", week, "0", "0");
        }
        assert.equal(await tx.stockMovement.count({ where: { itemId: { in: itemIds } } }), 15);
        assert.equal(await tx.lowStockEpisode.count({ where: { itemId: { in: itemIds } } }), 1);

        // Aggregated numeric output can exceed one movement's precision.
        const precise = await tx.item.create({ data: { ...base, sku: `P-${marker}`, name: "Dashboard precision",
          unitOfMeasure: `precision-${marker}`, reorderLevel: "0" } });
        itemIds.push(precise.id);
        await insertMovements([
          movement(precise.id, "2020-01-01T05:00:00Z", { quantity: "999999999999999.999" }),
          movement(precise.id, "2020-01-01T05:00:01Z", { quantity: "0.002" }),
        ]);
        const exact = await readDashboard(tx, clock);
        assert.equal(exact.categories.find((row) => row.unit === `precision-${marker}`)?.quantity, "1000000000000000.001");
        assert.equal(exact.series.find((series) => series.unit === `precision-${marker}`)?.weeks[7].receipts, "1000000000000000.001");
        throw rollback;
      }, { isolationLevel: "RepeatableRead", timeout: 120_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.equal(await prisma.item.count({ where: { id: { in: itemIds } } }), 0);
    assert.equal(await prisma.stockMovement.count({ where: { itemId: { in: itemIds } } }), 0);
    assert.equal(await prisma.lowStockEpisode.count({ where: { itemId: { in: itemIds } } }), 0);
    assert.equal(await prisma.category.count({ where: { id: { in: categoryIds } } }), 0);
    assert.equal(await prisma.location.count({ where: { id: { in: locationIds } } }), 0);
    assert.equal(await prisma.user.count({ where: { email } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
