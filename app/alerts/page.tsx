import Link from "next/link";
import { Suspense } from "react";
import { getAlerts } from "@/app/lib/alerts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DismissAlertForm } from "./dismiss-form";

type Props = { searchParams: Promise<{ page?: string | string[] }> };
async function AlertsContent({ searchParams }: Props) {
  const params = await searchParams;
  const { rows, page, total, totalPages, isManager } = await getAlerts(Array.isArray(params.page) ? undefined : params.page);
  return <section className="mx-auto max-w-5xl space-y-6 p-6 sm:p-10">
    <h1 className="text-3xl font-semibold">Low-stock alerts</h1>
    <p className="text-sm text-muted-foreground">
      Active items at or below reorder, using stock across all locations. Dismissals are shared.
      A dismissed alert stays hidden while stock remains low and can return after recovery and a new low-stock episode.
      Reorder changes and restore also reevaluate the threshold.
    </p>
    {!isManager && <p className="text-sm">Only managers can dismiss alerts.</p>}
    <p role="status">{total} visible {total === 1 ? "alert" : "alerts"}</p>
    {!rows.length && <p>No undismissed low-stock alerts. Items may still be low if a manager dismissed their current episode.</p>}
    <ul className="grid gap-4 sm:grid-cols-2">{rows.map((row) => <li key={row.id}>
      <Card>
        <CardHeader><CardTitle><Link className="break-words underline" href={`/stock/${row.item.id}`}>{row.item.name}</Link></CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="break-words">{row.item.sku} · {row.item.category.name}</p>
          <p>Global stock: <strong>{row.onHand}</strong> {row.item.unitOfMeasure} · Reorder: {row.item.reorderLevel}</p>
          <p>Episode started <time dateTime={row.startedAt.toISOString()}>{row.startedAt.toISOString()} (UTC)</time></p>
          {isManager && <DismissAlertForm episodeId={row.id} />}
        </CardContent>
      </Card>
    </li>)}</ul>
    <nav aria-label="Alert pagination" className="flex justify-between gap-3">
      {page > 1 && <Link className="underline" href={`/alerts?page=${page - 1}`}>Previous</Link>}
      <span>Page {page} of {totalPages}</span>
      {page < totalPages && <Link className="underline" href={`/alerts?page=${page + 1}`}>Next</Link>}
    </nav>
  </section>;
}
export default function AlertsPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading low-stock alerts…</p>}><AlertsContent {...props} /></Suspense></main>;
}
