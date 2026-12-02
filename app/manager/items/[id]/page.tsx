import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories, getManagerItem } from "@/app/lib/items";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ItemForm } from "../item-form";
import { LifecycleForm } from "../lifecycle-form";
import { randomUUID } from "node:crypto";
import { ItemTimeline } from "@/components/items/item-timeline";
import { ItemNoteForm } from "@/components/items/note-form";
import { ManagementWorkspace } from "@/components/management/workspace";
import { ItemStatus } from "@/components/items/item-status";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/page-state";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[] }> };
async function ItemContent({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const [{ item, history }, categories] = await Promise.all([
    getManagerItem(id, Array.isArray(query.page) ? undefined : query.page), getItemCategories(),
  ]);
  return (
    <ManagementWorkspace title={item.name} description={`SKU: ${item.sku} · ${item.unitOfMeasure}`}
      actions={<>
        <ItemStatus archived={!!item.archivedAt} />
        <Button variant="outline" nativeButton={false} render={<Link href={`/stock/${item.id}`} />}>View stock & history<ArrowUpRight aria-hidden="true" /></Button>
      </>}>
      <Link className="inline-flex items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring" href="/manager/items"><ArrowLeft size={14} aria-hidden="true" />Back to items</Link>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-6">
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader className="border-b"><CardTitle><h2>Edit item</h2></CardTitle>
            <CardDescription>Changes are saved with the previous value and your identity.</CardDescription></CardHeader>
          <CardContent><ItemForm key={item.id} categories={categories} item={{
            id: item.id, sku: item.sku, name: item.name, description: item.description,
            unitOfMeasure: item.unitOfMeasure, reorderLevel: item.reorderLevel, categoryId: item.categoryId,
          }} /></CardContent>
        </Card>
        <LifecycleForm key={item.archivedAt?.toISOString() ?? "active"} itemId={item.id} archived={!!item.archivedAt} />
        </div>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader><CardTitle><h2>Item audit timeline</h2></CardTitle><CardDescription>Permanent item changes and team notes, separate from stock movements.</CardDescription></CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/20 p-4"><ItemNoteForm key={item.id} itemId={item.id} noteId={randomUUID()} /></div>
            <ItemTimeline history={history} previousHref={`?page=${history.page - 1}`} nextHref={`?page=${history.page + 1}`} />
            {history.page < history.totalPages && <Link className="inline-block text-sm underline"
              href={`?page=${history.totalPages}`}>View latest item events</Link>}
          </CardContent>
        </Card>
      </div>
    </ManagementWorkspace>
  );
}
export default function ItemPage(props: Props) {
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading item…" /></div>}><ItemContent {...props} /></Suspense></main>;
}
