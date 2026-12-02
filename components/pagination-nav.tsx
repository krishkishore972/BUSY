import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PaginationNav({ label, page, totalPages, previousHref, nextHref }: {
  label: string; page: number; totalPages: number; previousHref: string; nextHref: string;
}) {
  return <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
    <span className="text-muted-foreground">Page <span className="font-medium text-foreground">{page}</span> of {totalPages}</span>
    <div className="flex gap-2">
      {page > 1 ? <Button variant="outline" nativeButton={false} render={<Link href={previousHref} />}><ChevronLeft aria-hidden="true" />Previous</Button>
        : <Button variant="outline" disabled><ChevronLeft aria-hidden="true" />Previous</Button>}
      {page < totalPages ? <Button variant="outline" nativeButton={false} render={<Link href={nextHref} />}>Next<ChevronRight aria-hidden="true" /></Button>
        : <Button variant="outline" disabled>Next<ChevronRight aria-hidden="true" /></Button>}
    </div>
  </nav>;
}
