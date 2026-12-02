"use client";

import Form from "next/form";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialItemState } from "@/lib/items/form-state";
import { archiveItemAction, restoreItemAction } from "./actions";
import { Archive, ArchiveRestore } from "lucide-react";

export function LifecycleForm({ itemId, archived }: { itemId: string; archived: boolean }) {
  const [state, action, pending] = useActionState(archived ? restoreItemAction : archiveItemAction, initialItemState);
  return (
    <Form action={action} aria-label={archived ? "Restore item" : "Archive item"} aria-busy={pending}
      className={`space-y-4 rounded-xl border p-5 ${archived ? "border-primary/20 bg-primary/5" : "bg-card"}`}>
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-muted p-2 text-muted-foreground">{archived ? <ArchiveRestore size={18} aria-hidden="true" /> : <Archive size={18} aria-hidden="true" />}</span>
        <div><h2 className="text-sm font-semibold">{archived ? "Restore to active inventory" : "Archive this item"}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{archived
            ? "This item is hidden from normal lists and cannot receive new movements. Restore it to resume stock operations."
            : "Hide this item from active lists and block new stock movements. You can restore it later. Existing history and notes are kept."}</p>
        </div>
      </div>
      <input type="hidden" name="itemId" value={itemId} />
      <Button type="submit" variant={archived ? "default" : "outline"} disabled={pending}>
        {pending && <Spinner />}{pending ? "Saving…" : archived ? "Restore item" : "Archive item"}
      </Button>
      {(state.error || state.errors?.itemId || state.message) && (
        <p role={state.error || state.errors ? "alert" : "status"} className="text-sm">
          {state.error ?? state.errors?.itemId?.[0] ?? state.message}
        </p>
      )}
    </Form>
  );
}
