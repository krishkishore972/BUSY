import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./prisma";
import { managerAccessError } from "@/lib/authorization";

export async function getActiveUser(requestHeaders?: Headers) {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? await headers(),
  });
  if (!session) return null;

  // Read current status rather than trusting a possibly stale session payload.
  return prisma.user.findFirst({
    where: { id: session.user.id, isActive: true },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
}

export async function requireActiveUser() {
  const user = await getActiveUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireManagerUser() {
  const user = await requireActiveUser();
  if (managerAccessError(user)) redirect("/");
  return user;
}
