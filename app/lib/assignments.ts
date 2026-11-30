import "server-only";
import { prisma } from "./prisma";
import { requireManagerUser } from "./session";
import { readLocationPage } from "@/lib/locations/list-locations";

export async function getManagerAssignments(requestedPage: unknown) {
  await requireManagerUser();
  return prisma.$transaction(async (tx) => {
    const assignments = await readLocationPage(requestedPage, {
      count: () => tx.locationAssignment.count(),
      findPage: (skip, take) => tx.locationAssignment.findMany({
        skip,
        take,
        orderBy: [{ assignedAt: "desc" }, { userId: "desc" }, { locationId: "desc" }],
        select: {
          userId: true, locationId: true, assignedAt: true,
          user: { select: { name: true, email: true, isActive: true, role: true } },
          location: { select: { name: true } },
          assignedBy: { select: { name: true } },
        },
      }),
    });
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
