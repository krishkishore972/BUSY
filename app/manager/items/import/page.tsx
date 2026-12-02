import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories } from "@/app/lib/items";
import { requireManagerUser } from "@/app/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemImportForm } from "./import-form";

async function ItemImportContent() {
  await requireManagerUser();
  const categories = await getItemCategories();
  return (
    <section className="mx-auto max-w-5xl space-y-6 p-6 sm:p-10">
      <Link href="/manager/items" className="underline">Back to items</Link>
      <h1 className="text-3xl font-semibold">Import items from CSV</h1>
      <p className="max-w-3xl">
        Each row creates one item with its normal creation history. Rows are processed
        independently: a failed row does not roll back earlier rows, and every row reports
        its own result. Existing items are not edited or deleted.
      </p>
      <Card>
        <CardHeader><CardTitle>Upload</CardTitle></CardHeader>
        <CardContent>
          <ItemImportForm categories={categories} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Expected columns</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><code>sku,name,description,unit_of_measure,reorder_level,category</code></p>
          <p>Example: <code>BOLT-10,Hex bolt 10mm,Steel,pieces,25,Hardware</code></p>
          <p>SKUs and category names are matched case-insensitively; display case is preserved.</p>
          <p>Reorder levels use non-negative decimals with at most 3 decimal places. Units are labels, not conversions.</p>
          <p>CSV files must be 512 KB or smaller and contain at most 1,000 data rows.</p>
        </CardContent>
      </Card>
    </section>
  );
}

export default function ItemImportPage() {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading item import…</p>}>
    <ItemImportContent />
  </Suspense></main>;
}
