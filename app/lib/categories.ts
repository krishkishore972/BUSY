import "server-only";
import { prisma } from "./prisma";
import { requireManagerUser } from "./session";
import { readPage } from "@/lib/pagination";

export async function getManagerCategories(requestedPage: unknown) {
  await requireManagerUser();
  return prisma.$transaction((tx) => readPage(requestedPage, {
    count: () => tx.category.count(),
    findPage: (skip, take) => tx.category.findMany({
      skip, take,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, name: true, createdAt: true },
    }),
  }), { isolationLevel: "RepeatableRead" });
}
