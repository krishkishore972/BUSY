"use client";

import { useActionState } from "react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialAssignmentState } from "@/lib/assignments/form-state";
import { unassignStaffAction } from "./actions";

export function UnassignForm({ userId, locationId, label }: {
  userId: string; locationId: string; label: string;
}) {
  const [state, formAction, pending] = useActionState(unassignStaffAction, initialAssignmentState);
  const error = state.error ?? state.errors?.userId?.[0] ?? state.errors?.locationId?.[0];
  return (
    <Form action={formAction} aria-busy={pending} className="mt-3 space-y-2">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="locationId" value={locationId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending} aria-label={`Unassign ${label}`}>
        {pending && <Spinner />}{pending ? "Removing…" : "Unassign"}
      </Button>
      {error && <FieldError>{error}</FieldError>}
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </Form>
  );
}
