import Link from "next/link";
import { Suspense } from "react";
import { getStockItems } from "@/app/lib/stock";

type Props = { searchParams: Promise<{ page?: string | string[]; archived?: string }> };
async function StockContent({ searchParams }: Props) {
  const query = await searchParams;
  const archived = query.archived === "true";
  const result = await getStockItems(Array.isArray(query.page) ? undefined : query.page, archived);
  return <section className="mx-auto max-w-4xl space-y-6 p-6 sm:p-10">
    <Link href="/" className="underline">Back to home</Link>
    <h1 className="text-3xl font-semibold">Stock and movements</h1>
    <nav className="flex gap-4" aria-label="Stock item status">
      <Link className="underline" href="/stock" aria-current={!archived ? "page" : undefined}>Active</Link>
      <Link className="underline" href="/stock?archived=true" aria-current={archived ? "page" : undefined}>Archived history</Link>
    </nav>
    <p role="status">{result.total} {archived ? "archived" : "active"} items</p>
    {!result.rows.length && <p>No items found.</p>}
    <ul className="divide-y">{result.rows.map((item) => <li key={item.id} className="py-3">
      <Link href={`/stock/${item.id}`} className="break-words font-medium underline">{item.name}</Link>
      <p className="break-words text-sm">{item.sku} · {item.unitOfMeasure}</p>
    </li>)}</ul>
    <nav aria-label="Stock pagination" className="flex justify-between gap-3">
      {result.page > 1 && <Link className="underline" href={`/stock?archived=${archived}&page=${result.page - 1}`}>Previous</Link>}
      <span>Page {result.page} of {result.totalPages}</span>
      {result.page < result.totalPages && <Link className="underline" href={`/stock?archived=${archived}&page=${result.page + 1}`}>Next</Link>}
    </nav>
  </section>;
}
export default function StockPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading stock…</p>}><StockContent {...props} /></Suspense></main>;
}
