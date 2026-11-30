import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories, getManagerItem } from "@/app/lib/items";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemForm } from "../item-form";
import { LifecycleForm } from "../lifecycle-form";
import { randomUUID } from "node:crypto";
import { ItemTimeline } from "@/components/items/item-timeline";
import { ItemNoteForm } from "@/components/items/note-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[] }> };
async function ItemContent({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const [{ item, history }, categories] = await Promise.all([
    getManagerItem(id, Array.isArray(query.page) ? undefined : query.page), getItemCategories(),
  ]);
  return (
    <section className="mx-auto max-w-6xl space-y-6 p-6 sm:p-10">
      <Link className="underline" href="/manager/items">Back to items</Link>
      <h1 className="break-words text-3xl font-semibold">{item.name}</h1>
      <p>{item.archivedAt ? "Archived — hidden from the active list." : "Active"}</p>
      <Link className="inline-block underline" href={`/stock/${item.id}`}>View stock and movement history</Link>
      <LifecycleForm key={item.archivedAt?.toISOString() ?? "active"} itemId={item.id} archived={!!item.archivedAt} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Edit item</CardTitle></CardHeader>
          <CardContent><ItemForm key={item.id} categories={categories} item={{
            id: item.id, sku: item.sku, name: item.name, description: item.description,
            unitOfMeasure: item.unitOfMeasure, reorderLevel: item.reorderLevel, categoryId: item.categoryId,
          }} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Item audit timeline</CardTitle></CardHeader>
          <CardContent className="space-y-6">
            <ItemNoteForm key={item.id} itemId={item.id} noteId={randomUUID()} />
            <ItemTimeline history={history} previousHref={`?page=${history.page - 1}`} nextHref={`?page=${history.page + 1}`} />
            {history.page < history.totalPages && <Link className="inline-block text-sm underline"
              href={`?page=${history.totalPages}`}>View latest item events</Link>}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
export default function ItemPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading item…</p>}><ItemContent {...props} /></Suspense></main>;
}
