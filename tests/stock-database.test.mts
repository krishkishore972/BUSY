// Dedicated synthetic schema permits real COMMIT/concurrency tests without changing
// the application's public tables. Only the schema created here is removed.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { recordMovement } from "../lib/stock/record-movement.ts";
import { readStockBalances } from "../lib/stock/balances.ts";
import { StockError } from "../lib/stock/errors.ts";
import { changeItem } from "../lib/items/change-item.ts";
import { changeAssignment } from "../lib/assignments/change-assignment.ts";
import { unitsToQuantity, type MovementInput } from "../lib/validations/stock.ts";

test("ledger migration, exact balances, immutability, authorization, retries and real concurrent transactions", { timeout: 240_000 }, async () => {
  assert.ok(process.env.DATABASE_URL);
  const schema = `stock_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  let prisma: PrismaClient | undefined;
  let createdSchema = false;
  try {
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    createdSchema = true;
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    for (const folder of folders) {
      const sql = (await readFile(new URL(`${folder}/migration.sql`, migrations), "utf8"))
        .replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm, "");
      // LOCAL search_path stays safe even through transaction-pooled connections.
      await admin.query(`BEGIN; SET LOCAL search_path TO "${schema}"; ${sql}\nCOMMIT;`);
    }
    prisma = new PrismaClient({ adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL, max: 8,
    }, { schema }) });
    const raw = prisma;
    const db = {
      $transaction: async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, options: object) =>
        raw.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
          return work(tx);
        }, options),
    } as unknown as PrismaClient;
    const manager = await raw.user.create({ data: { name: "Test manager", email: `${randomUUID()}@example.invalid`, role: "MANAGER" } });
    const otherManager = await raw.user.create({ data: { name: "Other manager", email: `${randomUUID()}@example.invalid`, role: "MANAGER" } });
    const staff = await raw.user.create({ data: { name: "Test staff", email: `${randomUUID()}@example.invalid` } });
    const inactive = await raw.user.create({ data: { name: "Inactive", email: `${randomUUID()}@example.invalid`, role: "MANAGER", isActive: false } });
    const category = await raw.category.create({ data: { name: "Cables", createdById: manager.id } });
    const source = await raw.location.create({ data: { name: "Warehouse", createdById: manager.id } });
    const destination = await raw.location.create({ data: { name: "Store", createdById: manager.id } });
    const itemInput = { sku: "CAB", name: "Cable", description: "", unitOfMeasure: "pieces", categoryId: category.id, reorderLevel: "10" };
    const makeItem = () => changeItem(db, manager.id, { operation: "create", input: { ...itemInput, sku: randomUUID() } });
    const item = await makeItem();
    const input = (extra: Partial<MovementInput> = {}): MovementInput => ({
      requestId: randomUUID(), itemId: item.id, kind: "RECEIPT", quantity: "10.125",
      locationId: source.id, sourceLocationId: null, destinationLocationId: null, reason: null, ...extra,
    });
    const record = (extra: Partial<MovementInput> = {}, actor = manager.id) => recordMovement(db, actor, input(extra));
    const expectCode = async (work: () => Promise<unknown>, code: StockError["code"]) =>
      assert.rejects(work, (error: unknown) => error instanceof StockError && error.code === code);
    const balance = async (id: string, location: string) =>
      unitsToQuantity((await readStockBalances(raw, id)).get(location) ?? BigInt(0));

    await expectCode(() => record({}, inactive.id), "AUTH");
    await expectCode(() => record({}, randomUUID()), "AUTH");
    await expectCode(() => record({}, staff.id), "FORBIDDEN");
    await changeAssignment(db, manager.id, { userId: staff.id, locationId: source.id }, "assign");
    await record({}, staff.id);
    assert.equal(await balance(item.id, source.id), "10.125");
    await record({ kind: "ISSUE", quantity: "0.125" }, staff.id);
    assert.equal(await balance(item.id, source.id), "10");
    await expectCode(() => record({ kind: "ADJUSTMENT", quantity: "1", reason: "Count" }, staff.id), "FORBIDDEN");
    const transfer: Partial<MovementInput> = {
      kind: "TRANSFER", quantity: "3.125", locationId: null, sourceLocationId: source.id, destinationLocationId: destination.id,
    };
    await expectCode(() => record(transfer, staff.id), "FORBIDDEN");
    await changeAssignment(db, manager.id, { userId: staff.id, locationId: destination.id }, "assign");
    const transferred = await record(transfer, staff.id);
    assert.equal(await balance(item.id, source.id), "6.875");
    assert.equal(await balance(item.id, destination.id), "3.125");
    await record({ kind: "ADJUSTMENT", quantity: "-0.875", reason: "Damaged cables" });
    await record({ kind: "ADJUSTMENT", quantity: "1.125", reason: "Count correction" });
    assert.equal(await balance(item.id, source.id), "7.125");
    await expectCode(() => record({ kind: "ISSUE", quantity: "7.126" }), "INSUFFICIENT");
    await expectCode(() => record({ kind: "ADJUSTMENT", quantity: "-7.126", reason: "Count" }), "INSUFFICIENT");
    await expectCode(() => record({ ...transfer, quantity: "7.126" }), "INSUFFICIENT");
    // Exactly zero is allowed; stock at Store cannot cover a Warehouse shortage.
    await record({ kind: "ISSUE", quantity: "7.125" });
    assert.equal(await balance(item.id, source.id), "0");
    await expectCode(() => record({ kind: "ISSUE", quantity: "0.001" }), "INSUFFICIENT");
    assert.equal(await balance(item.id, destination.id), "3.125");
    await expectCode(() => record({ itemId: randomUUID() }), "ITEM");
    await expectCode(() => record({ locationId: randomUUID() }), "LOCATION");

    const request = input({ quantity: "001.200" });
    const first = await recordMovement(db, manager.id, request);
    const repeated = await recordMovement(db, manager.id, { ...request, quantity: "1.2" });
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.replayed, true);
    await expectCode(() => recordMovement(db, otherManager.id, request), "CONFLICT");
    await expectCode(() => recordMovement(db, manager.id, { ...request, quantity: "2" }), "CONFLICT");
    const concurrentRequest = input();
    const duplicates = await Promise.all([
      recordMovement(db, manager.id, concurrentRequest), recordMovement(db, manager.id, concurrentRequest),
    ]);
    assert.equal(duplicates[0].id, duplicates[1].id);
    assert.equal(await raw.stockMovement.count({ where: { requestId: concurrentRequest.requestId } }), 1);

    await changeItem(db, manager.id, { operation: "archive", itemId: item.id });
    await expectCode(() => record(), "ARCHIVED");
    assert.equal((await recordMovement(db, manager.id, request)).id, first.id);
    assert.ok(await raw.stockMovement.findUnique({ where: { id: transferred.id } }));
    await changeItem(db, manager.id, { operation: "restore", itemId: item.id });
    await changeAssignment(db, manager.id, { userId: staff.id, locationId: source.id }, "unassign");
    await expectCode(() => record({}, staff.id), "FORBIDDEN");
    await expectCode(() => record(transfer, staff.id), "FORBIDDEN");
    await changeAssignment(db, manager.id, { userId: staff.id, locationId: source.id }, "assign");
    // Inactive status is freshly checked inside the movement transaction.
    await raw.user.update({ where: { id: staff.id }, data: { isActive: false } });
    await expectCode(() => record({}, staff.id), "AUTH");
    await raw.user.update({ where: { id: staff.id }, data: { isActive: true } });

    // Separate actors and actual committed connections contend on the same item.
    for (const mixedTransfer of [false, true]) {
      const racingItem = await makeItem();
      await record({ itemId: racingItem.id, quantity: "10" });
      const outcomes = await Promise.allSettled([
        record({ itemId: racingItem.id, kind: "ISSUE", quantity: "7" }, manager.id),
        record(mixedTransfer ? { ...transfer, itemId: racingItem.id, quantity: "7" }
          : { itemId: racingItem.id, kind: "ISSUE", quantity: "7" }, otherManager.id),
      ]);
      assert.equal(outcomes.filter((row) => row.status === "fulfilled").length, 1);
      const denied = outcomes.find((row) => row.status === "rejected");
      assert.ok(denied?.status === "rejected" && denied.reason instanceof StockError && denied.reason.code === "INSUFFICIENT");
      assert.equal(await balance(racingItem.id, source.id), "3");
      assert.equal(await raw.stockMovement.count({ where: { itemId: racingItem.id } }), 2);
    }
    // Opposite-direction transfers serialize without deadlock or duplicated legs.
    const opposite = await makeItem();
    await record({ itemId: opposite.id, quantity: "10" });
    await record({ itemId: opposite.id, locationId: destination.id, quantity: "10" });
    await Promise.all([
      record({ ...transfer, itemId: opposite.id, quantity: "2" }, manager.id),
      record({ ...transfer, itemId: opposite.id, quantity: "3", sourceLocationId: destination.id, destinationLocationId: source.id }, otherManager.id),
    ]);
    assert.equal(await balance(opposite.id, source.id), "11");
    assert.equal(await balance(opposite.id, destination.id), "9");
    // Conflicting request keys across different items race at the unique index.
    const sameKey = randomUUID();
    const conflict = await Promise.allSettled([
      record({ itemId: opposite.id, requestId: sameKey }, manager.id),
      record({ itemId: item.id, requestId: sameKey }, otherManager.id),
    ]);
    assert.equal(conflict.filter((row) => row.status === "fulfilled").length, 1);
    assert.equal(await raw.stockMovement.count({ where: { requestId: sameKey } }), 1);
    const conflicted = conflict.find((row) => row.status === "rejected");
    assert.ok(conflicted?.status === "rejected" && conflicted.reason instanceof StockError && conflicted.reason.code === "CONFLICT");

    // A post-insert transaction failure must not commit a transfer.
    const before = await balance(opposite.id, source.id);
    const failedKey = randomUUID();
    const failedDb = {
      $transaction: async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, options: object) =>
        raw.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
          await work(tx);
          throw new Error("Injected post-insert failure");
        }, options),
    } as unknown as PrismaClient;
    await assert.rejects(() => recordMovement(failedDb, manager.id, input({ ...transfer, itemId: opposite.id, requestId: failedKey, quantity: "1" })), /Injected/);
    assert.equal(await raw.stockMovement.count({ where: { requestId: failedKey } }), 0);
    assert.equal(await balance(opposite.id, source.id), before);

    // Prove archive/assignment changes are rechecked after a waited-on lock,
    // without sleeps: the observer signals just before the writer requests it.
    async function behindLock(
      table: "item" | "user",
      hold: (tx: Prisma.TransactionClient) => Promise<unknown>,
      writer: (observedDb: PrismaClient) => Promise<unknown>,
      expected: StockError["code"],
    ) {
      let locked!: () => void;
      let release!: () => void;
      let attempted!: () => void;
      const lockedPromise = new Promise<void>((resolve) => { locked = resolve; });
      const releasePromise = new Promise<void>((resolve) => { release = resolve; });
      const attemptedPromise = new Promise<void>((resolve) => { attempted = resolve; });
      const held = raw.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
        await hold(tx);
        locked();
        await releasePromise;
      }, { timeout: 30_000 });
      try {
        await lockedPromise;
        const observedDb = {
          $transaction: async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, options: object) =>
            raw.$transaction(async (tx) => {
              await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
              const observed = {
                ...tx,
                $executeRaw: (query: TemplateStringsArray, ...parameters: unknown[]) => {
                  if (query.join("").includes(`FROM "${table}"`)) attempted();
                  return tx.$executeRaw(query, ...parameters);
                },
              } as unknown as Prisma.TransactionClient;
              return work(observed);
            }, options),
        } as unknown as PrismaClient;
        const rejected = expectCode(() => writer(observedDb), expected);
        await Promise.race([attemptedPromise, rejected.then(() => { throw new Error("Writer did not reach expected lock"); })]);
        release();
        await held;
        await rejected;
      } finally {
        release();
        await held;
      }
    }
    const archiveRace = await makeItem();
    await behindLock("item", (tx) => tx.item.update({ where: { id: archiveRace.id }, data: { archivedAt: new Date() } }),
      (observedDb) => recordMovement(observedDb, otherManager.id, input({ itemId: archiveRace.id })), "ARCHIVED");
    assert.equal(await raw.stockMovement.count({ where: { itemId: archiveRace.id } }), 0);
    await behindLock("user", async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${staff.id}::uuid FOR UPDATE`;
      await tx.locationAssignment.delete({ where: { userId_locationId: { userId: staff.id, locationId: source.id } } });
    }, (observedDb) => recordMovement(observedDb, staff.id, input()), "FORBIDDEN");

    // Exact aggregation above Decimal's default arithmetic precision.
    const precise = await makeItem();
    // Direct bulk inserts are synthetic precision fixtures, not an application
    // write path. All application mutations still go through recordMovement.
    await raw.stockMovement.createMany({ data: Array.from({ length: 1001 }, () => ({
      ...input({ itemId: precise.id, quantity: "999999999999999.999" }), recordedById: manager.id,
    })) });
    const expectedUnits = BigInt(1001) * BigInt("999999999999999999");
    assert.equal(await balance(precise.id, source.id), unitsToQuantity(expectedUnits));
    await record({ itemId: precise.id, kind: "ISSUE", quantity: "0.001" });
    assert.equal(await balance(precise.id, source.id), unitsToQuantity(expectedUnits - BigInt(1)));

    const row = await raw.stockMovement.findUniqueOrThrow({ where: { id: first.id } });
    const { id: ignoredId, recordedAt: ignoredDate, ...validData } = row;
    void ignoredId; void ignoredDate;
    // Deliberately bypass service to verify persistence shape constraints.
    for (const extra of [
      { quantity: "0" }, { quantity: "-1" }, { quantity: "NaN" },
      { kind: "ADJUSTMENT" as const, quantity: "1", reason: null },
      { kind: "ADJUSTMENT" as const, quantity: "1", reason: " \t\n" },
      { kind: "TRANSFER" as const, locationId: null, sourceLocationId: source.id, destinationLocationId: source.id },
      { destinationLocationId: destination.id }, { itemId: randomUUID() }, { recordedById: randomUUID() },
    ]) await assert.rejects(() => raw.stockMovement.create({ data: { ...validData, ...extra, requestId: randomUUID() } }));
    await assert.rejects(() => raw.stockMovement.update({ where: { id: row.id }, data: { quantity: "1" } }));
    await assert.rejects(() => raw.stockMovement.delete({ where: { id: row.id } }));
    await assert.rejects(() => admin.query(`UPDATE "${schema}"."stock_movement" SET "quantity" = 1 WHERE "id" = $1`, [row.id]));
    await assert.rejects(() => admin.query(`DELETE FROM "${schema}"."stock_movement" WHERE "id" = $1`, [row.id]));
    await assert.rejects(() => admin.query(`TRUNCATE "${schema}"."stock_movement"`));
    await assert.rejects(() => raw.item.delete({ where: { id: item.id } }));
    await assert.rejects(() => raw.location.delete({ where: { id: source.id } }));
    await assert.rejects(() => raw.user.delete({ where: { id: staff.id } }));
    assert.equal((await raw.stockMovement.findUniqueOrThrow({ where: { id: row.id } })).quantity.toString(), "1.2");
    console.log("Verified committed concurrency/idempotency tests in isolated synthetic schema; public tables were not migrated.");
  } finally {
    await prisma?.$disconnect();
    // A failed SQL migration may leave its own transaction open.
    await admin.query("ROLLBACK");
    if (createdSchema) {
      assert.match(schema, /^stock_test_[a-f0-9]{32}$/);
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      const remaining = await admin.query("SELECT 1 FROM information_schema.schemata WHERE schema_name = $1", [schema]);
      assert.equal(remaining.rowCount, 0);
    }
    await admin.end();
  }
});
