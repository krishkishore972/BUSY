"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef } from "react";
import { addItemNoteAction } from "@/app/stock/note-actions";
import { initialItemNoteState } from "@/lib/items/note-state";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";

export function ItemNoteForm({ itemId, noteId }: { itemId: string; noteId: string }) {
  const [state, action, pending] = useActionState(addItemNoteAction, initialItemNoteState(itemId, noteId));
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const generalError = state.error ?? state.errors?.itemId?.[0] ?? state.errors?.noteId?.[0];
  const id = `item-note-${itemId}`;
  useEffect(() => {
    if (state.message || state.error || state.errors?.itemId || state.errors?.noteId) feedbackRef.current?.focus();
    else if (state.errors?.noteText) noteRef.current?.focus();
  }, [state]);
  return <Form action={action} noValidate aria-label="Add permanent item note" aria-busy={pending}>
    <input type="hidden" name="itemId" value={itemId} />
    <input type="hidden" name="noteId" value={state.values.noteId} />
    <FieldGroup>
      <Field data-invalid={!!state.errors?.noteText}>
        <FieldLabel htmlFor={id}>Add a note</FieldLabel>
        <Textarea ref={noteRef} id={id} name="noteText" required maxLength={2000}
          defaultValue={state.values.noteText} disabled={pending} rows={4}
          aria-invalid={!!state.errors?.noteText} aria-describedby={`${id}-help ${id}-error`} />
        <p id={`${id}-help`} className="text-sm text-muted-foreground">
          Up to 2,000 characters. Notes are permanent: nobody, including managers, can edit or delete them. To correct a note, add another.
        </p>
        <FieldError id={`${id}-error`}>{state.errors?.noteText?.[0]}</FieldError>
      </Field>
      <Button type="submit" disabled={pending}>{pending && <Spinner />}{pending ? "Adding…" : "Add permanent note"}</Button>
      {(generalError || state.message) && <div ref={feedbackRef} tabIndex={-1}
        role={generalError ? "alert" : "status"} className="rounded-lg border p-3 text-sm">{generalError ?? state.message}</div>}
    </FieldGroup>
  </Form>;
}
