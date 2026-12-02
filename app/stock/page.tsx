import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { getStockItems } from "@/app/lib/stock";
import { ItemDiscoveryForm } from "@/components/items/discovery-form";
import { itemDiscoveryHref } from "@/lib/validations/item-discovery";
import { PageHeader } from "@/components/page-header";
import { PageState } from "@/components/page-state";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { StockTable } from "@/components/items/stock-table";
import { PaginationNav } from "@/components/pagination-nav";
import { Download, Upload, MapPin } from "lucide-react";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
async function StockContent({ searchParams }: Props) {
  const query = await searchParams;
  const { result, values, errors, categories, locations } = await getStockItems(query);
  const selectedLocation = result?.filters.locationId
    ? locations.find((location) => location.id === result.filters.locationId) : null;
   return <section className="mx-auto max-w-7xl space-y-6 p-6 sm:p-10">
    <PageHeader title="Stock and movements" description="Find items, check stock across locations, and record movements." actions={<>
        <Button variant="outline" nativeButton={false} render={<Link href="/stock/import" />}>
           <Upload aria-hidden="true" />Import receipts CSV
        </Button>
        <Button nativeButton={false} render={<Link href="/stock/export" prefetch={false} />}>
           <Download aria-hidden="true" />Download stock CSV
        </Button>
    </>} />
    <p className="text-sm text-muted-foreground">
      The export includes every item and location, including archived items and zero balances.
    </p>
     {errors && <PageState kind="error" title="Check your filters" description="Results are not shown until invalid selections are corrected below." />}
    <ItemDiscoveryForm values={values} errors={errors} categories={categories} locations={locations} />
     {result && <Card className="min-w-0 [--card-spacing:--spacing(5)]">
       <CardHeader className="flex flex-wrap items-center justify-between gap-3">
         <CardTitle><h2>Inventory <span className="ml-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{result.total}</span></h2></CardTitle>
         <p role="status" className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><MapPin size={14} aria-hidden="true" />
           <span className="break-words">Stock scope: {selectedLocation ? `${selectedLocation.name} · ${selectedLocation.id}` : "All locations"}</span></p>
       </CardHeader>
       <CardContent className="min-w-0 space-y-4">
         {!result.rows.length ? <PageState title="No items match your filters" description="Try another search, change the stock scope, or clear your filters."
           action={<Button variant="outline" nativeButton={false} render={<Link href="/stock" />}>Clear filters</Button>} />
           : <StockTable rows={result.rows} />}
         <PaginationNav label="Stock pagination" page={result.page} totalPages={result.totalPages}
           previousHref={itemDiscoveryHref(result.filters, result.page - 1)} nextHref={itemDiscoveryHref(result.filters, result.page + 1)} />
       </CardContent>
     </Card>}
  </section>;
}
export default function StockPage(props: Props) {
   return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading stock…" /></div>}><StockContent {...props} /></Suspense></main>;
}
