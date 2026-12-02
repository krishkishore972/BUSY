import { MapPin } from "lucide-react";
import { PageState } from "@/components/page-state";

export function LocationBalances({ positions, unit }: {
  positions: { id: string; name: string; quantity: string }[]; unit: string;
}) {
  return positions.length ? <ul className="divide-y rounded-lg border">
    {positions.map((position) => <li key={position.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <MapPin size={17} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0"><p className="break-words text-sm font-medium">{position.name}</p>
          <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">ID: {position.id}</p></div>
      </div>
      <div className="max-w-full text-right">
        <p className="break-all font-mono text-xl font-semibold tabular-nums">{position.quantity}</p>
        <p className="break-words text-xs text-muted-foreground">{unit}</p>
      </div>
    </li>)}
  </ul> : <PageState title="No locations yet" description="A manager can create locations to start recording stock." />;
}
