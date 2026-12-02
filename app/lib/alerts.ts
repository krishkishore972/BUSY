import "server-only";
import { prisma } from "./prisma";
import { requireActiveUser } from "./session";
import { readAlertPage } from "@/lib/alerts/read-alerts";

export async function getAlerts(page: unknown) {
  const actor = await requireActiveUser();
  const result = await prisma.$transaction((tx) => readAlertPage(tx, page), {
    isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 30_000,
  });
  return { ...result, isManager: actor.role === "MANAGER" };
}
