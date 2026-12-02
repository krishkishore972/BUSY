import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories, getManagerItems } from "@/app/lib/items";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ItemForm } from "./item-form";
import { ManagementWorkspace, ManagementColumns } from "@/components/management/workspace";
import { PaginationNav } from "@/components/pagination-nav";
import { PageState } from "@/components/page-state";
import { ManagerItemList } from "@/components/management/item-list";
import { Button } from "@/components/ui/button";
import { Upload, ArrowUpRight } from "lucide-react";

type SearchParams = Promise<{ page?: string | string[]; status?: string | string[] }>;

async function ItemsContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const [{ rows, total, page, totalPages, filter }, categories] = await Promise.all([
    getManagerItems(Array.isArray(params.page) ? undefined : params.page, params.status), getItemCategories(),
  ]);
  return (
    <ManagementWorkspace title="Items" description="Maintain item details, categories and reorder levels. Every change is recorded in the audit timeline."
      actions={<>
        <Button variant="outline" nativeButton={false} render={<Link href="/stock" />}>Explore stock<ArrowUpRight aria-hidden="true" /></Button>
        <Button nativeButton={false} render={<Link href="/manager/items/import" />}><Upload aria-hidden="true" />Import items CSV</Button>
      </>}>
      <nav aria-label="Item status" className="flex w-fit flex-wrap gap-1 rounded-lg border bg-card p-1">
        {["active", "archived", "all"].map((status) => (
          <Link key={status} href={`/manager/items?status=${status}`}
            aria-current={filter === status ? "page" : undefined}
            className={`rounded-md px-4 py-2 text-sm capitalize focus-visible:outline-2 focus-visible:outline-ring ${filter === status ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted"}`}>{status}</Link>
        ))}
      </nav>
      <ManagementColumns>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader><CardTitle><h2>Catalogue</h2></CardTitle><CardDescription role="status">{total} matching items</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <ManagerItemList rows={rows} filter={filter} />
            <PaginationNav label="Item pagination" page={page} totalPages={totalPages}
              previousHref={`/manager/items?status=${filter}&page=${page - 1}`} nextHref={`/manager/items?status=${filter}&page=${page + 1}`} />
          </CardContent>
        </Card>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader className="border-b"><CardTitle><h2>Create item</h2></CardTitle><CardDescription>Add to the catalogue. Stock is recorded separately through movements.</CardDescription></CardHeader>
          <CardContent>
            {!categories.length && <p className="mb-4">First <Link className="underline" href="/manager/categories">create a category</Link>.</p>}
            <ItemForm categories={categories} />
          </CardContent>
        </Card>
      </ManagementColumns>
    </ManagementWorkspace>
  );
}
export default function ItemsPage({ searchParams }: { searchParams: SearchParams }) {
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading items…" /></div>}>
    <ItemsContent searchParams={searchParams} />
  </Suspense></main>;
}
