import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { getStockItems } from "@/app/lib/stock";
import { ItemDiscoveryForm } from "@/components/items/discovery-form";
import { itemDiscoveryHref } from "@/lib/validations/item-discovery";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
async function StockContent({ searchParams }: Props) {
  const query = await searchParams;
  const { result, values, errors, categories, locations } = await getStockItems(query);
  const selectedLocation = result?.filters.locationId
    ? locations.find((location) => location.id === result.filters.locationId) : null;
  return <section className="mx-auto max-w-6xl space-y-6 p-6 sm:p-10">
    <Link href="/" className="underline">Back to home</Link>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">Stock and movements</h1>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" nativeButton={false} render={<Link href="/stock/import" />}>
          Import receipts CSV
        </Button>
        <Button nativeButton={false} render={<Link href="/stock/export" prefetch={false} />}>
          Download stock CSV
        </Button>
      </div>
    </div>
    <p className="text-sm text-muted-foreground">
      The export includes every item and location, including archived items and zero balances.
    </p>
    {errors && <p role="alert">Check the filters below. Results are not shown until invalid selections are corrected.</p>}
    <ItemDiscoveryForm values={values} errors={errors} categories={categories} locations={locations} />
    {result && <>
      <p role="status">{result.total} matching {result.total === 1 ? "item" : "items"} · Stock scope: {selectedLocation?.name ?? "All locations"}</p>
      {!result.rows.length ? <p>No items match these filters. Try another search or clear the filters.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Matching items with ledger-derived stock in the selected scope</caption>
            <thead><tr className="border-b">
              <th scope="col" className="p-3">Item / SKU</th><th scope="col" className="p-3">Category</th>
              <th scope="col" className="p-3 text-right">On hand</th><th scope="col" className="p-3">Unit</th>
              <th scope="col" className="p-3 text-right">Reorder level</th><th scope="col" className="p-3">Status</th>
            </tr></thead>
            <tbody>{result.rows.map((item) => <tr key={item.id} className="border-b">
              <th scope="row" className="max-w-xs break-words p-3 font-normal">
                <Link href={`/stock/${item.id}`} className="font-medium underline">{item.name}</Link>
                <p className="text-muted-foreground">{item.sku}</p>
              </th>
              <td className="p-3">{item.categoryName}</td><td className="p-3 text-right font-mono">{item.onHand}</td>
              <td className="p-3">{item.unitOfMeasure}</td><td className="p-3 text-right font-mono">{item.reorderLevel}</td>
              <td className="p-3">{item.archivedAt ? "Archived" : "Active"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      <nav aria-label="Stock pagination" className="flex justify-between gap-3">
        {result.page > 1 && <Link className="underline" href={itemDiscoveryHref(result.filters, result.page - 1)}>Previous</Link>}
        <span>Page {result.page} of {result.totalPages}</span>
        {result.page < result.totalPages && <Link className="underline" href={itemDiscoveryHref(result.filters, result.page + 1)}>Next</Link>}
      </nav>
    </>}
  </section>;
}
export default function StockPage(props: Props) {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading stock…</p>}><StockContent {...props} /></Suspense></main>;
}
