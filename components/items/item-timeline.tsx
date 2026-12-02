import type { ItemTimelinePage } from "@/lib/items/read-timeline";
import { PaginationNav } from "@/components/pagination-nav";
import { PageState } from "@/components/page-state";
import { MessageSquareText, History } from "lucide-react";

export function ItemTimeline({ history, previousHref, nextHref }: {
  history: ItemTimelinePage; previousHref: string; nextHref: string;
}) {
  return <div>
    <p className="mb-4 text-xs text-muted-foreground">{history.total} events · oldest first · UTC</p>
    {!history.rows.length && <PageState title="No recorded audit events for this existing item" />}
    <ol className="mb-4 space-y-4" aria-label="Item audit timeline">
      {history.rows.map((event) => <li key={event.id} className="flex items-start gap-3 rounded-lg border p-4 text-sm">
        <span className="rounded-lg bg-muted p-2 text-muted-foreground">{event.kind === "NOTE" ? <MessageSquareText size={16} aria-hidden="true" /> : <History size={16} aria-hidden="true" />}</span>
        <div className="min-w-0 flex-1 space-y-3">
          <div><p className="break-words font-medium">{event.kind.replaceAll("_", " ")}{event.fieldName ? ` · ${event.fieldName}` : ""}</p>
            <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{event.actor.name} · <time dateTime={event.createdAt.toISOString()}>{event.createdAt.toISOString()}</time></p></div>
          {event.kind === "NOTE" ? <p className="whitespace-pre-wrap break-words">{event.noteText}</p> : (
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
              {event.kind !== "CREATED" && <div className="min-w-0 rounded-md bg-muted/50 p-3"><dt className="mb-1 text-xs text-muted-foreground">Old value</dt><dd className="whitespace-pre-wrap break-all font-mono text-xs">{JSON.stringify(event.oldValue)}</dd></div>}
              <div className={`min-w-0 rounded-md bg-primary/5 p-3 ${event.kind === "CREATED" ? "sm:col-span-2" : ""}`}>
                <dt className="mb-1 text-xs text-muted-foreground">New value</dt><dd className="whitespace-pre-wrap break-all font-mono text-xs">{JSON.stringify(event.newValue, null, 2)}</dd>
              </div>
            </dl>
          )}
        </div>
      </li>)}
    </ol>
    <PaginationNav label="Item audit pagination" page={history.page} totalPages={history.totalPages}
      previousHref={previousHref} nextHref={nextHref} />
  </div>;
}
