import type { PrismaClient } from "../../generated/prisma/client.ts";
import { managerAccessError } from "../authorization.ts";
import { assignmentSchema, type AssignmentInput } from "../validations/assignments.ts";
import { AssignmentError } from "./errors.ts";

export type AssignmentOperation = "assign" | "unassign";

export async function changeAssignment(
  prisma: PrismaClient,
  managerId: string,
  input: AssignmentInput,
  operation: AssignmentOperation,
) {
  const values = assignmentSchema.parse(input);
  try {
    return await prisma.$transaction(async (tx) => {
      // Stabilize actor/assignee roles and active status while checking/writing.
      // Ordered row locks avoid opposite-order deadlocks for concurrent requests.
      await tx.$executeRaw`
        SELECT "id" FROM "user"
        WHERE "id" IN (${managerId}::uuid, ${values.userId}::uuid)
        ORDER BY "id" FOR UPDATE
      `;
      const manager = await tx.user.findUnique({
        where: { id: managerId },
        select: { role: true, isActive: true },
      });
      if (managerAccessError(manager)) throw new AssignmentError("FORBIDDEN");

      if (operation === "unassign") {
        // Only the join row is removed. A stale repeated removal is harmless.
        const result = await tx.locationAssignment.deleteMany({ where: values });
        return { changed: result.count > 0 };
      }

      const staff = await tx.user.findUnique({
        where: { id: values.userId }, select: { role: true },
      });
      if (!staff) throw new AssignmentError("STAFF_NOT_FOUND", "userId");
      if (staff.role !== "STAFF") throw new AssignmentError("INVALID_STAFF_ROLE", "userId");
      if (!await tx.location.findUnique({ where: { id: values.locationId }, select: { id: true } })) {
        throw new AssignmentError("LOCATION_NOT_FOUND", "locationId");
      }
      await tx.locationAssignment.create({
        data: { ...values, assignedById: managerId },
      });
      return { changed: true };
    }, { maxWait: 10_000, timeout: 30_000 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2002") throw new AssignmentError("ALREADY_ASSIGNED", "locationId");
      if (error.code === "P2003") throw new AssignmentError("SELECTION_CHANGED");
    }
    throw error;
  }
}
