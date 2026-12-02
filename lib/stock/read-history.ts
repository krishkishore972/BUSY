import type { Prisma } from "../../generated/prisma/client.ts";
import { readPage } from "../pagination.ts";

// Prisma's multi-relation include can issue overlapping pg queries even when
// the caller awaits findMany. Explicit batches keep one transaction sequential.
export async function readMovementHistory(
  tx: Prisma.TransactionClient, itemId: string, requestedPage: unknown,
) {
  const page = await readPage(requestedPage, {
    count: () => tx.stockMovement.count({ where: { itemId } }),
    findPage: (skip, take) => tx.stockMovement.findMany({
      where: { itemId }, skip, take,
      orderBy: [{ recordedAt: "asc" }, { id: "asc" }],
    }),
  });
  if (!page.rows.length) return { ...page, rows: [] };
  const users = await tx.user.findMany({
    where: { id: { in: [...new Set(page.rows.map((row) => row.recordedById))] } },
    select: { id: true, name: true },
  });
  const locationIds = [...new Set(page.rows.flatMap((row) =>
    [row.locationId, row.sourceLocationId, row.destinationLocationId]
      .filter((id): id is string => id !== null)))];
  const locations = locationIds.length ? await tx.location.findMany({
    where: { id: { in: locationIds } }, select: { id: true, name: true },
  }) : [];
  const usersById = new Map(users.map((user) => [user.id, user]));
  const locationsById = new Map(locations.map((location) => [location.id, location]));
  const location = (id: string | null) => id === null ? null : locationsById.get(id) ?? null;
  return { ...page, rows: page.rows.map((row) => {
    const recordedBy = usersById.get(row.recordedById);
    if (!recordedBy) throw new Error("Movement recorder missing.");
    return {
      ...row, recordedBy, location: location(row.locationId),
      source: location(row.sourceLocationId), destination: location(row.destinationLocationId),
    };
  }) };
}
