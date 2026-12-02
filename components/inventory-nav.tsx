import Link from "next/link";
import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { readAlertCount } from "@/lib/alerts/read-alerts";

export async function InventoryNav() {
  const actor = await getActiveUser();
  if (!actor) return null;
  let count: number | null = null;
  try {
    count = await readAlertCount(prisma);
  } catch {
    // A failed query (or pending migration) must never masquerade as zero alerts.
    console.error("[alerts] Navigation count unavailable.");
  }
  return <nav aria-label="Inventory navigation" className="flex flex-wrap items-center gap-5 border-b px-6 py-3 text-sm">
    <Link href="/" className="underline">Home</Link>
    <Link href="/stock" className="underline">Stock and movements</Link>
    <Link href="/alerts" className="flex items-center gap-2 underline">
      Low-stock alerts
      <span className="rounded-full border px-2 py-0.5 font-medium" aria-label={count === null ? "Alert count unavailable" : `${count} visible low-stock alerts`}>
        {count === null ? "Unavailable" : count}
      </span>
    </Link>
  </nav>;
}
