import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories, getManagerItems } from "@/app/lib/items";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemForm } from "./item-form";

type SearchParams = Promise<{ page?: string | string[]; status?: string | string[] }>;

async function ItemsContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const [{ rows, total, page, totalPages, filter }, categories] = await Promise.all([
    getManagerItems(Array.isArray(params.page) ? undefined : params.page, params.status), getItemCategories(),
  ]);
  return (
    <section className="mx-auto max-w-6xl space-y-6 p-6 sm:p-10">
      <Link href="/" className="underline">Back to home</Link>
      <h1 className="text-3xl font-semibold">Items</h1>
      <nav aria-label="Item tools" className="flex flex-wrap gap-4">
        <Link href="/stock" className="underline">Search items, filter stock and sort the catalogue</Link>
        <Link href="/manager/items/import" className="underline">Import items from CSV</Link>
      </nav>
      <nav aria-label="Item status" className="flex gap-4">
        {["active", "archived", "all"].map((status) => (
          <Link key={status} href={`/manager/items?status=${status}`}
            aria-current={filter === status ? "page" : undefined} className="capitalize underline">{status}</Link>
        ))}
      </nav>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Existing items</CardTitle><p role="status">{total} matching items</p></CardHeader>
          <CardContent>
            {!rows.length ? <p>No {filter === "all" ? "" : filter} items found.</p> : (
              <ul className="divide-y">
                {rows.map((item) => (
                  <li key={item.id} className="space-y-1 py-3">
                    <Link href={`/manager/items/${item.id}`} className="break-words font-medium underline">{item.name}</Link>
                    <p className="break-words text-sm">{item.sku} · {item.category.name}</p>
                    <p className="text-sm text-muted-foreground">{item.archivedAt ? "Archived" : "Active"}</p>
                  </li>
                ))}
              </ul>
            )}
            <nav aria-label="Item pagination" className="mt-4 flex justify-between gap-3 text-sm">
              {page > 1 && <Link className="underline" href={`/manager/items?status=${filter}&page=${page - 1}`}>Previous</Link>}
              <span>Page {page} of {totalPages}</span>
              {page < totalPages && <Link className="underline" href={`/manager/items?status=${filter}&page=${page + 1}`}>Next</Link>}
            </nav>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Create item</CardTitle></CardHeader>
          <CardContent>
            {!categories.length && <p className="mb-4">First <Link className="underline" href="/manager/categories">create a category</Link>.</p>}
            <ItemForm categories={categories} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
export default function ItemsPage({ searchParams }: { searchParams: SearchParams }) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading items…</p>}>
    <ItemsContent searchParams={searchParams} />
  </Suspense></main>;
}
