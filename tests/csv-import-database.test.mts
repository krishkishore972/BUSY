// Dedicated synthetic schema so the real import services can COMMIT and use
// their own per-row transactions. Only this schema is created and removed.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { importItems } from "../lib/items/import.ts";
import { importReceipts } from "../lib/stock/import-receipts.ts";
import { readStockBalances } from "../lib/stock/balances.ts";
import { changeAssignment } from "../lib/assignments/change-assignment.ts";
import { unitsToQuantity } from "../lib/validations/stock.ts";

test("CSV item and receipt imports commit valid rows, report each failure and enforce permissions (synthetic schema)", { timeout: 240_000 }, async () => {
  assert.ok(process.env.DATABASE_URL);
  const schema = `import_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  let prisma: PrismaClient | undefined;
  try {
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    for (const folder of folders) {
      const sql = (await readFile(new URL(`${folder}/migration.sql`, migrations), "utf8"))
        .replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm, "");
      await admin.query(`BEGIN; SET LOCAL search_path TO "${schema}"; ${sql}\nCOMMIT;`);
    }
    prisma = new PrismaClient({ adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL, max: 4,
    }, { schema }) });

    const manager = await prisma.user.create({
      data: { name: "Import manager", email: `import-manager-${randomUUID()}@example.invalid`, role: "MANAGER" },
    });
    const staff = await prisma.user.create({
      data: { name: "Import staff", email: `import-staff-${randomUUID()}@example.invalid` },
    });
    const inactive = await prisma.user.create({
      data: { name: "Inactive manager", email: `import-inactive-${randomUUID()}@example.invalid`, role: "MANAGER", isActive: false },
    });
    const category = await prisma.category.create({ data: { name: "Hardware", createdById: manager.id } });
    const warehouse = await prisma.location.create({ data: { name: "Warehouse", createdById: manager.id } });
    const store = await prisma.location.create({ data: { name: "Store", createdById: manager.id } });
    const depotA = await prisma.location.create({ data: { name: "Depot", createdById: manager.id } });
    const depotB = await prisma.location.create({ data: { name: "Depot", createdById: manager.id } });

    const itemHeader = "sku,name,description,unit_of_measure,reorder_level,category";
    const itemCsv = [
      itemHeader,
      "IMP-1,Imported bolt,Steel,pieces,5.5,hardware",
      "IMP-2,Imported nut,,pieces,0,Hardware",
      "IMP-2,Duplicate sku,,pieces,0,Hardware",
      "IMP-3,Bad reorder,,pieces,1e2,Hardware",
      "IMP-4,Unknown category,,pieces,0,Missing",
      "=IMP-5,Formula name,,pieces,0,Hardware",
    ].join("\r\n");

    const denied = await importItems(prisma, staff.id, itemCsv);
    assert.equal(denied.summary.created, 0);
    assert.equal(denied.summary.failed, 6);
    assert.ok(denied.results.every((result) => result.status === "failed"));
    assert.match(denied.results[0].message, /manager/i, "Valid rows are denied by the item service");
    assert.equal(await prisma.item.count({ where: { sku: { startsWith: "IMP-" } } }), 0);
    const inactiveDenied = await importItems(prisma, inactive.id, itemCsv);
    assert.equal(inactiveDenied.summary.created, 0);
    assert.equal(inactiveDenied.summary.failed, 6);

    const items = await importItems(prisma, manager.id, itemCsv);
    assert.deepEqual(items.summary, { total: 6, created: 3, failed: 3 });
    assert.match(items.results[2].message, /already exists/i);
    assert.match(items.results[3].message, /Reorder level:/);
    assert.match(items.results[4].message, /Category "Missing" was not found/);
    const imported = await prisma.item.findMany({
      where: { sku: { in: ["IMP-1", "IMP-2", "IMP-3", "IMP-4", "=IMP-5"] } },
      include: { category: true },
      orderBy: { sku: "asc" },
    });
    assert.deepEqual(imported.map((item) => item.sku), ["=IMP-5", "IMP-1", "IMP-2"]);
    assert.equal(imported[1].reorderLevel.toString(), "5.5");
    assert.equal(imported[1].category.name, "Hardware");
    assert.equal(await prisma.itemEvent.count({
      where: { itemId: { in: imported.map((item) => item.id) }, kind: "CREATED" },
    }), 3);
    // A repeated import must not silently overwrite or duplicate existing SKUs.
    const repeated = await importItems(prisma, manager.id, `${itemHeader}\r\nIMP-1,Changed name,,pieces,1,Hardware\r\n`);
    assert.equal(repeated.summary.created, 0);
    assert.match(repeated.results[0].message, /already exists/i);
    assert.equal((await prisma.item.findFirstOrThrow({ where: { sku: "IMP-1" } })).name, "Imported bolt");

    const archived = await prisma.item.create({ data: {
      sku: "ARCH-1", name: "Archived import target", description: "", categoryId: category.id,
      unitOfMeasure: "pieces", reorderLevel: "0", createdById: manager.id, archivedAt: new Date(),
    } });
    const receiptHeader = "sku,location,quantity";
    const receiptCsv = [
      receiptHeader,
      "IMP-1,warehouse,10",
      "IMP-2,Store,2.5",
      "IMP-1,Nowhere,1",
      "IMP-1,Depot,5",
      "ARCH-1,Warehouse,4",
      "MISSING,Warehouse,1",
    ].join("\r\n");
    const receipts = await importReceipts(prisma, manager.id, receiptCsv, randomUUID());
    assert.deepEqual(receipts.summary, { total: 6, recorded: 2, replayed: 0, failed: 4 });
    assert.match(receipts.results[2].message, /Location "Nowhere" was not found/);
    assert.match(receipts.results[3].message, /Multiple locations have this name/);
    assert.match(receipts.results[4].message, /archived/i);
    assert.match(receipts.results[5].message, /SKU "MISSING" was not found/);
    const [imp1, imp2] = await Promise.all([
      prisma.item.findFirstOrThrow({ where: { sku: "IMP-1" } }),
      prisma.item.findFirstOrThrow({ where: { sku: "IMP-2" } }),
    ]);
    const balance = async (itemId: string, locationId: string) =>
      unitsToQuantity((await readStockBalances(prisma!, itemId)).get(locationId) ?? BigInt(0));
    assert.equal(await balance(imp1.id, warehouse.id), "10");
    assert.equal(await balance(imp2.id, store.id), "2.5");
    assert.equal(await prisma.stockMovement.count({ where: { itemId: archived.id } }), 0);

    // Duplicate names are unambiguous with location_id.
    const explicit = await importReceipts(prisma, manager.id,
      `${receiptHeader},location_id\r\nIMP-1,Depot,1,${depotB.id}\r\n`, randomUUID());
    assert.equal(explicit.summary.recorded, 1);
    assert.equal(await balance(imp1.id, depotB.id), "1");
    assert.equal(await balance(imp1.id, depotA.id), "0");

    // Staff permissions are rechecked per row by the ledger service.
    await changeAssignment(prisma, manager.id, { userId: staff.id, locationId: warehouse.id }, "assign");
    const staffImport = await importReceipts(prisma, staff.id,
      `${receiptHeader}\r\nIMP-1,Warehouse,1\r\nIMP-1,Store,1\r\n`, randomUUID());
    assert.deepEqual(staffImport.summary, { total: 2, recorded: 1, replayed: 0, failed: 1 });
    assert.match(staffImport.results[1].message, /permission|assigned/i);
    assert.equal(await balance(imp1.id, warehouse.id), "11");
    assert.equal(await balance(imp1.id, store.id), "0");
    await changeAssignment(prisma, manager.id, { userId: staff.id, locationId: warehouse.id }, "unassign");
    const unassigned = await importReceipts(prisma, staff.id,
      `${receiptHeader}\r\nIMP-1,Warehouse,1\r\n`, randomUUID());
    assert.equal(unassigned.summary.recorded, 0);

    // Re-submitting the same form and file replays instead of double-recording.
    const importId = randomUUID();
    const replayCsv = `${receiptHeader}\r\nIMP-2,Warehouse,3\r\n`;
    const before = await prisma.stockMovement.count({ where: { itemId: imp2.id } });
    const firstRun = await importReceipts(prisma, manager.id, replayCsv, importId);
    const secondRun = await importReceipts(prisma, manager.id, replayCsv, importId);
    assert.equal(firstRun.results[0].status, "recorded");
    assert.equal(secondRun.results[0].status, "replayed");
    assert.equal(await prisma.stockMovement.count({ where: { itemId: imp2.id } }), before + 1);
    assert.equal(await balance(imp2.id, warehouse.id), "3");
    assert.equal(await balance(imp2.id, depotB.id), "0");

    // Invalid file structure changes nothing.
    const invalid = await importReceipts(prisma, manager.id, "sku,quantity\r\nIMP-1,1\r\n", randomUUID())
      .then(() => null, (error: unknown) => error);
    assert.ok(invalid instanceof Error);
    assert.match(invalid.message, /Missing CSV column\(s\): location/);
    assert.equal(await prisma.stockMovement.count({ where: { itemId: imp1.id } }), 3);
  } finally {
    if (prisma) await prisma.$disconnect();
    if (admin) {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => undefined);
      await admin.end().catch(() => undefined);
    }
  }
});
