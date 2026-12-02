import { CheckCircle2, CircleAlert, RotateCcw } from "lucide-react";
import type { ItemImportState } from "@/lib/items/import-state";
import type { ReceiptImportState } from "@/lib/stock/import-state";

type Props = { kind: "items"; report: ItemImportState } | { kind: "receipts"; report: ReceiptImportState };
const statusNames = { created: "Created", recorded: "Recorded", replayed: "Already recorded", failed: "Failed" };
function ResultStatus({ status }: { status: keyof typeof statusNames }) {
  const Icon = status === "failed" ? CircleAlert : status === "replayed" ? RotateCcw : CheckCircle2;
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${status === "failed" ? "bg-destructive/10 text-destructive" : status === "replayed" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
    <Icon size={12} aria-hidden="true" />{statusNames[status]}
  </span>;
}
export function ImportResults(props: Props) {
  const { report, kind } = props;
  if (!report.summary) return null;
  const counts = props.kind === "items"
    ? [{ label: "Created", count: props.report.summary!.created }, { label: "Failed", count: props.report.summary!.failed }]
    : [{ label: "Recorded", count: props.report.summary!.recorded }, { label: "Already recorded", count: props.report.summary!.replayed }, { label: "Failed", count: props.report.summary!.failed }];
  return <section aria-label={kind === "items" ? "Item import results" : "Receipt import results"} className="space-y-4 border-t pt-6">
    <div><h2 className="text-lg font-semibold">Import results</h2>
      <p className="mt-1 break-words text-xs text-muted-foreground">{report.summary.total} rows processed{report.fileName ? ` · ${report.fileName}` : ""}</p></div>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {counts.map(({ label, count }) => <div key={label} className="rounded-lg border bg-muted/20 p-3">
        <dt className="text-xs text-muted-foreground">{label}</dt><dd className={`mt-1 text-2xl font-semibold tabular-nums ${label === "Failed" && count > 0 ? "text-destructive" : ""}`}>{count}</dd>
      </div>)}
    </dl>
    {report.results.length > 0 ? <div role="region" aria-label="Import result rows" tabIndex={0} className="overflow-x-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-ring">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Per-row {kind === "items" ? "item" : "receipt"} import results</caption>
        <thead className="border-b bg-muted/50 text-xs text-muted-foreground"><tr>
          <th scope="col" className="px-3 py-3 font-medium">Row</th>
          <th scope="col" className="px-3 py-3 font-medium">SKU</th>
          {kind === "receipts" && <><th scope="col" className="px-3 py-3 font-medium">Location</th><th scope="col" className="px-3 py-3 text-right font-medium">Quantity</th></>}
          <th scope="col" className="px-3 py-3 font-medium">Status</th>
          <th scope="col" className="px-3 py-3 font-medium">Message</th>
        </tr></thead>
        <tbody className="divide-y">{report.results.map((result) => <tr key={result.row} className="align-top hover:bg-muted/20">
          <th scope="row" className="px-3 py-3 font-mono font-normal">{result.row}</th>
          <td className="min-w-28 max-w-48 break-words px-3 py-3 font-mono text-xs">{result.sku || "—"}</td>
          {kind === "receipts" && <><td className="min-w-28 max-w-40 break-words px-3 py-3">{"location" in result ? result.location || "—" : "—"}</td>
            <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">{"quantity" in result ? result.quantity || "—" : "—"}</td></>}
          <td className="px-3 py-3"><ResultStatus status={result.status} /></td>
          <td className="min-w-56 max-w-lg break-words px-3 py-3 text-xs leading-relaxed">
            {result.message}
            {result.itemId && <a className="mt-1 block w-fit rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
              href={`${kind === "items" ? "/manager/items" : "/stock"}/${result.itemId}`}>View item</a>}
          </td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="rounded-lg bg-muted/30 p-4 text-sm text-muted-foreground">No data rows were found in this file.</p>}
  </section>;
}
