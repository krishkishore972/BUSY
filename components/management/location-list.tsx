import { MapPin } from "lucide-react";
import { PageState } from "@/components/page-state";

export function LocationList({ rows }: {
  rows: { id: string; name: string; description: string | null; createdAt: Date }[];
}) {
  if (!rows.length) return <PageState title="No locations yet" description="Create a warehouse, shop or site using the form to start organising stock." />;
  return <ul aria-label="Locations" className="space-y-3">
    {rows.map((location) => <li key={location.id} className="flex items-start gap-3 rounded-lg border p-4">
      <span className="rounded-lg bg-primary/10 p-2 text-primary"><MapPin size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-sm font-semibold">{location.name}</h3>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{location.description || "No description"}</p>
        <p className="mt-3 break-all font-mono text-[10px] text-muted-foreground">ID: {location.id}</p>
        <p className="mt-1 text-xs text-muted-foreground">Created <time dateTime={location.createdAt.toISOString()}>{location.createdAt.toISOString().slice(0, 10)} (UTC)</time></p>
      </div>
    </li>)}
  </ul>;
}
