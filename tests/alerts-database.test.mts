// Real commits/concurrency only in a freshly created schema, never public data.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { changeItem } from "../lib/items/change-item.ts";
import { recordMovement } from "../lib/stock/record-movement.ts";
import { dismissAlert, AlertError } from "../lib/alerts/dismiss-alert.ts";
import { readAlertPage, readAlertCount } from "../lib/alerts/read-alerts.ts";
import { readGlobalStocks } from "../lib/alerts/global-stock.ts";
import { unitsToQuantity, type MovementInput } from "../lib/validations/stock.ts";

test("alert migration backfill, persisted episodes, threshold/lifecycle integration, concurrency and rollback", { timeout: 300_000 }, async () => {
  assert.ok(process.env.DATABASE_URL);
  const schema = `alerts_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  let raw: PrismaClient | undefined;
  let second: PrismaClient | undefined;
  let createdSchema = false;
  try {
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    createdSchema = true;
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    const apply = async (folder: string) => {
      const sql = (await readFile(new URL(`${folder}/migration.sql`, migrations), "utf8")).replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm, "");
      await admin.query(`BEGIN; SET LOCAL search_path TO "${schema}"; ${sql}\nCOMMIT;`);
    };
    const last = "20261201000200_low_stock_alerts";
    for (const folder of folders.filter((name) => name !== last)) await apply(folder);
    raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 8 }, { schema }) });
    const client = raw;
    const manager = await client.user.create({ data: { name: "Alert manager", email: `${randomUUID()}@example.invalid`, role: "MANAGER" } });
    const otherManager = await client.user.create({ data: { name: "Other alert manager", email: `${randomUUID()}@example.invalid`, role: "MANAGER" } });
    const staff = await client.user.create({ data: { name: "Alert staff", email: `${randomUUID()}@example.invalid` } });
    const inactive = await client.user.create({ data: { name: "Inactive alert manager", email: `${randomUUID()}@example.invalid`, role: "MANAGER", isActive: false } });
    const category = await client.category.create({ data: { name: "Alert test category", createdById: manager.id } });
    const location = await client.location.create({ data: { name: "Warehouse", createdById: manager.id } });
    const destination = await client.location.create({ data: { name: "Store", createdById: manager.id } });
    const base = { description: "", unitOfMeasure: "pieces", categoryId: category.id, createdById: manager.id, reorderLevel: "10" };
    const legacyLow = await client.item.create({ data: { ...base, sku: "LEGACY-LOW", name: "Legacy low" } });
    const legacyHigh = await client.item.create({ data: { ...base, sku: "LEGACY-HIGH", name: "Legacy high" } });
    await client.item.create({ data: { ...base, sku: "LEGACY-ARCHIVED", name: "Legacy archived", archivedAt: new Date() } });
    await client.stockMovement.create({ data: {
      itemId: legacyHigh.id, kind: "RECEIPT", quantity: "20", locationId: location.id, recordedById: manager.id, requestId: randomUUID(),
    } });
    await apply(last);
    assert.equal(await client.lowStockEpisode.count(), 1);
    assert.equal((await client.lowStockEpisode.findFirstOrThrow()).itemId, legacyLow.id);
    const scoped = (fail: "create" | "update" | null = null) => ({
      $transaction: async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, options: object) =>
        client.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
          if (!fail) return work(tx);
          const delegate = { ...tx.lowStockEpisode,
            [fail]: async () => { throw new Error("Injected episode persistence failure"); },
          };
          return work({ ...tx, lowStockEpisode: delegate } as unknown as Prisma.TransactionClient);
        }, options),
    } as unknown as PrismaClient);
    const db = scoped();
    const input = { sku: "CABLE", name: "Cable", description: "", unitOfMeasure: "pieces", categoryId: category.id, reorderLevel: "10" };
    const item = await changeItem(db, manager.id, { operation: "create", input });
    const open = () => client.lowStockEpisode.findFirstOrThrow({ where: { itemId: item.id, resolvedAt: null } });
    const moveInput = (extra: Partial<MovementInput> = {}): MovementInput => ({
      requestId: randomUUID(), itemId: item.id, kind: "RECEIPT", quantity: "1",
      locationId: location.id, sourceLocationId: null, destinationLocationId: null, reason: null, ...extra,
    });
    const move = (extra: Partial<MovementInput> = {}, actorId = manager.id) => recordMovement(db, actorId, moveInput(extra));
    const expectAlertError = (work: () => Promise<unknown>, code: AlertError["code"]) =>
      assert.rejects(work, (error: unknown) => error instanceof AlertError && error.code === code);
    const a = await open();
    await move({ quantity: "8" });
    await expectAlertError(() => dismissAlert(db, staff.id, { episodeId: a.id }), "FORBIDDEN");
    await expectAlertError(() => dismissAlert(db, inactive.id, { episodeId: a.id }), "FORBIDDEN");
    await expectAlertError(() => dismissAlert(db, randomUUID(), { episodeId: a.id }), "FORBIDDEN");
    await expectAlertError(() => dismissAlert(db, manager.id, { episodeId: randomUUID() }), "STALE");
    const countBefore = await readAlertCount(client);
    assert.equal((await dismissAlert(db, manager.id, { episodeId: a.id })).changed, true);
    assert.equal(await readAlertCount(client), countBefore - 1);
    assert.equal((await dismissAlert(db, otherManager.id, { episodeId: a.id })).changed, false);
    assert.equal((await open()).dismissedById, manager.id);
    const episodeSnapshot = await client.lowStockEpisode.findMany({ where: { itemId: item.id } });
    for (let index = 0; index < 3; index++) await readAlertPage(client, 1);
    assert.deepEqual(await client.lowStockEpisode.findMany({ where: { itemId: item.id } }), episodeSnapshot);
    await move();
    await move({ kind: "TRANSFER", locationId: null, sourceLocationId: location.id, destinationLocationId: destination.id });
    await move({ kind: "ISSUE", quantity: "0.001" });
    assert.equal((await open()).id, a.id);
    assert.ok((await open()).dismissedAt);
    await move({ kind: "ADJUSTMENT", quantity: "11.001", reason: "Synthetic count correction" });
    assert.equal(await client.lowStockEpisode.count({ where: { itemId: item.id, resolvedAt: null } }), 0);
    assert.equal(unitsToQuantity((await readGlobalStocks(client, [item.id])).get(item.id)!), "20");
    // No alert page read between recovery and falling back to the threshold.
    await move({ kind: "ISSUE", quantity: "10" });
    const b = await open();
    assert.notEqual(b.id, a.id);
    assert.equal(b.dismissedAt, null);
    assert.equal((await client.lowStockEpisode.findUniqueOrThrow({ where: { id: a.id } })).resolvedAt instanceof Date, true);
    await expectAlertError(() => dismissAlert(db, manager.id, { episodeId: a.id }), "STALE");
    assert.equal((await open()).dismissedAt, null);
    await dismissAlert(db, manager.id, { episodeId: b.id });
    await changeItem(db, manager.id, { operation: "edit", itemId: item.id, input: { ...input, reorderLevel: "15" } });
    assert.equal((await open()).id, b.id);
    assert.ok((await open()).dismissedAt);
    await changeItem(db, manager.id, { operation: "edit", itemId: item.id, input: { ...input, reorderLevel: "9" } });
    assert.equal(await client.lowStockEpisode.count({ where: { itemId: item.id, resolvedAt: null } }), 0);
    await changeItem(db, manager.id, { operation: "edit", itemId: item.id, input });
    const c = await open();
    assert.notEqual(c.id, b.id);
    await changeItem(db, manager.id, { operation: "archive", itemId: item.id });
    assert.equal(await client.lowStockEpisode.count({ where: { itemId: item.id, resolvedAt: null } }), 0);
    await expectAlertError(() => dismissAlert(db, manager.id, { episodeId: c.id }), "STALE");
    await changeItem(db, manager.id, { operation: "restore", itemId: item.id });
    const d = await open();
    assert.notEqual(d.id, c.id);
    assert.equal(d.dismissedAt, null);
    const dismissals = await Promise.all([
      dismissAlert(db, manager.id, { episodeId: d.id }), dismissAlert(db, otherManager.id, { episodeId: d.id }),
    ]);
    assert.equal(dismissals.filter((result) => result.changed).length, 1);
    assert.equal(await client.lowStockEpisode.count({ where: { itemId: item.id, resolvedAt: null } }), 1);
    // Persistence across a new client/process-like connection, not session state.
    second = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }, { schema }) });
    assert.ok((await second.lowStockEpisode.findUniqueOrThrow({ where: { id: d.id } })).dismissedAt);
    assert.ok(!(await readAlertPage(second, 1)).rows.some((row) => row.id === d.id));
    await changeItem(db, manager.id, { operation: "archive", itemId: item.id });
    await changeItem(db, manager.id, { operation: "restore", itemId: item.id });
    const e = await open();
    assert.notEqual(e.id, d.id);
    assert.equal(e.dismissedAt, null);

    // Concurrent receipt recovery versus dismissal must not dismiss a later episode.
    const racing = await changeItem(db, manager.id, { operation: "create", input: { ...input, sku: "RACE" } });
    const raceEpisode = await client.lowStockEpisode.findFirstOrThrow({ where: { itemId: racing.id, resolvedAt: null } });
    const raced = await Promise.allSettled([
      move({ itemId: racing.id, quantity: "11" }, manager.id),
      dismissAlert(db, otherManager.id, { episodeId: raceEpisode.id }),
    ]);
    assert.equal(raced[0].status, "fulfilled");
    if (raced[1].status === "rejected") assert.ok(raced[1].reason instanceof AlertError && raced[1].reason.code === "STALE");
    await move({ itemId: racing.id, kind: "ISSUE" });
    const newRaceEpisode = await client.lowStockEpisode.findFirstOrThrow({ where: { itemId: racing.id, resolvedAt: null } });
    assert.notEqual(newRaceEpisode.id, raceEpisode.id);
    assert.equal(newRaceEpisode.dismissedAt, null);
    await expectAlertError(() => dismissAlert(db, manager.id, { episodeId: raceEpisode.id }), "STALE");

    // Alert persistence is in the mutation transaction, not a later best-effort write.
    const beforeEvents = await client.itemEvent.count();
    await assert.rejects(() => changeItem(scoped("create"), manager.id, {
      operation: "create", input: { ...input, sku: "MUST-ROLL-BACK" },
    }), /Injected episode/);
    assert.equal(await client.item.count({ where: { sku: "MUST-ROLL-BACK" } }), 0);
    assert.equal(await client.itemEvent.count(), beforeEvents);
    const failedRequest = moveInput({ quantity: "1" });
    const movementsBefore = await client.stockMovement.count({ where: { itemId: item.id } });
    await assert.rejects(() => recordMovement(scoped("update"), manager.id, failedRequest), /Injected episode/);
    assert.equal(await client.stockMovement.count({ where: { requestId: failedRequest.requestId } }), 0);
    assert.equal(await client.stockMovement.count({ where: { itemId: item.id } }), movementsBefore);
    assert.equal((await open()).id, e.id);
    await assert.rejects(() => changeItem(scoped("update"), manager.id, {
      operation: "edit", itemId: item.id, input: { ...input, reorderLevel: "9" },
    }), /Injected episode/);
    assert.equal((await client.item.findUniqueOrThrow({ where: { id: item.id } })).reorderLevel.toString(), "10");
    await assert.rejects(() => changeItem(scoped("update"), manager.id, { operation: "archive", itemId: item.id }), /Injected episode/);
    assert.equal((await client.item.findUniqueOrThrow({ where: { id: item.id } })).archivedAt, null);

    const failedCrossing = moveInput({ itemId: legacyHigh.id, kind: "ISSUE", quantity: "11" });
    await assert.rejects(() => recordMovement(scoped("create"), manager.id, failedCrossing), /Injected episode/);
    assert.equal(await client.stockMovement.count({ where: { requestId: failedCrossing.requestId } }), 0);
    assert.equal(unitsToQuantity((await readGlobalStocks(client, [legacyHigh.id])).get(legacyHigh.id)!), "20");
    // Two valid debits crossing the threshold collectively create only one episode.
    await Promise.all([
      move({ itemId: legacyHigh.id, kind: "ISSUE", quantity: "6" }, manager.id),
      move({ itemId: legacyHigh.id, kind: "ISSUE", quantity: "6" }, otherManager.id),
    ]);
    assert.equal(await client.lowStockEpisode.count({ where: { itemId: legacyHigh.id, resolvedAt: null } }), 1);
    assert.equal(unitsToQuantity((await readGlobalStocks(client, [legacyHigh.id])).get(legacyHigh.id)!), "8");

    await assert.rejects(() => client.lowStockEpisode.create({ data: { itemId: item.id } }));
    await assert.rejects(() => client.lowStockEpisode.update({ where: { id: e.id }, data: { dismissedAt: new Date() } }));
    await assert.rejects(() => client.lowStockEpisode.create({ data: { itemId: randomUUID() } }));
    const page = await readAlertPage(client, 1);
    assert.equal(page.total, await readAlertCount(client));
    assert.equal(page.rows.find((row) => row.id === e.id)?.onHand, "10");
    // Add synthetic episodes solely for deterministic pagination coverage.
    for (let index = 0; index < 21; index++) {
      const fixture = await client.item.create({ data: { ...base, sku: `PAGE-${index}`, name: `Page ${index}` } });
      await client.lowStockEpisode.create({ data: { itemId: fixture.id } });
    }
    const firstPage = await readAlertPage(client, 1);
    const lastPage = await readAlertPage(client, 999);
    assert.equal(firstPage.rows.length, 20);
    assert.equal(lastPage.page, lastPage.totalPages);
    assert.equal(firstPage.total, lastPage.total);
    console.log("PASS: backfill, shared dismissal/recovery/reappearance, lifecycle/reorder hooks, concurrent stale dismissals, fresh-client persistence and atomic rollback in isolated schema.");
  } finally {
    await second?.$disconnect();
    await raw?.$disconnect();
    await admin.query("ROLLBACK");
    if (createdSchema) {
      assert.match(schema, /^alerts_test_[a-f0-9]{32}$/);
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      assert.equal((await admin.query("SELECT 1 FROM information_schema.schemata WHERE schema_name = $1", [schema])).rowCount, 0);
    }
    await admin.end();
  }
});
