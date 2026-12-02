import type { ReactNode } from "react";
import Link from "next/link";
import { TriangleAlert, ArrowUpRight } from "lucide-react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import type { readAlertPage } from "@/lib/alerts/read-alerts";

type Row = Awaited<ReturnType<typeof readAlertPage>>["rows"][number];
export function AlertCard({ row, children }: { row: Row; children?: ReactNode }) {
  return <Card className="h-full min-w-0 [--card-spacing:--spacing(5)]">
    <CardHeader>
      <div className="mb-3 flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
        <TriangleAlert size={15} aria-hidden="true" />At or below reorder
      </div>
      <h2 className="break-words text-base font-semibold">
        <Link href={`/stock/${row.item.id}`} className="rounded-sm hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
          {row.item.name}<ArrowUpRight size={15} className="ml-1 inline" aria-hidden="true" />
        </Link>
      </h2>
      <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{row.item.sku}</p>
      <p className="break-words text-xs text-muted-foreground">{row.item.category.name}</p>
    </CardHeader>
    <CardContent className="flex flex-1 flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Global stock</dt>
          <dd className="mt-1 break-all font-mono text-xl font-semibold tabular-nums">{row.onHand}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Reorder level</dt>
          <dd className="mt-1 break-all font-mono text-xl font-semibold tabular-nums">{row.item.reorderLevel}</dd></div>
        <div className="col-span-2 break-words text-xs text-muted-foreground">Quantities in {row.item.unitOfMeasure} · all locations</div>
      </dl>
      <p className="break-words text-xs leading-relaxed text-muted-foreground">Episode started <time dateTime={row.startedAt.toISOString()}>{row.startedAt.toISOString()}</time> (UTC)</p>
      {children && <div className="mt-auto border-t pt-4">{children}</div>}
    </CardContent>
  </Card>;
}
