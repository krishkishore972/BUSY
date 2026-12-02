import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Suspense } from "react";
import { requireActiveUser } from "@/app/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReceiptImportForm } from "./import-form";
import { PageHeader } from "@/components/page-header";
import { PageState } from "@/components/page-state";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";

async function ReceiptImportContent() {
  await requireActiveUser();
  return (
    <section className="mx-auto max-w-6xl space-y-6 p-6 sm:p-10">
      <Link href="/stock" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary hover:underline"><ArrowLeft size={14} aria-hidden="true" />Back to stock</Link>
      <PageHeader title="Import stock receipts" description="Upload a CSV to record receipts in bulk. Every row gets its own result, using the same stock and permission rules as individual movements." />
      <Card className="min-w-0 [--card-spacing:--spacing(5)]">
        <CardHeader className="border-b"><CardTitle><h2>Upload receipts CSV</h2></CardTitle></CardHeader>
        <CardContent>
          <ReceiptImportForm importId={randomUUID()} />
        </CardContent>
      </Card>
      <Card className="min-w-0 [--card-spacing:--spacing(5)]">
        <CardHeader><CardTitle><h2 className="flex items-center gap-2"><FileSpreadsheet size={17} aria-hidden="true" />CSV format guide</h2></CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-xs text-foreground"><code>sku,location,quantity</code></p>
          <p>Optional columns: <code>location_id,request_id</code></p>
          <p className="overflow-x-auto rounded-lg border p-3 font-mono text-xs"><code>BOLT-10,Warehouse,40</code></p>
          <p>Example only: replace the SKU and location with existing inventory records.</p>
          <p>SKUs and location names are matched case-insensitively. Quantities must be positive with at most 3 decimal places.</p>
          <p>Staff can only import into locations assigned to them. Managers can import into any location.</p>
          <p>Archived items cannot receive stock. CSV files must be 512 KB or smaller and contain at most 1,000 data rows.</p>
        </CardContent>
      </Card>
    </section>
  );
}

export default function ReceiptImportPage() {
  return <main><Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading receipt import…" /></div>}>
    <ReceiptImportContent />
  </Suspense></main>;
}
