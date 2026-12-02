"use client";
import Form from "next/form";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { initialDismissAlertState } from "@/lib/alerts/form-state";
import { dismissAlertAction } from "./actions";

export function DismissAlertForm({ episodeId }: { episodeId: string }) {
  const [state, action, pending] = useActionState(dismissAlertAction, initialDismissAlertState);
  const error = state.error ?? state.errors?.episodeId?.[0];
  return <Form action={action} aria-busy={pending} className="mt-3 space-y-2" aria-label="Dismiss low-stock episode">
    <input type="hidden" name="episodeId" value={episodeId} />
    <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}{pending ? "Dismissing…" : "Dismiss for everyone"}</Button>
    {(error || state.message) && <p role={error ? "alert" : "status"} className="text-sm">{error ?? state.message}</p>}
  </Form>;
}
