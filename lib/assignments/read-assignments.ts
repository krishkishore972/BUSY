import type { Prisma } from "../../generated/prisma/client.ts";
import { readPage } from "../pagination.ts";

// Explicit batches avoid Prisma issuing overlapping relation queries on the
// transaction's single pg connection.
export async function readAssignments(tx: Prisma.TransactionClient, requestedPage: unknown) {
  const page = await readPage(requestedPage, {
    count: () => tx.locationAssignment.count(),
    findPage: (skip, take) => tx.locationAssignment.findMany({
      skip, take,
      orderBy: [{ assignedAt: "desc" }, { userId: "desc" }, { locationId: "desc" }],
      select: { userId: true, locationId: true, assignedAt: true, assignedById: true },
    }),
  });
  if (!page.rows.length) return { ...page, rows: [] };
  const users = await tx.user.findMany({
    where: { id: { in: [...new Set(page.rows.flatMap((row) => [row.userId, row.assignedById]))] } },
    select: { id: true, name: true, email: true, isActive: true, role: true },
  });
  const locations = await tx.location.findMany({
    where: { id: { in: [...new Set(page.rows.map((row) => row.locationId))] } },
    select: { id: true, name: true },
  });
  const userById = new Map(users.map((user) => [user.id, user]));
  const locationById = new Map(locations.map((location) => [location.id, location]));
  return { ...page, rows: page.rows.map((row) => {
    const user = userById.get(row.userId);
    const location = locationById.get(row.locationId);
    const assignedBy = userById.get(row.assignedById);
    if (!user || !location || !assignedBy) throw new Error("Assignment reference missing.");
    return {
      userId: row.userId, locationId: row.locationId, assignedAt: row.assignedAt,
      user: { name: user.name, email: user.email, isActive: user.isActive, role: user.role },
      location: { name: location.name }, assignedBy: { name: assignedBy.name },
    };
  }) };
}
