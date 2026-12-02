import "server-only";
import { prisma } from "./prisma";
import { requireManagerUser } from "./session";
import { readAssignments } from "@/lib/assignments/read-assignments";

export async function getManagerAssignments(requestedPage: unknown) {
  await requireManagerUser();
  return prisma.$transaction(async (tx) => {
    const assignments = await readAssignments(tx, requestedPage);
    // Small-distributor pickers: minimal fields only; searchable option paging is
    // a follow-up if the staff/location catalogue becomes large.
    const staff = await tx.user.findMany({
      where: { role: "STAFF" },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, email: true, isActive: true },
    });
    const locations = await tx.location.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
    return { assignments, staff, locations };
  }, { isolationLevel: "RepeatableRead" });
}
