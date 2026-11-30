import "server-only";
import { prisma } from "./prisma";
import { requireManagerUser } from "./session";
import { readPage } from "@/lib/pagination";
import { itemIdSchema } from "@/lib/validations/items";
import { notFound } from "next/navigation";
import { readItemTimeline } from "@/lib/items/read-timeline";

export async function getManagerItems(requestedPage: unknown, status: unknown) {
  await requireManagerUser();
  const filter = status === "archived" || status === "all" ? status : "active";
  const where = filter === "all" ? {} : { archivedAt: filter === "active" ? null : { not: null } };
  const result = await prisma.$transaction((tx) => readPage(requestedPage, {
    count: () => tx.item.count({ where }),
    findPage: (skip, take) => tx.item.findMany({
      where, skip, take, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, sku: true, name: true, archivedAt: true, category: { select: { name: true } } },
    }),
  }), { isolationLevel: "RepeatableRead" });
  return { ...result, filter };
}

export async function getItemCategories() {
  await requireManagerUser();
  return prisma.category.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true } });
}

export async function getManagerItem(id: string, requestedPage: unknown) {
  await requireManagerUser();
  if (!itemIdSchema.safeParse(id).success) notFound();
  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id } });
    if (!item) return null;
    const history = await readItemTimeline(tx, id, requestedPage);
    return { item: { ...item, reorderLevel: item.reorderLevel.toString() }, history };
  }, { isolationLevel: "RepeatableRead" });
  if (!result) notFound();
  return result;
}
