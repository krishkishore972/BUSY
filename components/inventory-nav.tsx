import type { ReactNode } from "react";
import { WorkspaceShell } from "./workspace-shell";
import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { readAlertCount } from "@/lib/alerts/read-alerts";

export async function InventoryNav({ children }: { children: ReactNode }) {
  const actor = await getActiveUser();
  if (!actor) return <div id="workspace-content" tabIndex={-1}>{children}</div>;
  let count: number | null = null;
  try {
    count = await readAlertCount(prisma);
  } catch {
    // A failed query (or pending migration) must never masquerade as zero alerts.
    console.error("[alerts] Navigation count unavailable.");
  }
  return <WorkspaceShell user={{ name: actor.name, email: actor.email, role: actor.role }} alertCount={count}>
    {children}
  </WorkspaceShell>;
}
