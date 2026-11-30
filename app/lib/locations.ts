import "server-only";
import { prisma } from "./prisma";
import { requireManagerUser } from "./session";
import { readLocationPage } from "@/lib/locations/list-locations";

export async function getManagerLocations(requestedPage: unknown) {
  // Guard the data operation, not only the page/navigation.
  await requireManagerUser();
  return prisma.$transaction((tx) => readLocationPage(requestedPage, {
    count: () => tx.location.count(),
    findPage: (skip, take) => tx.location.findMany({
      skip,
      take,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, name: true, description: true, createdAt: true },
    }),
  }), { isolationLevel: "RepeatableRead" });
}
