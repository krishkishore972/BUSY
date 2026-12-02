"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { initialAssignmentState } from "@/lib/assignments/form-state";
import { assignStaffAction } from "./actions";

type StaffOption = { id: string; name: string; email: string; isActive: boolean };
type LocationOption = { id: string; name: string };

export function AssignmentForm({ staff, locations }: { staff: StaffOption[]; locations: LocationOption[] }) {
  const [state, formAction, pending] = useActionState(assignStaffAction, initialAssignmentState);
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const noOptions = staff.length === 0 || locations.length === 0;

  useEffect(() => {
    if (state.error || state.message) {
      feedbackRef.current?.focus();
      return;
    }
    const field = (["userId", "locationId"] as const).find((key) => state.errors?.[key]?.length);
    if (field) {
      const input = formRef.current?.elements.namedItem(field);
      if (input instanceof HTMLElement) input.focus();
    }
  }, [state]);

  return (
    <Card className="min-w-0 [--card-spacing:--spacing(5)]">
      <CardHeader className="border-b">
        <CardTitle><h2>Assign staff</h2></CardTitle>
        <CardDescription>Choose a staff member and one of their responsible locations.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form id="assignment-form" ref={formRef} action={formAction} noValidate aria-busy={pending}>
          <FieldGroup className="gap-5">
            <Field data-invalid={!!state.errors?.userId?.length} data-disabled={pending || noOptions}>
              <FieldLabel htmlFor="assignment-staff">Staff member</FieldLabel>
              <NativeSelect id="assignment-staff" name="userId" className="w-full"
                defaultValue={state.values.userId} required disabled={pending || noOptions}
                aria-invalid={!!state.errors?.userId?.length}
                aria-describedby={state.errors?.userId ? "assignment-staff-error" : undefined}>
                <NativeSelectOption value="">Select staff</NativeSelectOption>
                {staff.map((user) => (
                  <NativeSelectOption key={user.id} value={user.id}>
                    {user.name} — {user.email}{!user.isActive ? " (inactive)" : ""}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {state.errors?.userId && <FieldError id="assignment-staff-error">{state.errors.userId[0]}</FieldError>}
            </Field>
            <Field data-invalid={!!state.errors?.locationId?.length} data-disabled={pending || noOptions}>
              <FieldLabel htmlFor="assignment-location">Location</FieldLabel>
              <NativeSelect id="assignment-location" name="locationId" className="w-full"
                defaultValue={state.values.locationId} required disabled={pending || noOptions}
                aria-invalid={!!state.errors?.locationId?.length}
                aria-describedby={state.errors?.locationId ? "assignment-location-error" : undefined}>
                <NativeSelectOption value="">Select location</NativeSelectOption>
                {locations.map((location) => (
                  <NativeSelectOption key={location.id} value={location.id}>
                    {location.name} — {location.id.slice(-8)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {state.errors?.locationId && <FieldError id="assignment-location-error">{state.errors.locationId[0]}</FieldError>}
            </Field>
            {staff.length === 0 && (
              <FieldDescription>No staff accounts yet. <Link href="/staff/new" className="underline">Create staff</Link>.</FieldDescription>
            )}
            {locations.length === 0 && (
              <FieldDescription>No locations yet. <Link href="/manager/locations" className="underline">Create a location</Link>.</FieldDescription>
            )}
            <FieldDescription>
              Assign the same staff member again to add another location. Inactive accounts remain unable to sign in.
            </FieldDescription>
            {(state.error || state.message) && (
              <div ref={feedbackRef} tabIndex={-1} role={state.error ? "alert" : "status"}
                className="rounded-lg border p-3 text-sm">
                {state.error ? <span className="text-destructive">{state.error}</span> : (
                  <><p>{state.message}</p><Link href="/manager/assignments?page=1" className="underline">View newest assignments</Link></>
                )}
              </div>
            )}
          </FieldGroup>
        </Form>
      </CardContent>
      <CardFooter>
        <Button type="submit" form="assignment-form" disabled={pending || noOptions} className="w-full">
          {pending && <Spinner />}{pending ? "Assigning…" : "Assign staff"}
        </Button>
        <span role="status" className="sr-only">{pending ? "Assigning staff to location…" : ""}</span>
      </CardFooter>
    </Card>
  );
}
