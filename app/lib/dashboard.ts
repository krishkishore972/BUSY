import "server-only";
import { prisma } from "./prisma";
import { requireActiveUser } from "./session";
import { readDashboard } from "@/lib/dashboard/read-dashboard";

export async function getDashboard() {
  const user = await requireActiveUser();
  const asOf = new Date();
  const report = await prisma.$transaction((tx) => readDashboard(tx, asOf), {
    isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 30_000,
  });
  return { user, report };
}
