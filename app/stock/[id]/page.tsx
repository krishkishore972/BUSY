import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Suspense } from "react";
import { getStockItem } from "@/app/lib/stock";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MovementForm } from "../movement-form";
import { ItemTimeline } from "@/components/items/item-timeline";
import { ItemNoteForm } from "@/components/items/note-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[]; historyPage?: string | string[] }> };
async function StockItemContent({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const { item, positions, choices, history, audit, isManager } = await getStockItem(id,
    Array.isArray(query.page) ? undefined : query.page,
    Array.isArray(query.historyPage) ? undefined : query.historyPage);
  return <section className="mx-auto max-w-6xl space-y-6 p-6 sm:p-10">
    <Link className="underline" href="/stock">Back to stock</Link>
    <h1 className="break-words text-3xl font-semibold">{item.name}</h1>
    <p>{item.sku} · Quantities in {item.unitOfMeasure}</p>
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Stock by location</CardTitle></CardHeader><CardContent>
        {!positions.length && <p>No locations yet.</p>}
        <ul className="divide-y">{positions.map((position) => <li key={position.id} className="flex justify-between gap-3 py-2">
          <span>{position.name} <span className="text-xs text-muted-foreground">({position.id.slice(-8)})</span></span>
          <span className="font-mono">{position.quantity}</span>
        </li>)}</ul>
        <p className="mt-3 text-sm text-muted-foreground">Calculated from permanent movements, never entered as a balance.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Record movement</CardTitle></CardHeader><CardContent>
        {item.archivedAt ? <p>This item is archived. History is preserved; new movements are blocked.</p>
          : <MovementForm key={item.id} itemId={item.id} requestId={randomUUID()} locations={choices} isManager={isManager} />}
      </CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Movement history</CardTitle><p>{history.total} movements · oldest first · UTC</p></CardHeader><CardContent>
      {!history.rows.length && <p>No movements recorded yet.</p>}
      <ol className="divide-y">{history.rows.map((movement) => <li key={movement.id} className="space-y-1 py-3">
        <p className="font-medium">{movement.kind} · {movement.quantity} {item.unitOfMeasure}</p>
        <p>{movement.kind === "TRANSFER" ? `${movement.source?.name} → ${movement.destination?.name}` : movement.location?.name}</p>
        <p className="text-sm">{movement.recordedBy.name} · <time dateTime={movement.recordedAt.toISOString()}>{movement.recordedAt.toISOString()}</time></p>
        {movement.reason && <p className="whitespace-pre-wrap text-sm">Reason: {movement.reason}</p>}
      </li>)}</ol>
      <nav aria-label="Movement history pagination" className="mt-4 flex justify-between gap-3">
        {history.page > 1 && <Link className="underline" href={`?page=${history.page - 1}&historyPage=${audit.page}`}>Previous</Link>}
        <span>Page {history.page} of {history.totalPages}</span>
        {history.page < history.totalPages && <Link className="underline" href={`?page=${history.page + 1}&historyPage=${audit.page}`}>Next</Link>}
      </nav>
    </CardContent></Card>
    <Card>
      <CardHeader><CardTitle>Item timeline and notes</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <ItemNoteForm key={item.id} itemId={item.id} noteId={randomUUID()} />
        <ItemTimeline history={audit}
          previousHref={`?page=${history.page}&historyPage=${audit.page - 1}`}
          nextHref={`?page=${history.page}&historyPage=${audit.page + 1}`} />
        {audit.page < audit.totalPages && <Link className="inline-block text-sm underline"
          href={`?page=${history.page}&historyPage=${audit.totalPages}`}>View latest item events</Link>}
      </CardContent>
    </Card>
  </section>;
}
export default function StockItemPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading stock and movements…</p>}><StockItemContent {...props} /></Suspense></main>;
}
