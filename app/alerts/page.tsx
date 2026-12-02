import Link from "next/link";
import { Suspense } from "react";
import { getAlerts } from "@/app/lib/alerts";
import { DismissAlertForm } from "./dismiss-form";
import { PageHeader } from "@/components/page-header";
import { PageState } from "@/components/page-state";
import { PaginationNav } from "@/components/pagination-nav";
import { AlertCard } from "@/components/alerts/alert-card";
import { Button } from "@/components/ui/button";
import { Info, ArrowUpRight } from "lucide-react";

type Props = { searchParams: Promise<{ page?: string | string[] }> };
async function AlertsContent({ searchParams }: Props) {
  const params = await searchParams;
  const { rows, page, total, totalPages, isManager } = await getAlerts(Array.isArray(params.page) ? undefined : params.page);
  return <section className="mx-auto max-w-7xl space-y-6 p-6 sm:p-10">
    <PageHeader title="Low-stock alerts" description="Review active items at or below reorder, using stock across all locations."
      actions={<Button variant="outline" nativeButton={false} render={<Link href="/stock?lowStock=true" />}>View all low-stock items<ArrowUpRight aria-hidden="true" /></Button>} />
    <div className="flex items-start gap-3 rounded-xl border bg-card p-4">
    <Info size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
    <p className="text-xs leading-relaxed text-muted-foreground">
      Active items at or below reorder, using stock across all locations. Dismissals are shared.
      A dismissed alert stays hidden while stock remains low and can return after recovery and a new low-stock episode.
      Reorder changes and restore also reevaluate the threshold.
      {!isManager && <span className="mt-2 block font-medium text-foreground">Only managers can dismiss alerts.</span>}
    </p></div>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-sm font-semibold">Needs review</h2>
      <p role="status" className="rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">{total} visible {total === 1 ? "alert" : "alerts"}</p>
    </div>
    {!rows.length && <PageState title="No undismissed low-stock alerts" description="Items may still be low if a manager dismissed their current episode. Use View all low-stock items to check the full position." />}
    <ul aria-label="Visible low-stock alerts" className="grid gap-5 xl:grid-cols-2">{rows.map((row) => <li key={row.id} className="min-w-0">
      <AlertCard row={row}>{isManager && <DismissAlertForm episodeId={row.id} />}</AlertCard>
    </li>)}</ul>
    <PaginationNav label="Alert pagination" page={page} totalPages={totalPages}
      previousHref={`/alerts?page=${page - 1}`} nextHref={`/alerts?page=${page + 1}`} />
  </section>;
}
export default function AlertsPage(props: Props) {
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading low-stock alerts…" /></div>}><AlertsContent {...props} /></Suspense></main>;
}
