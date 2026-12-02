import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, SlidersHorizontal } from "lucide-react";
import type { readMovementHistory } from "@/lib/stock/read-history";
import { PageState } from "@/components/page-state";

type Row = Awaited<ReturnType<typeof readMovementHistory>>["rows"][number];
type DisplayRow = Omit<Row, "quantity"> & { quantity: string };
const kinds = {
  RECEIPT: { label: "Receipt", icon: ArrowDownLeft, style: "bg-primary/10 text-primary" },
  ISSUE: { label: "Issue", icon: ArrowUpRight, style: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200" },
  TRANSFER: { label: "Transfer", icon: ArrowLeftRight, style: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  ADJUSTMENT: { label: "Adjustment", icon: SlidersHorizontal, style: "bg-muted text-foreground" },
};
export function MovementHistory({ rows, unit }: { rows: DisplayRow[]; unit: string }) {
  if (!rows.length) return <PageState title="No movements recorded yet" description="Receipts, issues, transfers and adjustments will appear here in order." />;
  return <ol aria-label="Stock movement history" className="divide-y rounded-lg border">
    {rows.map((movement) => {
      const kind = kinds[movement.kind];
      const Icon = kind.icon;
      const site = (location: { id: string; name: string } | null) => location
        ? <span className="break-words">{location.name}<span className="ml-1 break-all font-mono text-[10px] text-muted-foreground">({location.id})</span></span> : "—";
      return <li key={movement.id} className="flex items-start gap-3 p-4 sm:gap-4">
        <span className={`mt-0.5 rounded-lg p-2 ${kind.style}`}><Icon size={17} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{kind.label}</p>
            <p className="break-all font-mono text-sm font-medium tabular-nums">{movement.quantity} <span className="font-sans text-xs font-normal text-muted-foreground">{unit}</span></p>
          </div>
          <p className="text-sm">{movement.kind === "TRANSFER"
            ? <>{site(movement.source)} <span className="px-1 text-muted-foreground" aria-label="to">→</span> {site(movement.destination)}</>
            : site(movement.location)}</p>
          <p className="break-words text-xs leading-relaxed text-muted-foreground">{movement.recordedBy.name} · <time dateTime={movement.recordedAt.toISOString()}>{movement.recordedAt.toISOString()}</time></p>
          {movement.reason && <div className="rounded-md bg-muted/50 p-3 text-sm">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Adjustment reason</p>
            <p className="whitespace-pre-wrap break-words">{movement.reason}</p>
          </div>}
        </div>
      </li>;
    })}
  </ol>;
}
