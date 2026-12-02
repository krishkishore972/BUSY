import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Suspense } from "react";
import { requireActiveUser } from "@/app/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReceiptImportForm } from "./import-form";

async function ReceiptImportContent() {
  await requireActiveUser();
  return (
    <section className="mx-auto max-w-5xl space-y-6 p-6 sm:p-10">
      <Link href="/stock" className="underline">Back to stock</Link>
      <h1 className="text-3xl font-semibold">Import stock receipts from CSV</h1>
      <p className="max-w-3xl">
        Each row records a normal receipt movement through the same permission, exact
        quantity and low-stock rules as the movement form. Rows are processed independently:
        a failed row does not undo earlier rows, and every row reports its own result.
      </p>
      <Card>
        <CardHeader><CardTitle>Upload</CardTitle></CardHeader>
        <CardContent>
          <ReceiptImportForm importId={randomUUID()} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Expected columns</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><code>sku,location,quantity</code> (optional: <code>location_id,request_id</code>)</p>
          <p>Example: <code>BOLT-10,Warehouse,40</code></p>
          <p>SKUs and location names are matched case-insensitively. Quantities must be positive with at most 3 decimal places.</p>
          <p>Staff can only import into locations assigned to them. Managers can import into any location.</p>
          <p>Archived items cannot receive stock. CSV files must be 512 KB or smaller and contain at most 1,000 data rows.</p>
        </CardContent>
      </Card>
    </section>
  );
}

export default function ReceiptImportPage() {
  return <main><Suspense fallback={<p role="status" className="p-6">Loading receipt import…</p>}>
    <ReceiptImportContent />
  </Suspense></main>;
}
