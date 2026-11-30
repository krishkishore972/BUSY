"use client";

import Form from "next/form";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialItemState } from "@/lib/items/form-state";
import { archiveItemAction, restoreItemAction } from "./actions";

export function LifecycleForm({ itemId, archived }: { itemId: string; archived: boolean }) {
  const [state, action, pending] = useActionState(archived ? restoreItemAction : archiveItemAction, initialItemState);
  return (
    <Form action={action} aria-busy={pending} className="space-y-3">
      <input type="hidden" name="itemId" value={itemId} />
      <Button type="submit" variant="outline" disabled={pending}>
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
