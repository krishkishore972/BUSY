// Explicit database check: all synthetic records are deliberately rolled back.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import type { Prisma } from "../generated/prisma/client.ts";

async function expectFailure(
  tx: Prisma.TransactionClient,
  operation: () => Promise<unknown>,
  code?: string,
) {
  await tx.$executeRawUnsafe("SAVEPOINT catalog_check");
  try {
    await assert.rejects(operation, (error: unknown) =>
      !code || (typeof error === "object" && error !== null && "code" in error && error.code === code));
  } finally {
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT catalog_check");
    await tx.$executeRawUnsafe("RELEASE SAVEPOINT catalog_check");
  }
}

test("category/item uniqueness, exact decimals, FKs, archive retention, and value checks (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be configured.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const marker = randomUUID();
  const email = `catalog-${marker}@example.invalid`;
  const rollback = new Error("Intentional catalog test rollback");
  const categoryIds: string[] = [];
  const itemIds: string[] = [];
  try {
    try {
      await prisma.$transaction(async (tx) => {
        const manager = await tx.user.create({
          data: { name: "Catalog rollback test", email, role: "MANAGER" },
        });
        const category = await tx.category.create({
          data: { name: `Electronics-${marker}`, createdById: manager.id },
        });
        const otherCategory = await tx.category.create({
          data: { name: `Other-${marker}`, createdById: manager.id },
        });
        categoryIds.push(category.id, otherCategory.id);
        assert.ok(category.createdAt instanceof Date);
        await expectFailure(tx, () => tx.category.create({
          data: { name: category.name.toUpperCase(), createdById: manager.id },
        }), "P2002");
        await expectFailure(tx, () => tx.category.update({
          where: { id: otherCategory.id }, data: { name: category.name.toLowerCase() },
        }), "P2002");
        await expectFailure(tx, () => tx.category.create({
          data: { name: " \n\t ", createdById: manager.id },
        }));
        await expectFailure(tx, () => tx.category.create({
          data: { name: `Missing creator-${marker}`, createdById: randomUUID() },
        }), "P2003");

        const itemData = (sku: string) => ({
          sku, name: "USB-C cable", description: "Catalog rollback test",
          unitOfMeasure: "pieces", reorderLevel: "0.125",
          categoryId: category.id, createdById: manager.id,
        });
        const item = await tx.item.create({ data: itemData(`CABLE-${marker}`) });
        itemIds.push(item.id);
        assert.equal(item.reorderLevel.toFixed(3), "0.125");
        assert.equal(item.archivedAt, null);
        assert.equal(item.categoryId, category.id);
        assert.equal(item.createdById, manager.id);
        await expectFailure(tx, () => tx.item.create({
          data: itemData(item.sku.toLowerCase()),
        }), "P2002");

        const another = await tx.item.create({ data: itemData(`OTHER-${marker}`) });
        itemIds.push(another.id);
        await expectFailure(tx, () => tx.item.update({
          where: { id: another.id }, data: { sku: item.sku.toLowerCase() },
        }), "P2002");
        for (const field of ["sku", "name", "unitOfMeasure"] as const) {
          await expectFailure(tx, () => tx.item.create({
            data: { ...itemData(`BLANK-${randomUUID()}`), [field]: " \t\n " },
          }));
        }
        await expectFailure(tx, () => tx.item.update({
          where: { id: item.id }, data: { reorderLevel: "-0.001" },
        }));
        await expectFailure(tx, () => tx.$executeRaw`
          UPDATE "item" SET "reorderLevel" = 'NaN'::numeric WHERE "id" = ${item.id}::uuid
        `);
        await expectFailure(tx, () => tx.item.update({
          where: { id: item.id }, data: { reorderLevel: "1000000000000000" },
        }));
        const zero = await tx.item.update({
          where: { id: another.id }, data: { reorderLevel: "0" },
        });
        assert.equal(zero.reorderLevel.toFixed(3), "0.000");
        for (const field of ["categoryId", "createdById"] as const) {
          await expectFailure(tx, () => tx.item.create({
            data: { ...itemData(`INVALID-FK-${randomUUID()}`), [field]: randomUUID() },
          }), "P2003");
        }
        await expectFailure(tx, () => tx.category.delete({ where: { id: category.id } }), "P2003");
        await expectFailure(tx, () => tx.user.delete({ where: { id: manager.id } }), "P2003");

        await tx.item.update({ where: { id: item.id }, data: { archivedAt: new Date() } });
        assert.ok((await tx.item.findUniqueOrThrow({ where: { id: item.id } })).archivedAt);
        await expectFailure(tx, () => tx.item.create({
          data: itemData(item.sku.toUpperCase()),
        }), "P2002");
        const restored = await tx.item.update({
          where: { id: item.id }, data: { archivedAt: null },
        });
        assert.equal(restored.id, item.id);
        assert.equal(restored.archivedAt, null);
        assert.equal(await tx.item.count({ where: { categoryId: category.id } }), 2);
        const columns = await tx.$queryRaw<{ column_name: string }[]>`
          SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'item'
        `;
        assert.ok(!columns.some((column) => ["quantity", "onHand"].includes(column.column_name)));
        throw rollback;
      }, { timeout: 60_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.equal(await prisma.user.count({ where: { email } }), 0);
    assert.equal(await prisma.category.count({ where: { id: { in: categoryIds } } }), 0);
    assert.equal(await prisma.item.count({ where: { id: { in: itemIds } } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
