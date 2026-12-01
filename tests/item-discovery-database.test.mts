// Explicit integration suite: synthetic catalogue/ledger rows all roll back.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../generated/prisma/client.ts";
import { itemDiscoverySchema, type ItemDiscoveryFilters } from "../lib/validations/item-discovery.ts";
import { readItemDiscovery, DiscoveryFilterError } from "../lib/items/discovery.ts";

test("server-side discovery filters, exact stock scopes, literal search, numeric sorts and stable pages (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const marker = randomUUID();
  const email = `discovery-${marker}@example.invalid`;
  const rollback = new Error("Intentional discovery rollback");
  const itemIds: string[] = [];
  const categoryIds: string[] = [];
  const locationIds: string[] = [];
  try {
    try {
      await prisma.$transaction(async (tx) => {
        const manager = await tx.user.create({ data: { name: "Discovery test", email, role: "MANAGER" } });
        const categoryA = await tx.category.create({ data: { name: `Cables-${marker}`, createdById: manager.id } });
        const categoryB = await tx.category.create({ data: { name: `Other-${marker}`, createdById: manager.id } });
        categoryIds.push(categoryA.id, categoryB.id);
        const warehouse = await tx.location.create({ data: { name: "Discovery warehouse", createdById: manager.id } });
        const store = await tx.location.create({ data: { name: "Discovery store", createdById: manager.id } });
        locationIds.push(warehouse.id, store.id);
        const base = { description: "", unitOfMeasure: "pieces", createdById: manager.id };
        const a = await tx.item.create({ data: { ...base, sku: `CAB-${marker}`, name: `Alpha ${marker}`, categoryId: categoryA.id, reorderLevel: "5" } });
        const b = await tx.item.create({ data: { ...base, sku: `B-${marker}`, name: `Beta ${marker}`, categoryId: categoryA.id, reorderLevel: "3" } });
        const c = await tx.item.create({ data: { ...base, sku: `C-${marker}`, name: `Gamma ${marker}`, categoryId: categoryB.id, reorderLevel: "0" } });
        const d = await tx.item.create({ data: { ...base, sku: `D-${marker}`, name: `Delta ${marker}`, categoryId: categoryB.id, reorderLevel: "1", archivedAt: new Date() } });
        itemIds.push(a.id, b.id, c.id, d.id);
        // Sequential Prisma calls on this transaction connection (pg 9 compatible).
        for (let index = 0; index < 22; index++) {
          const row = await tx.item.create({ data: { ...base, sku: `T-${index}-${marker}`,
            name: index === 0 ? `Tie ${marker}%_\\'` : `Tie ${marker}`, categoryId: categoryB.id, reorderLevel: "2.5" } });
          itemIds.push(row.id);
        }
        const movement = (itemId: string, extra: Partial<Prisma.StockMovementCreateManyInput>) => ({
          itemId, kind: "RECEIPT" as const, quantity: "1", locationId: warehouse.id,
          recordedById: manager.id, requestId: randomUUID(), ...extra,
        });
        await tx.stockMovement.createMany({ data: [
          movement(a.id, { quantity: "10" }),
          movement(a.id, { kind: "TRANSFER", quantity: "8", locationId: null, sourceLocationId: warehouse.id, destinationLocationId: store.id }),
          movement(b.id, { quantity: "3" }), movement(b.id, { kind: "ISSUE", quantity: "1" }),
          movement(d.id, { quantity: "0.5", locationId: store.id }),
          movement(d.id, { kind: "ADJUSTMENT", quantity: "-0.125", reason: "Synthetic count", locationId: store.id }),
        ] });
        const find = (extra: Partial<ItemDiscoveryFilters> = {}) =>
          readItemDiscovery(tx, itemDiscoverySchema.parse({ q: marker, ...extra }));
        const active = await find();
        assert.equal(active.total, 25);
        assert.equal(active.rows.length, 20);
        assert.equal((await find({ status: "all" })).total, 26);
        const archived = await find({ status: "archived" });
        assert.equal(archived.total, 1);
        assert.equal(archived.rows[0].id, d.id);
        assert.equal(archived.rows[0].onHand, "0.375");
        assert.equal((await find({ categoryId: categoryA.id })).total, 2);
        assert.equal((await find({ categoryId: categoryB.id })).total, 23);
        const nameSearch = await find({ q: `aLpHa ${marker.toUpperCase()}` });
        assert.equal(nameSearch.total, 1);
        assert.equal(nameSearch.rows[0].id, a.id);
        assert.equal((await find({ q: `cab-${marker.toUpperCase()}` })).rows[0].id, a.id);
        assert.equal((await find({ q: ` ${marker} ` })).total, 25);
        for (const q of ["%", "_", "\\", "'"]) {
          const literal = await find({ q, categoryId: categoryB.id });
          assert.equal(literal.total, 1, `literal ${q}`);
        }
        assert.equal((await find({ q: "x' OR TRUE --", categoryId: categoryB.id })).total, 0);
        assert.equal((await find({ q: "no matching search", categoryId: categoryA.id })).total, 0);

        const globalCategory = await find({ categoryId: categoryA.id });
        assert.deepEqual(Object.fromEntries(globalCategory.rows.map((row) => [row.id, row.onHand])), { [a.id]: "10", [b.id]: "2" });
        const localCategory = await find({ categoryId: categoryA.id, locationId: warehouse.id });
        assert.deepEqual(Object.fromEntries(localCategory.rows.map((row) => [row.id, row.onHand])), { [a.id]: "2", [b.id]: "2" });
        const storeCategory = await find({ categoryId: categoryA.id, locationId: store.id });
        assert.deepEqual(Object.fromEntries(storeCategory.rows.map((row) => [row.id, row.onHand])), { [a.id]: "8", [b.id]: "0" });
        assert.equal((await find({ categoryId: categoryB.id, q: `Gamma ${marker}`, locationId: warehouse.id })).rows[0].onHand, "0");
        assert.equal((await find({ lowStock: "true" })).total, 24);
        assert.equal((await find({ lowStock: "true", locationId: warehouse.id })).total, 25);
        assert.equal((await find({ lowStock: "true", locationId: store.id })).total, 24);
        assert.equal((await find({ categoryId: categoryA.id, lowStock: "true" })).rows[0].id, b.id);
        assert.equal((await find({ categoryId: categoryA.id, lowStock: "true", locationId: warehouse.id })).total, 2);
        assert.equal((await find({ categoryId: categoryA.id, lowStock: "true", locationId: store.id })).rows[0].id, b.id);
        const storeSort = await find({ categoryId: categoryA.id, locationId: store.id, sort: "onHand", direction: "asc" });
        assert.deepEqual(storeSort.rows.map((row) => row.id), [b.id, a.id]);
        const combinedFilters = await find({ q: `Delta ${marker}`, status: "archived", categoryId: categoryB.id,
          locationId: store.id, lowStock: "true", sort: "onHand", direction: "desc" });
        assert.equal(combinedFilters.total, 1);
        assert.equal(combinedFilters.rows[0].id, d.id);
        assert.equal(combinedFilters.rows[0].onHand, "0.375");
        // Equality (zero stock and zero threshold) is low, including never-stocked items.
        assert.equal((await find({ q: `Gamma ${marker}`, lowStock: "true" })).total, 1);

        for (const sort of ["name", "onHand", "reorderLevel"] as const) {
          for (const direction of ["asc", "desc"] as const) {
            const first = await find({ sort, direction });
            const second = await find({ sort, direction, page: 2 });
            const again = await find({ sort, direction });
            assert.equal(first.total, 25);
            assert.equal(second.total, 25);
            assert.equal(second.rows.length, 5);
            const combined = [...first.rows, ...second.rows];
            assert.equal(new Set(combined.map((row) => row.id)).size, 25);
            assert.deepEqual(first.rows.map((row) => row.id), again.rows.map((row) => row.id));
            for (let index = 1; index < combined.length; index++) {
              const previous = combined[index - 1];
              const current = combined[index];
              if (sort !== "name") {
                const left = new Prisma.Decimal(previous[sort]);
                const right = new Prisma.Decimal(current[sort]);
                assert.ok(direction === "asc" ? left.lte(right) : left.gte(right));
                if (left.eq(right)) assert.ok(previous.id < current.id);
              } else if (previous.name.toLowerCase() === current.name.toLowerCase()) {
                assert.ok(previous.id < current.id);
              }
            }
            if (sort === "onHand" && direction === "desc") {
              assert.equal(combined[0].id, a.id);
              assert.equal(combined[1].id, b.id);
            }
            if (sort === "name") {
              const orderedIds = combined.map((row) => row.id);
              assert.deepEqual(direction === "asc" ? orderedIds.slice(0, 3) : orderedIds.slice(-3), direction === "asc"
                ? [a.id, b.id, c.id] : [c.id, b.id, a.id]);
            }
          }
        }
        const clamped = await find({ page: 999 });
        assert.equal(clamped.page, 2);
        assert.equal(clamped.rows.length, 5);
        const empty = await find({ q: `absent-${marker}`, page: 99 });
        assert.equal(empty.page, 1);
        assert.equal(empty.totalPages, 1);
        assert.equal(empty.total, 0);
        for (const field of ["categoryId", "locationId"] as const) {
          await assert.rejects(() => find({ [field]: randomUUID() }),
            (error: unknown) => error instanceof DiscoveryFilterError && error.field === field);
        }
        await assert.rejects(() => readItemDiscovery(tx, { ...itemDiscoverySchema.parse({}), sort: "DROP TABLE item" } as unknown as ItemDiscoveryFilters));

        const precise = await tx.item.create({ data: { ...base, sku: `P-${marker}`, name: `Precise ${marker}`,
          categoryId: categoryB.id, reorderLevel: "999999999999999.999" } });
        itemIds.push(precise.id);
        await tx.stockMovement.createMany({ data: [
          movement(precise.id, { quantity: "999999999999999.999" }), movement(precise.id, { quantity: "0.002" }),
        ] });
        const exact = await find({ q: `Precise ${marker}` });
        assert.equal(exact.rows[0].onHand, "1000000000000000.001");
        assert.equal(exact.rows[0].reorderLevel, "999999999999999.999");
        assert.equal((await find({ q: `Precise ${marker}`, lowStock: "true" })).total, 0);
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
