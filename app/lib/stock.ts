import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "./prisma";
import { requireActiveUser } from "./session";
import { readPage } from "@/lib/pagination";
import { itemIdSchema } from "@/lib/validations/items";
import { unitsToQuantity } from "@/lib/validations/stock";
import { readStockBalances } from "@/lib/stock/balances";
import { readItemTimeline } from "@/lib/items/read-timeline";
import { parseItemDiscoverySearch, type DiscoveryErrors } from "@/lib/validations/item-discovery";
import { readItemDiscovery, DiscoveryFilterError } from "@/lib/items/discovery";

export async function getStockItems(search: Record<string, unknown>) {
  await requireActiveUser();
  const { parsed, values } = parseItemDiscoverySearch(search);
  return prisma.$transaction(async (tx) => {
    const categories = await tx.category.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true } });
    const locations = await tx.location.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true } });
    const base = { values, categories, locations };
    if (!parsed.success) return { ...base, errors: parsed.error.flatten().fieldErrors as DiscoveryErrors, result: null };
    try {
      return { ...base, errors: null, result: await readItemDiscovery(tx, parsed.data) };
    } catch (error) {
      if (error instanceof DiscoveryFilterError) {
        return { ...base, errors: { [error.field]: [error.message] } as DiscoveryErrors, result: null };
      }
      throw error;
    }
  }, { isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 30_000 });
}

export async function getStockItem(id: string, requestedPage: unknown, requestedAuditPage?: unknown) {
  const actor = await requireActiveUser();
  if (!itemIdSchema.safeParse(id).success) notFound();
  const data = await prisma.$transaction(async (tx) => {
    const item = await tx.item.findUnique({
      where: { id }, select: { id: true, name: true, sku: true, unitOfMeasure: true, archivedAt: true },
    });
    if (!item) return null;
    const balances = await readStockBalances(tx, id);
    const locations = await tx.location.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true },
    });
    const assigned = actor.role === "MANAGER" ? null : await tx.locationAssignment.findMany({
      where: { userId: actor.id }, select: { locationId: true },
    });
    const choices = locations.filter((location) => assigned === null || assigned.some((row) => row.locationId === location.id));
    const positions = locations.map((location) => ({
      ...location, quantity: unitsToQuantity(balances.get(location.id) ?? BigInt(0)),
    }));
    const history = await readPage(requestedPage, {
      count: () => tx.stockMovement.count({ where: { itemId: id } }),
      findPage: (skip, take) => tx.stockMovement.findMany({
        where: { itemId: id }, skip, take, orderBy: [{ recordedAt: "asc" }, { id: "asc" }],
        include: {
          recordedBy: { select: { name: true } }, location: { select: { name: true } },
          source: { select: { name: true } }, destination: { select: { name: true } },
        },
      }),
    });
    const audit = await readItemTimeline(tx, id, requestedAuditPage);
    return { item, positions, choices, audit, history: {
      ...history, rows: history.rows.map((row) => ({ ...row, quantity: row.quantity.toString() })),
    } };
  }, { isolationLevel: "RepeatableRead" });
  if (!data) notFound();
  return { ...data, isManager: actor.role === "MANAGER" };
}
