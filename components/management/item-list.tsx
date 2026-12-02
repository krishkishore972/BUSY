import Link from "next/link";
import { ItemStatus } from "@/components/items/item-status";
import { PageState } from "@/components/page-state";

export function ManagerItemList({ rows, filter }: {
  rows: { id: string; name: string; sku: string; archivedAt: Date | null; category: { name: string } }[];
  filter: string;
}) {
  if (!rows.length) return <PageState title={`No ${filter === "all" ? "" : `${filter} `}items found`}
    description={filter === "archived" ? "Archived items will appear here with their history preserved." : "Create an item using the form, or import items from CSV."} />;
  return <ul className="space-y-3" aria-label="Manager items">
    {rows.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4">
      <div className="min-w-0 flex-1">
        <Link href={`/manager/items/${item.id}`} className="break-words font-medium hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">{item.name}</Link>
        <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{item.sku}</p>
        <p className="mt-2 break-words text-xs text-muted-foreground">{item.category.name}</p>
      </div>
      <ItemStatus archived={!!item.archivedAt} />
    </li>)}
  </ul>;
}
