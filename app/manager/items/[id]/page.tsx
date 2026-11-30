import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories, getManagerItem } from "@/app/lib/items";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemForm } from "../item-form";
import { LifecycleForm } from "../lifecycle-form";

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
          <CardHeader><CardTitle>Item audit timeline</CardTitle><p>{history.total} events · oldest first</p></CardHeader>
          <CardContent>
            {!history.rows.length && <p>No recorded audit events for this existing item.</p>}
            <ol className="divide-y">
              {history.rows.map((event) => (
                <li key={event.id} className="space-y-2 py-3 text-sm">
                  <p className="font-medium">{event.kind.replaceAll("_", " ")}{event.fieldName ? ` · ${event.fieldName}` : ""}</p>
                  <p>{event.actor.name} · <time dateTime={event.createdAt.toISOString()}>{event.createdAt.toISOString()} (UTC)</time></p>
                  {event.kind === "NOTE" ? <p className="whitespace-pre-wrap">{event.noteText}</p> : (
                    <dl className="space-y-1 break-words">
                      {event.kind !== "CREATED" && <><dt>Old value</dt><dd className="whitespace-pre-wrap font-mono">{JSON.stringify(event.oldValue)}</dd></>}
                      <dt>New value</dt><dd className="whitespace-pre-wrap font-mono">{JSON.stringify(event.newValue, null, 2)}</dd>
                    </dl>
                  )}
                </li>
              ))}
            </ol>
            <nav aria-label="History pagination" className="mt-4 flex justify-between gap-3 text-sm">
              {history.page > 1 && <Link className="underline" href={`?page=${history.page - 1}`}>Previous events</Link>}
              <span>Page {history.page} of {history.totalPages}</span>
              {history.page < history.totalPages && <Link className="underline" href={`?page=${history.page + 1}`}>Next events</Link>}
            </nav>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
export default function ItemPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading item…</p>}><ItemContent {...props} /></Suspense></main>;
}
