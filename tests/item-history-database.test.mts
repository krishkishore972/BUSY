// Explicit database test. Synthetic records and attempted mutations all roll back.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../generated/prisma/client.ts";

async function expectFailure(tx: Prisma.TransactionClient, operation: () => Promise<unknown>) {
  await tx.$executeRawUnsafe("SAVEPOINT history_check");
  try {
    await assert.rejects(operation);
  } finally {
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT history_check");
    await tx.$executeRawUnsafe("RELEASE SAVEPOINT history_check");
  }
}

test("all item event kinds, payload checks, FKs, and append-only database protection (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be configured.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const marker = randomUUID();
  const email = `item-history-${marker}@example.invalid`;
  const staffEmail = `item-history-staff-${marker}@example.invalid`;
  const rollback = new Error("Intentional item history rollback");
  let itemId: string | undefined;
  let categoryId: string | undefined;
  try {
    try {
      await prisma.$transaction(async (tx) => {
        const manager = await tx.user.create({
          data: { name: "History test manager", email, role: "MANAGER" },
        });
        const staff = await tx.user.create({ data: { name: "History test staff", email: staffEmail } });
        const category = await tx.category.create({
          data: { name: `History-${marker}`, createdById: manager.id },
        });
        categoryId = category.id;
        const item = await tx.item.create({
          data: {
            sku: `HISTORY-${marker}`, name: "Cable", description: "",
            unitOfMeasure: "pieces", reorderLevel: "10.125",
            categoryId: category.id, createdById: manager.id,
          },
        });
        itemId = item.id;
        const base = { itemId: item.id, actorId: manager.id };
        const created = await tx.itemEvent.create({
          data: { ...base, kind: "CREATED", newValue: { name: item.name, sku: item.sku } },
        });
        const changed = await tx.itemEvent.create({
          data: { ...base, kind: "FIELD_CHANGED", fieldName: "reorderLevel", oldValue: "10.125", newValue: "20.125" },
        });
        const timestamp = new Date().toISOString();
        await tx.itemEvent.create({
          data: { ...base, kind: "ARCHIVED", fieldName: "archivedAt", oldValue: Prisma.JsonNull, newValue: timestamp },
        });
        await tx.itemEvent.create({
          data: { ...base, kind: "RESTORED", fieldName: "archivedAt", oldValue: timestamp, newValue: Prisma.JsonNull },
        });
        const note = await tx.itemEvent.create({
          data: { itemId: item.id, actorId: staff.id, kind: "NOTE", noteText: "Check packaging." },
        });
        assert.ok(created.createdAt instanceof Date);
        assert.deepEqual((await tx.itemEvent.findUniqueOrThrow({ where: { id: changed.id } })).oldValue, "10.125");
        const history = await tx.itemEvent.findMany({
          where: { itemId: item.id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        assert.equal(history.length, 5);
        assert.equal(history[0].kind, "CREATED");
        assert.equal(history[4].kind, "NOTE");
        assert.equal(history[4].actorId, staff.id);

        const malformed: Prisma.ItemEventUncheckedCreateInput[] = [
          { ...base, kind: "CREATED" },
          { ...base, kind: "CREATED", newValue: Prisma.JsonNull },
          { ...base, kind: "CREATED", newValue: {}, noteText: "unexpected" },
          { ...base, kind: "FIELD_CHANGED", fieldName: "name", newValue: "new" },
          { ...base, kind: "FIELD_CHANGED", fieldName: "name", oldValue: "same", newValue: "same" },
          { ...base, kind: "FIELD_CHANGED", fieldName: "password", oldValue: "a", newValue: "b" },
          { ...base, kind: "ARCHIVED", fieldName: "archivedAt", oldValue: Prisma.DbNull, newValue: timestamp },
          { ...base, kind: "ARCHIVED", fieldName: "archivedAt", oldValue: Prisma.JsonNull, newValue: 123 },
          { ...base, kind: "RESTORED", fieldName: "archivedAt", oldValue: timestamp, newValue: Prisma.DbNull },
          { ...base, kind: "NOTE", noteText: " \t\n " },
          { ...base, kind: "NOTE", noteText: "Note", newValue: {} },
        ];
        for (const data of malformed) await expectFailure(tx, () => tx.itemEvent.create({ data }));
        await expectFailure(tx, () => tx.itemEvent.create({
          data: { ...base, itemId: randomUUID(), kind: "NOTE", noteText: "Missing item" },
        }));
        await expectFailure(tx, () => tx.itemEvent.create({
          data: { ...base, actorId: randomUUID(), kind: "NOTE", noteText: "Missing actor" },
        }));
        await expectFailure(tx, () => tx.item.delete({ where: { id: item.id } }));
        await expectFailure(tx, () => tx.user.delete({ where: { id: staff.id } }));
        await expectFailure(tx, () => tx.item.update({ where: { id: item.id }, data: { id: randomUUID() } }));
        await expectFailure(tx, () => tx.user.update({ where: { id: staff.id }, data: { id: randomUUID() } }));

        // The event is attributed to a manager, but no UPDATE/DELETE bypass exists.
        await expectFailure(tx, () => tx.itemEvent.update({
          where: { id: created.id }, data: { newValue: { name: "Rewritten" } },
        }));
        await expectFailure(tx, () => tx.itemEvent.delete({ where: { id: created.id } }));
        await expectFailure(tx, () => tx.itemEvent.delete({ where: { id: note.id } }));
        await expectFailure(tx, () => tx.$executeRaw`
          UPDATE "item_event" SET "noteText" = 'Rewritten' WHERE "id" = ${note.id}::uuid
        `);
        await expectFailure(tx, () => tx.$executeRaw`
          DELETE FROM "item_event" WHERE "id" = ${created.id}::uuid
        `);
        // Savepoint + outer rollback make this safe even if protection regresses.
        await expectFailure(tx, () => tx.$executeRawUnsafe('TRUNCATE TABLE "item_event"'));
        assert.equal(await tx.itemEvent.count({ where: { itemId: item.id } }), 5);
        assert.equal((await tx.itemEvent.findUniqueOrThrow({ where: { id: note.id } })).noteText, "Check packaging.");
        const triggers = await tx.$queryRaw<{ tgname: string }[]>`
          SELECT tgname FROM pg_trigger
          WHERE tgrelid = 'public.item_event'::regclass
          AND NOT tgisinternal AND tgenabled = 'O'
        `;
        assert.deepEqual(triggers.map((row) => row.tgname).sort(),
          ["item_event_reject_changes", "item_event_reject_truncate"]);
        throw rollback;
      }, { timeout: 60_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.ok(itemId);
    assert.ok(categoryId);
    assert.equal(await prisma.itemEvent.count({ where: { itemId } }), 0);
    assert.equal(await prisma.item.count({ where: { id: itemId } }), 0);
    assert.equal(await prisma.category.count({ where: { id: categoryId } }), 0);
    assert.equal(await prisma.user.count({ where: { email: { in: [email, staffEmail] } } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
