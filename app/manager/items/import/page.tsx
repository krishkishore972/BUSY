import Link from "next/link";
import { Suspense } from "react";
import { getItemCategories } from "@/app/lib/items";
import { requireManagerUser } from "@/app/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemImportForm } from "./import-form";
import { ManagementWorkspace } from "@/components/management/workspace";
import { PageState } from "@/components/page-state";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";

async function ItemImportContent() {
  await requireManagerUser();
  const categories = await getItemCategories();
  return (
    <ManagementWorkspace title="Import items" description="Create catalogue items from CSV. Valid rows are saved independently, with creation history. Existing items are never overwritten.">
      <Link href="/manager/items" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary hover:underline"><ArrowLeft size={14} aria-hidden="true" />Back to items</Link>
      <Card className="min-w-0 [--card-spacing:--spacing(5)]">
        <CardHeader className="border-b"><CardTitle><h2>Upload items CSV</h2></CardTitle></CardHeader>
        <CardContent>
          <ItemImportForm categories={categories} />
        </CardContent>
      </Card>
      <Card className="min-w-0 [--card-spacing:--spacing(5)]">
        <CardHeader><CardTitle><h2 className="flex items-center gap-2"><FileSpreadsheet size={17} aria-hidden="true" />CSV format guide</h2></CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-xs text-foreground"><code>sku,name,description,unit_of_measure,reorder_level,category</code></p>
          <p className="overflow-x-auto rounded-lg border p-3 font-mono text-xs"><code>BOLT-10,Hex bolt 10mm,Steel,pieces,25,Hardware</code></p>
          <p>Example only: use an available category and a new SKU.</p>
          <p>SKUs and category names are matched case-insensitively; display case is preserved.</p>
          <p>Reorder levels use non-negative decimals with at most 3 decimal places. Units are labels, not conversions.</p>
          <p>CSV files must be 512 KB or smaller and contain at most 1,000 data rows.</p>
        </CardContent>
      </Card>
    </ManagementWorkspace>
  );
}

export default function ItemImportPage() {
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading item import…" /></div>}>
    <ItemImportContent />
  </Suspense></main>;
}
