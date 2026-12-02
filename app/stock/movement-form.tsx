"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef, useState } from "react";
import { recordMovementAction } from "./actions";
import { initialMovementState } from "@/lib/stock/form-state";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ArrowLeftRight, LockKeyhole } from "lucide-react";

export function MovementForm({ itemId, requestId, locations, isManager }: {
  itemId: string; requestId: string; locations: { id: string; name: string }[]; isManager: boolean;
}) {
  const [state, action, pending] = useActionState(recordMovementAction, initialMovementState(itemId, requestId));
  const [kind, setKind] = useState("RECEIPT");
  const feedback = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.message || state.error || state.errors?.requestId || state.errors?.itemId) feedback.current?.focus();
    else if (state.errors) {
      const first = form.current?.elements.namedItem(Object.keys(state.errors)[0]);
      if (first instanceof HTMLElement) first.focus();
    }
  }, [state]);
  const locationField = (name: "locationId" | "sourceLocationId" | "destinationLocationId", label: string) => (
    <Field data-invalid={!!state.errors?.[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <NativeSelect id={name} name={name} defaultValue={state.values[name]} disabled={pending}
        aria-invalid={!!state.errors?.[name]} aria-describedby={state.errors?.[name] ? `${name}-error` : undefined} required>
        <NativeSelectOption value="">Choose location</NativeSelectOption>
        {locations.map((location) => <NativeSelectOption key={location.id} value={location.id}>{location.name} · {location.id.slice(-8)}</NativeSelectOption>)}
      </NativeSelect>
      {state.errors?.[name] && <FieldError id={`${name}-error`}>{state.errors[name]?.[0]}</FieldError>}
    </Field>
  );
  const error = state.error ?? state.errors?.requestId?.[0] ?? state.errors?.itemId?.[0];
  return (
    <Form action={action} ref={form} noValidate aria-label="Record stock movement" aria-busy={pending}>
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="requestId" value={state.values.requestId} />
      <FieldGroup className="gap-5">
        <Field data-invalid={!!state.errors?.kind}>
          <FieldLabel htmlFor="movement-kind">Movement kind</FieldLabel>
          <NativeSelect id="movement-kind" name="kind" value={kind} disabled={pending} onChange={(event) => setKind(event.target.value)}>
            <NativeSelectOption value="RECEIPT">Receipt — stock arriving</NativeSelectOption>
            <NativeSelectOption value="ISSUE">Issue — stock leaving</NativeSelectOption>
            <NativeSelectOption value="TRANSFER">Transfer — between locations</NativeSelectOption>
            {isManager && <NativeSelectOption value="ADJUSTMENT">Adjustment — correct a discrepancy</NativeSelectOption>}
          </NativeSelect>
          {state.errors?.kind && <FieldError>{state.errors.kind[0]}</FieldError>}
        </Field>
        {kind === "TRANSFER" ? <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><ArrowLeftRight size={14} aria-hidden="true" />Both locations update together</p>
          {locationField("sourceLocationId", "From")}{locationField("destinationLocationId", "To")}</div>
          : locationField("locationId", "Location")}
        <Field data-invalid={!!state.errors?.quantity}>
          <FieldLabel htmlFor="movement-quantity">Quantity</FieldLabel>
          <Input id="movement-quantity" name="quantity" defaultValue={state.values.quantity} inputMode="decimal"
            maxLength={20} required disabled={pending} aria-invalid={!!state.errors?.quantity}
            aria-describedby="quantity-help quantity-error" />
          <p id="quantity-help" className="text-sm text-muted-foreground">
            {kind === "ADJUSTMENT" ? "Signed nonzero amount, e.g. -2 or 3.125." : "Positive amount, up to 3 decimal places."}
          </p>
          <FieldError id="quantity-error">{state.errors?.quantity?.[0]}</FieldError>
        </Field>
        {kind === "ADJUSTMENT" && <Field data-invalid={!!state.errors?.reason}>
          <FieldLabel htmlFor="movement-reason">Reason</FieldLabel>
          <Textarea id="movement-reason" name="reason" defaultValue={state.values.reason} maxLength={2000}
            required disabled={pending} aria-invalid={!!state.errors?.reason} aria-describedby="reason-error" />
          <FieldError id="reason-error">{state.errors?.reason?.[0]}</FieldError>
        </Field>}
        <p className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground"><LockKeyhole size={14} className="mt-0.5 shrink-0" aria-hidden="true" />Movements cannot be edited or deleted. Transfers change both locations together. Stock cannot go below zero.</p>
        {!locations.length && <p className="rounded-lg border p-3 text-sm">{isManager ? "No locations available. Create a location before recording a movement." : "No assigned locations available. Ask a manager to assign you."}</p>}
        <Button type="submit" disabled={pending || !locations.length}>{pending && <Spinner />}{pending ? "Recording…" : "Record movement"}</Button>
        {(error || state.message) && <div ref={feedback} tabIndex={-1} role={error ? "alert" : "status"} className="rounded-lg border p-3 text-sm">{error ?? state.message}</div>}
      </FieldGroup>
    </Form>
  );
}
