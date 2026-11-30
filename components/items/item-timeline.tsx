import Link from "next/link";
import type { ItemTimelinePage } from "@/lib/items/read-timeline";

export function ItemTimeline({ history, previousHref, nextHref }: {
  history: ItemTimelinePage; previousHref: string; nextHref: string;
}) {
  return <div>
    <p className="mb-3 text-sm">{history.total} events · oldest first · UTC</p>
    {!history.rows.length && <p>No recorded audit events for this existing item.</p>}
    <ol className="divide-y" aria-label="Item audit timeline">
      {history.rows.map((event) => <li key={event.id} className="space-y-2 py-3 text-sm">
        <p className="font-medium">{event.kind.replaceAll("_", " ")}{event.fieldName ? ` · ${event.fieldName}` : ""}</p>
        <p>{event.actor.name} · <time dateTime={event.createdAt.toISOString()}>{event.createdAt.toISOString()}</time></p>
        {event.kind === "NOTE" ? <p className="whitespace-pre-wrap break-words">{event.noteText}</p> : (
          <dl className="space-y-1 break-words">
            {event.kind !== "CREATED" && <><dt>Old value</dt><dd className="whitespace-pre-wrap font-mono">{JSON.stringify(event.oldValue)}</dd></>}
            <dt>New value</dt><dd className="whitespace-pre-wrap font-mono">{JSON.stringify(event.newValue, null, 2)}</dd>
          </dl>
        )}
      </li>)}
    </ol>
    <nav aria-label="Item audit pagination" className="mt-4 flex justify-between gap-3 text-sm">
      {history.page > 1 && <Link className="underline" href={previousHref}>Previous events</Link>}
      <span>Page {history.page} of {history.totalPages}</span>
      {history.page < history.totalPages && <Link className="underline" href={nextHref}>Next events</Link>}
    </nav>
  </div>;
}
