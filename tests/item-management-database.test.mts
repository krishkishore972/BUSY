import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { changeItem } from "../lib/items/change-item.ts";
import { ItemError } from "../lib/items/errors.ts";
import { submitItem } from "../lib/items/submit-item.ts";

test("item create/edit/archive/restore and atomic audit history (rollback only)", async () => {
  assert.ok(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const marker = randomUUID();
  const emails = [`items-${marker}@example.invalid`, `editor-${marker}@example.invalid`];
  const ids: string[] = [];
  const rollback = new Error("Intentional item management rollback");
  try {
    try {
      await prisma.$transaction(async (tx) => {
        // Keep actual service transactions inside an outer rollback-only test.
        // Each savepoint models atomic commit/rollback, including event failures.
        function scoped(failEvents = false) {
          return {
            $transaction: async (work: (client: Prisma.TransactionClient) => Promise<unknown>) => {
              await tx.$executeRawUnsafe("SAVEPOINT item_service");
              try {
                const client = failEvents ? {
                  ...tx, itemEvent: {
                    ...tx.itemEvent,
                    create: async () => { throw new Error("Injected audit failure"); },
                    createMany: async () => { throw new Error("Injected audit failure"); },
                  },
                } as unknown as Prisma.TransactionClient : tx;
                const result = await work(client);
                await tx.$executeRawUnsafe("RELEASE SAVEPOINT item_service");
                return result;
              } catch (error) {
                await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT item_service");
                await tx.$executeRawUnsafe("RELEASE SAVEPOINT item_service");
                throw error;
              }
            },
          } as unknown as PrismaClient;
        }
        const db = scoped();
        const manager = await tx.user.create({ data: { name: "Item manager test", email: emails[0], role: "MANAGER" } });
        const editor = await tx.user.create({ data: { name: "Item editor test", email: emails[1], role: "MANAGER" } });
        const category = await tx.category.create({ data: { name: `Items-${marker}`, createdById: manager.id } });
        const secondCategory = await tx.category.create({ data: { name: `Items-other-${marker}`, createdById: manager.id } });
        const input = { sku: `CABLE-${marker}`, name: "Cable", description: "", unitOfMeasure: "pieces", reorderLevel: "10.125", categoryId: category.id };
        const form = new FormData();
        for (const [field, value] of Object.entries(input)) form.set(field, value);
        form.set("createdById", editor.id);
        const created = await submitItem("create", form, {
          getActor: async () => manager, change: (actor, command) => changeItem(db, actor, command),
        });
        assert.ok(created.savedId);
        const id = created.savedId;
        ids.push(id);
        const stored = await tx.item.findUniqueOrThrow({ where: { id } });
        assert.equal(stored.createdById, manager.id);
        assert.equal(stored.reorderLevel.toString(), "10.125");
        const firstEvent = await tx.itemEvent.findFirstOrThrow({ where: { itemId: id } });
        assert.equal(firstEvent.kind, "CREATED");
        assert.equal(firstEvent.actorId, manager.id);
        assert.deepEqual(firstEvent.newValue, input);
        assert.equal(firstEvent.oldValue, null);

        const updated = { ...input, sku: `WIRE-${marker}`, name: "Wire", description: "Coated", unitOfMeasure: "metres",
          reorderLevel: "999999999999999.999", categoryId: secondCategory.id };
        await changeItem(db, editor.id, { operation: "edit", itemId: id, input: updated });
        const edits = await tx.itemEvent.findMany({ where: { itemId: id, kind: "FIELD_CHANGED" } });
        assert.equal(edits.length, 6);
        for (const field of Object.keys(input) as (keyof typeof input)[]) {
          const event = edits.find((event) => event.fieldName === field)!;
          assert.equal(event.oldValue, input[field]);
          assert.equal(event.newValue, updated[field]);
          assert.equal(event.actorId, editor.id);
        }
        const renamed = await tx.item.findUniqueOrThrow({ where: { id } });
        assert.equal(renamed.createdById, manager.id);
        assert.equal(renamed.reorderLevel.toString(), "999999999999999.999");
        assert.equal((await changeItem(db, editor.id, { operation: "edit", itemId: id, input: updated })).changed, false);
        assert.equal(await tx.itemEvent.count({ where: { itemId: id } }), 7);
        await assert.rejects(() => changeItem(db, manager.id, { operation: "create", input: { ...input, sku: updated.sku.toLowerCase() } }),
          (error) => error instanceof ItemError && error.code === "DUPLICATE");

        const other = await changeItem(db, manager.id, { operation: "create", input: { ...input, sku: `OTHER-${marker}` } });
        ids.push(other.id);
        await assert.rejects(() => changeItem(db, manager.id, { operation: "edit", itemId: other.id, input: { ...input, sku: updated.sku.toLowerCase() } }),
          (error) => error instanceof ItemError && error.code === "DUPLICATE");
        assert.equal(await tx.itemEvent.count({ where: { itemId: other.id } }), 1);
        assert.equal((await tx.item.findUniqueOrThrow({ where: { id: other.id } })).sku, `OTHER-${marker}`);

        await changeItem(db, editor.id, { operation: "archive", itemId: id });
        const archived = await tx.item.findUniqueOrThrow({ where: { id } });
        assert.ok(archived.archivedAt);
        const archive = await tx.itemEvent.findFirstOrThrow({ where: { itemId: id, kind: "ARCHIVED" } });
        assert.equal(archive.oldValue, null);
        assert.equal(archive.newValue, archived.archivedAt.toISOString());
        assert.equal((await changeItem(db, editor.id, { operation: "archive", itemId: id })).changed, false);
        assert.equal(await tx.item.count({ where: { id, archivedAt: null } }), 0);
        assert.equal(await tx.item.count({ where: { id, archivedAt: { not: null } } }), 1);
        await assert.rejects(() => changeItem(db, manager.id, { operation: "create", input: { ...input, sku: updated.sku } }),
          (error) => error instanceof ItemError && error.code === "DUPLICATE");
        await changeItem(db, editor.id, { operation: "restore", itemId: id });
        const restored = await tx.item.findUniqueOrThrow({ where: { id } });
        assert.equal(restored.archivedAt, null);
        const restore = await tx.itemEvent.findFirstOrThrow({ where: { itemId: id, kind: "RESTORED" } });
        assert.equal(restore.oldValue, archived.archivedAt.toISOString());
        assert.equal(restore.newValue, null);
        assert.equal((await changeItem(db, editor.id, { operation: "restore", itemId: id })).changed, false);
        assert.equal(await tx.itemEvent.count({ where: { itemId: id } }), 9);
        // Decimal representation changes are not semantic edits.
        await changeItem(db, editor.id, { operation: "edit", itemId: other.id, input: { ...input, sku: `OTHER-${marker}`, reorderLevel: "00010.125" } });
        assert.equal(await tx.itemEvent.count({ where: { itemId: other.id } }), 1);

        // No item or partial audit rows survive a failure to insert history.
        const broken = scoped(true);
        const failureSku = `FAIL-${marker}`;
        await assert.rejects(() => changeItem(broken, manager.id, { operation: "create", input: { ...input, sku: failureSku } }), /Injected audit failure/);
        assert.equal(await tx.item.count({ where: { sku: failureSku } }), 0);
        await assert.rejects(() => changeItem(broken, manager.id, { operation: "edit", itemId: id, input: { ...updated, name: "Must roll back" } }), /Injected audit failure/);
        assert.equal((await tx.item.findUniqueOrThrow({ where: { id } })).name, updated.name);
        await assert.rejects(() => changeItem(broken, manager.id, { operation: "archive", itemId: id }), /Injected audit failure/);
        assert.equal((await tx.item.findUniqueOrThrow({ where: { id } })).archivedAt, null);
        assert.equal(await tx.itemEvent.count({ where: { itemId: id } }), 9);

        await changeItem(db, manager.id, { operation: "archive", itemId: other.id });
        await assert.rejects(() => changeItem(broken, manager.id, { operation: "restore", itemId: other.id }), /Injected audit failure/);
        assert.ok((await tx.item.findUniqueOrThrow({ where: { id: other.id } })).archivedAt);
        // Archived catalogue fields remain editable; no implicit restore occurs.
        await changeItem(db, manager.id, { operation: "edit", itemId: other.id,
          input: { ...input, sku: `OTHER-${marker}`, description: "Archived edit", reorderLevel: "0.000" } });
        const archivedEdit = await tx.item.findUniqueOrThrow({ where: { id: other.id } });
        assert.ok(archivedEdit.archivedAt);
        assert.equal(archivedEdit.reorderLevel.toString(), "0");
        const oldDescription = await tx.itemEvent.findFirstOrThrow({
          where: { itemId: other.id, fieldName: "description" },
        });
        assert.equal(oldDescription.oldValue, "");
        assert.equal(oldDescription.newValue, "Archived edit");

        await assert.rejects(() => changeItem(db, manager.id, { operation: "edit", itemId: randomUUID(), input }),
          (error) => error instanceof ItemError && error.code === "NOT_FOUND");
        await assert.rejects(() => changeItem(db, manager.id, { operation: "create", input: { ...input, categoryId: randomUUID() } }),
          (error) => error instanceof ItemError && error.code === "CATEGORY");
        for (const data of [{ role: "STAFF" as const, isActive: true }, { role: "MANAGER" as const, isActive: false }]) {
          await tx.user.update({ where: { id: editor.id }, data });
          for (const command of [
            { operation: "create" as const, input: { ...input, sku: `DENIED-${marker}` } },
            { operation: "edit" as const, itemId: id, input },
            { operation: "archive" as const, itemId: id },
            { operation: "restore" as const, itemId: id },
          ]) {
            await assert.rejects(() => changeItem(db, editor.id, command),
              (error) => error instanceof ItemError && error.code === "FORBIDDEN");
          }
        }
        assert.equal(await tx.itemEvent.count({ where: { itemId: id } }), 9);
        throw rollback;
      }, { timeout: 90_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.equal(await prisma.item.count({ where: { id: { in: ids } } }), 0);
    assert.equal(await prisma.itemEvent.count({ where: { itemId: { in: ids } } }), 0);
    assert.equal(await prisma.user.count({ where: { email: { in: emails } } }), 0);
    assert.equal(await prisma.category.count({ where: { name: { in: [`Items-${marker}`, `Items-other-${marker}`] } } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
