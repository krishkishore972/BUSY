import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Suspense } from "react";
import { getStockItem } from "@/app/lib/stock";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { MovementForm } from "../movement-form";
import { ItemTimeline } from "@/components/items/item-timeline";
import { ItemNoteForm } from "@/components/items/note-form";
import { PageHeader } from "@/components/page-header";
import { PageState } from "@/components/page-state";
import { ItemStatus } from "@/components/items/item-status";
import { LocationBalances } from "@/components/items/location-balances";
import { MovementHistory } from "@/components/items/movement-history";
import { PaginationNav } from "@/components/pagination-nav";
import { ArrowLeft, LockKeyhole } from "lucide-react";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[]; historyPage?: string | string[] }> };
async function StockItemContent({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const { item, positions, choices, history, audit, isManager } = await getStockItem(id,
    Array.isArray(query.page) ? undefined : query.page,
    Array.isArray(query.historyPage) ? undefined : query.historyPage);
  return <section className="mx-auto max-w-7xl space-y-6 p-6 sm:p-10">
    <Link className="inline-flex items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring" href="/stock"><ArrowLeft size={15} aria-hidden="true" />Back to stock</Link>
    <div className="break-words">
      <PageHeader title={item.name} description={`SKU: ${item.sku} · Quantities in ${item.unitOfMeasure}`}
        actions={<ItemStatus archived={!!item.archivedAt} />} />
    </div>
    <div className="flex items-start gap-2 rounded-lg border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
      <LockKeyhole size={15} aria-hidden="true" className="shrink-0" />
      <p>Stock is calculated from permanent movements. Original entries cannot be edited or deleted.</p>
    </div>
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card className="min-w-0 [--card-spacing:--spacing(5)]"><CardHeader><CardTitle><h2>Stock by location</h2></CardTitle>
        <CardDescription>All locations, including zero balances.</CardDescription></CardHeader><CardContent>
        <LocationBalances positions={positions} unit={item.unitOfMeasure} />
      </CardContent></Card>
      <Card className="min-w-0 [--card-spacing:--spacing(5)]"><CardHeader className="border-b"><CardTitle><h2>Record movement</h2></CardTitle>
        <CardDescription>{isManager ? "Manage receipts, issues, transfers and adjustments." : "Record stock at your assigned locations."}</CardDescription></CardHeader><CardContent>
        {item.archivedAt ? <PageState title="This item is archived" description="History is preserved. New movements are blocked until a manager restores the item." />
          : <MovementForm key={item.id} itemId={item.id} requestId={randomUUID()} locations={choices} isManager={isManager} />}
      </CardContent></Card>
    </div>
    <Card className="[--card-spacing:--spacing(5)]"><CardHeader><CardTitle><h2>Movement history</h2></CardTitle>
      <CardDescription>{history.total} movements · oldest first · UTC</CardDescription></CardHeader><CardContent className="space-y-4">
      <MovementHistory rows={history.rows} unit={item.unitOfMeasure} />
      <PaginationNav label="Movement history pagination" page={history.page} totalPages={history.totalPages}
        previousHref={`?page=${history.page - 1}&historyPage=${audit.page}`}
        nextHref={`?page=${history.page + 1}&historyPage=${audit.page}`} />
    </CardContent></Card>
    <Card className="[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2>Item timeline and notes</h2></CardTitle>
        <CardDescription>A separate, permanent record of item changes and team notes.</CardDescription></CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-lg border bg-muted/20 p-4"><ItemNoteForm key={item.id} itemId={item.id} noteId={randomUUID()} /></div>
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
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading stock and movements…" /></div>}><StockItemContent {...props} /></Suspense></main>;
}
