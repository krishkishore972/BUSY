import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { quantityUnits } from "@/lib/validations/stock";
import type { readItemDiscovery } from "@/lib/items/discovery";
import { ItemStatus } from "./item-status";

type Rows = Awaited<ReturnType<typeof readItemDiscovery>>["rows"];
export function StockTable({ rows }: { rows: Rows }) {
  return <div role="region" aria-label="Stock results table" tabIndex={0} className="overflow-x-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-ring">
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Matching items with ledger-derived stock in the selected scope</caption>
      <thead className="border-b bg-muted/60 text-xs text-muted-foreground"><tr>
        <th scope="col" className="px-4 py-3 font-medium">Item / SKU</th>
        <th scope="col" className="px-4 py-3 font-medium">Category</th>
        <th scope="col" className="px-4 py-3 text-right font-medium">On hand</th>
        <th scope="col" className="px-4 py-3 font-medium">Unit</th>
        <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-medium">Reorder level</th>
        <th scope="col" className="px-4 py-3 font-medium">Status</th>
      </tr></thead>
      <tbody className="divide-y">{rows.map((item) => {
        const low = !item.archivedAt && quantityUnits(item.onHand) <= quantityUnits(item.reorderLevel);
        return <tr key={item.id} className="align-top hover:bg-muted/30">
          <th scope="row" className="min-w-48 max-w-xs break-words px-4 py-4 font-normal">
            <Link href={`/stock/${item.id}`} className="inline-flex items-start gap-2 rounded-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              {item.name}<ArrowUpRight size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground" />
            </Link>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{item.sku}</p>
          </th>
          <td className="min-w-32 max-w-48 break-words px-4 py-4 text-muted-foreground">{item.categoryName}</td>
          <td className="px-4 py-4 text-right">
            <span className={`whitespace-nowrap font-mono tabular-nums ${low ? "font-semibold text-amber-800 dark:text-amber-300" : ""}`}>{item.onHand}</span>
            {low && <span className="mt-1 block whitespace-nowrap text-[10px] font-medium text-amber-800 dark:text-amber-300">At / below reorder</span>}
          </td>
          <td className="max-w-36 break-words px-4 py-4 text-muted-foreground">{item.unitOfMeasure}</td>
          <td className="whitespace-nowrap px-4 py-4 text-right font-mono tabular-nums">{item.reorderLevel}</td>
          <td className="px-4 py-4"><ItemStatus archived={!!item.archivedAt} /></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
