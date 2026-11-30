// Explicit opt-in database check: every synthetic write is rolled back.
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import type { Prisma } from "../generated/prisma/client.ts";
import { submitCreateLocation } from "../lib/locations/create-location-submission.ts";
import { readLocationPage } from "../lib/locations/list-locations.ts";
import { changeAssignment } from "../lib/assignments/change-assignment.ts";
import { submitAssignment } from "../lib/assignments/submit-assignment.ts";
import { AssignmentError } from "../lib/assignments/errors.ts";

async function expectConstraintFailure(
  tx: Prisma.TransactionClient,
  operation: () => Promise<unknown>,
  code?: string,
) {
  await tx.$executeRawUnsafe("SAVEPOINT constraint_check");
  try {
    await assert.rejects(operation, (error: unknown) =>
      !code || (typeof error === "object" && error !== null && "code" in error && error.code === code));
  } finally {
    // Recover from the expected PostgreSQL error without aborting the test transaction.
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT constraint_check");
    await tx.$executeRawUnsafe("RELEASE SAVEPOINT constraint_check");
  }
}

async function expectAssignmentFailure(
  tx: Prisma.TransactionClient,
  operation: () => Promise<unknown>,
  code: AssignmentError["code"],
) {
  await tx.$executeRawUnsafe("SAVEPOINT assignment_check");
  try {
    await assert.rejects(operation, (error: unknown) =>
      error instanceof AssignmentError && error.code === code);
  } finally {
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT assignment_check");
    await tx.$executeRawUnsafe("RELEASE SAVEPOINT assignment_check");
  }
}

test("location/assignment constraints and many-to-many links, rolled back after verification", async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be configured explicitly.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const marker = randomUUID();
  const emails = ["manager", "staff-a", "staff-b"].map((name) => `${name}-${marker}@example.invalid`);
  const rollback = new Error("Intentional test rollback");
  const locationIds: string[] = [];
  try {
    try {
      await prisma.$transaction(async (tx) => {
        // Exercise the production transaction body inside this rollback-only outer
        // transaction, rather than committing synthetic test assignments.
        const scoped = {
          $transaction: async (work: (client: Prisma.TransactionClient) => Promise<unknown>) => work(tx),
        } as unknown as PrismaClient;
        const manager = await tx.user.create({
          data: { name: "Location test manager", email: emails[0], role: "MANAGER" },
        });
        const staffA = await tx.user.create({
          data: { name: "Location test staff A", email: emails[1] },
        });
        const staffB = await tx.user.create({
          data: { name: "Location test staff B", email: emails[2] },
        });
        const locationForm = new FormData();
        locationForm.set("name", ` Warehouse ${marker} `);
        locationForm.set("description", " Rollback test ");
        locationForm.set("createdById", staffA.id); // Must not override authenticated manager.
        const created = await submitCreateLocation(locationForm, {
          getActor: async () => manager,
          createLocation: (data) => tx.location.create({ data }),
        });
        assert.ok(created.createdLocation);
        const warehouse = await tx.location.findUniqueOrThrow({
          where: { id: created.createdLocation.id },
        });
        assert.equal(warehouse.createdById, manager.id);
        assert.equal(warehouse.description, "Rollback test");
        const shop = await tx.location.create({
          data: { name: `Shop ${marker}`, createdById: manager.id },
        });
        locationIds.push(warehouse.id, shop.id);
        assert.ok(warehouse.id);
        assert.ok(warehouse.createdAt instanceof Date);
        assert.equal(shop.description, null);
        const listed = await readLocationPage(1, {
          count: () => tx.location.count({ where: { createdById: manager.id } }),
          findPage: (skip, take) => tx.location.findMany({
            where: { createdById: manager.id }, skip, take,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          }),
        });
        assert.equal(listed.total, 2);
        assert.deepEqual(listed.rows.map((row) => row.id), [shop.id, warehouse.id]);

        const assignment = { userId: staffA.id, locationId: warehouse.id, assignedById: manager.id };
        const assignForm = new FormData();
        assignForm.set("userId", staffA.id);
        assignForm.set("locationId", warehouse.id);
        assignForm.set("assignedById", staffB.id);
        const assigned = await submitAssignment("assign", assignForm, {
          getActor: async () => manager,
          change: (actorId, input, operation) => changeAssignment(scoped, actorId, input, operation),
        });
        assert.equal(assigned.success, true);
        assert.equal((await tx.locationAssignment.findUniqueOrThrow({
          where: { userId_locationId: { userId: staffA.id, locationId: warehouse.id } },
        })).assignedById, manager.id);
        await changeAssignment(scoped, manager.id, {
          userId: staffA.id, locationId: shop.id,
        }, "assign");
        await changeAssignment(scoped, manager.id, {
          userId: staffB.id, locationId: warehouse.id,
        }, "assign");
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, manager.id, { userId: staffA.id, locationId: warehouse.id }, "assign"),
        "ALREADY_ASSIGNED");
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, manager.id, { userId: manager.id, locationId: shop.id }, "assign"),
        "INVALID_STAFF_ROLE");
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, staffB.id, { userId: staffA.id, locationId: shop.id }, "unassign"),
        "FORBIDDEN");
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, manager.id, { userId: randomUUID(), locationId: shop.id }, "assign"),
        "STAFF_NOT_FOUND");
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, manager.id, { userId: staffA.id, locationId: randomUUID() }, "assign"),
        "LOCATION_NOT_FOUND");
        await tx.user.update({ where: { id: manager.id }, data: { isActive: false } });
        await expectAssignmentFailure(tx, () =>
          changeAssignment(scoped, manager.id, { userId: staffA.id, locationId: shop.id }, "unassign"),
        "FORBIDDEN");
        await tx.user.update({ where: { id: manager.id }, data: { isActive: true } });
        await tx.user.update({ where: { id: staffB.id }, data: { isActive: false } });
        const inactiveAssignment = await changeAssignment(scoped, manager.id, {
          userId: staffB.id, locationId: shop.id,
        }, "assign");
        assert.equal(inactiveAssignment.changed, true);
        await changeAssignment(scoped, manager.id, { userId: staffB.id, locationId: shop.id }, "unassign");
        assert.equal((await tx.user.findUniqueOrThrow({
          where: { id: staffB.id },
        })).isActive, false);
        assert.equal(await tx.locationAssignment.count({
          where: { assignedById: manager.id },
        }), 3);
        assert.equal(await tx.locationAssignment.count({ where: { userId: staffA.id } }), 2);
        assert.equal(await tx.locationAssignment.count({ where: { locationId: warehouse.id } }), 2);

        await expectConstraintFailure(tx, () => tx.locationAssignment.create({ data: assignment }), "P2002");
        for (const field of ["userId", "locationId", "assignedById"] as const) {
          await expectConstraintFailure(tx, () =>
            tx.locationAssignment.create({
              data: { ...assignment, userId: staffB.id, locationId: shop.id, [field]: randomUUID() },
            }), "P2003");
        }
        await expectConstraintFailure(tx, () =>
          tx.location.create({ data: { name: " \t\n ", createdById: manager.id } }));
        await expectConstraintFailure(tx, () =>
          tx.location.create({ data: { name: "Missing creator", createdById: randomUUID() } }), "P2003");
        await expectConstraintFailure(tx, () => tx.location.delete({ where: { id: warehouse.id } }), "P2003");
        await expectConstraintFailure(tx, () => tx.user.delete({ where: { id: staffA.id } }), "P2003");
        await expectConstraintFailure(tx, () => tx.user.delete({ where: { id: manager.id } }), "P2003");

        await tx.user.update({ where: { id: staffA.id }, data: { role: "MANAGER" } });
        assert.equal((await changeAssignment(scoped, manager.id, {
          userId: staffA.id, locationId: warehouse.id,
        }, "unassign")).changed, true);
        assert.equal((await changeAssignment(scoped, manager.id, {
          userId: staffA.id, locationId: warehouse.id,
        }, "unassign")).changed, false);
        assert.ok(await tx.user.findUnique({ where: { id: staffA.id } }));
        assert.ok(await tx.location.findUnique({ where: { id: warehouse.id } }));
        assert.equal(await tx.locationAssignment.count({ where: { userId: staffA.id } }), 1);
        throw rollback;
      }, { timeout: 60_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    assert.equal(await prisma.user.count({ where: { email: { in: emails } } }), 0);
    assert.equal(await prisma.location.count({ where: { id: { in: locationIds } } }), 0);
  } finally {
    await prisma.$disconnect();
  }
});
