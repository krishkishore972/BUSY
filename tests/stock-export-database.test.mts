// Explicit integration suite: synthetic catalogue/ledger rows all roll back.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { buildStockCsv, readStockExport } from "../lib/stock/export.ts";

test("stock export includes every item/location pair, archived stock, zero balances and exact ledger sums (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const marker = randomUUID();
  const email = `export-${marker}@example.invalid`;
  const itemIds: string[] = [];
  const categoryIds: string[] = [];
  const locationIds: string[] = [];
  const rollback = new Error("Intentional stock export rollback");
  try {
    try {
      await prisma.$transaction(async (tx) => {
        const manager = await tx.user.create({ data: { name: "Export test manager", email, role: "MANAGER" } });
        const category = await tx.category.create({ data: { name: `Export-${marker}`, createdById: manager.id } });
        categoryIds.push(category.id);
        // Duplicate names are allowed; IDs must keep the exported rows distinct.
        const warehouse = await tx.location.create({ data: { name: `Site-${marker}`, createdById: manager.id } });
        const store = await tx.location.create({ data: { name: `Site-${marker}`, createdById: manager.id } });
        const empty = await tx.location.create({ data: { name: `Empty-${marker}`, createdById: manager.id } });
        locationIds.push(warehouse.id, store.id, empty.id);
        const base = { description: "", categoryId: category.id, createdById: manager.id };
        const a = await tx.item.create({ data: { ...base, sku: `A-${marker}`, name: `Export A ${marker}`, unitOfMeasure: "pieces", reorderLevel: "5" } });
        const b = await tx.item.create({ data: { ...base, sku: `B-${marker}`, name: `Export B ${marker}`, unitOfMeasure: "litres", reorderLevel: "2.5" } });
        const archived = await tx.item.create({ data: { ...base, sku: `C-${marker}`, name: `Export archived ${marker}`, unitOfMeasure: "pieces", reorderLevel: "0", archivedAt: new Date() } });
        const formula = await tx.item.create({ data: { ...base, sku: `D-${marker}`, name: "=SUM(A1)", unitOfMeasure: "pieces", reorderLevel: "0" } });
        itemIds.push(a.id, b.id, archived.id, formula.id);
        const movement = (itemId: string, extra: Partial<Prisma.StockMovementCreateManyInput>) => ({
          itemId, kind: "RECEIPT" as const, quantity: "1", locationId: warehouse.id,
          recordedById: manager.id, requestId: randomUUID(), ...extra,
        });
        await tx.stockMovement.createMany({ data: [
          movement(a.id, { quantity: "10" }),
          movement(a.id, { kind: "ISSUE", quantity: "2" }),
          movement(a.id, { kind: "TRANSFER", quantity: "3", locationId: null, sourceLocationId: warehouse.id, destinationLocationId: store.id }),
          movement(a.id, { kind: "ADJUSTMENT", quantity: "-0.125", reason: "Synthetic count" }),
          movement(b.id, { quantity: "2.5", locationId: store.id }),
          movement(archived.id, { quantity: "4" }),
          movement(archived.id, { quantity: "2", locationId: store.id }),
          movement(archived.id, { kind: "ISSUE", quantity: "1", locationId: store.id }),
        ] });
        const rows = (await readStockExport(tx)).filter((row) =>
          itemIds.includes(row.itemId) && locationIds.includes(row.locationId));
        assert.equal(rows.length, 12);
        const find = (itemId: string, locationId: string) => rows.find((row) => row.itemId === itemId && row.locationId === locationId);
        assert.equal(find(a.id, warehouse.id)?.onHand, "4.875");
        assert.equal(find(a.id, store.id)?.onHand, "3");
        assert.equal(find(a.id, empty.id)?.onHand, "0");
        assert.equal(find(b.id, store.id)?.onHand, "2.5");
        assert.equal(find(b.id, warehouse.id)?.onHand, "0");
        assert.equal(find(archived.id, warehouse.id)?.onHand, "4");
        assert.equal(find(archived.id, store.id)?.onHand, "1");
        assert.equal(find(archived.id, empty.id)?.onHand, "0");
        assert.equal(find(formula.id, warehouse.id)?.onHand, "0");
        assert.equal(find(archived.id, warehouse.id)?.archived, true);
        assert.equal(find(a.id, warehouse.id)?.archived, false);
        assert.equal(rows.filter((row) => row.locationId === warehouse.id).length, 4);
        assert.equal(rows.filter((row) => row.locationId === store.id).length, 4);
        assert.equal(rows.filter((row) => row.locationId === empty.id).length, 4);
        const csv = buildStockCsv(rows);
        const lines = csv.split("\r\n");
        assert.equal(lines.length, 14);
        assert.match(csv, /"Export A .*",.*,4\.875,false/);
        assert.match(csv, /"Export archived .*",.*,4,true/);
        assert.ok(csv.includes('"\'=SUM(A1)"'), "Formula-like item names must be neutralized");
        assert.equal(new Set(rows.map((row) => row.locationId)).size, 3);
        throw rollback;
      }, { isolationLevel: "RepeatableRead", timeout: 120_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.equal(await prisma.item.count({ where: { id: { in: itemIds } } }), 0);
    assert.equal(await prisma.stockMovement.count({ where: { itemId: { in: itemIds } } }), 0);
    assert.equal(await prisma.category.count({ where: { id: { in: categoryIds } } }), 0);
    assert.equal(await prisma.location.count({ where: { id: { in: locationIds } } }), 0);
    assert.equal(await prisma.user.count({ where: { email } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
