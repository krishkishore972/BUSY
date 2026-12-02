"use client";

import { useActionState, useEffect, useRef } from "react";
import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { initialCreateLocationState } from "@/lib/locations/form-state";
import { createLocationAction } from "./create-location-action";

export function CreateLocationForm() {
  const [state, formAction, pending] = useActionState(createLocationAction, initialCreateLocationState);
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.createdLocation || state.error) {
      feedbackRef.current?.focus();
      return;
    }
    const firstInvalid = (["name", "description"] as const).find((key) => state.errors?.[key]?.length);
    if (firstInvalid) {
      const field = formRef.current?.elements.namedItem(firstInvalid);
      if (field instanceof HTMLElement) field.focus();
    }
  }, [state]);

  return (
    <Card className="min-w-0 [--card-spacing:--spacing(5)]">
      <CardHeader className="border-b">
        <CardTitle><h2>Create location</h2></CardTitle>
        <CardDescription>Add a warehouse, shop, or another place holding stock.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form id="create-location-form" ref={formRef} action={formAction} noValidate aria-busy={pending}>
          <FieldGroup className="gap-5">
            <Field data-invalid={!!state.errors?.name?.length} data-disabled={pending}>
              <FieldLabel htmlFor="location-name">Name</FieldLabel>
              <Input id="location-name" name="name" defaultValue={state.values.name}
                autoComplete="off" maxLength={100} required disabled={pending}
                placeholder="Main Warehouse"
                aria-invalid={!!state.errors?.name?.length}
                aria-describedby={state.errors?.name ? "location-name-error" : undefined} />
              {state.errors?.name && <FieldError id="location-name-error">{state.errors.name[0]}</FieldError>}
            </Field>
            <Field data-invalid={!!state.errors?.description?.length} data-disabled={pending}>
              <FieldLabel htmlFor="location-description">Description (optional)</FieldLabel>
              <Textarea id="location-description" name="description" defaultValue={state.values.description}
                rows={4} maxLength={2000} disabled={pending}
                aria-invalid={!!state.errors?.description?.length}
                aria-describedby={state.errors?.description ? "location-description-error" : undefined} />
              {state.errors?.description && (
                <FieldError id="location-description-error">{state.errors.description[0]}</FieldError>
              )}
            </Field>
            <FieldDescription>Staff assignments will be managed separately.</FieldDescription>
            {(state.createdLocation || state.error) && (
              <div ref={feedbackRef} tabIndex={-1} role={state.error ? "alert" : "status"}
                className="rounded-lg border p-3 text-sm">
                {state.error ? <span className="text-destructive">{state.error}</span> : (
                  <>
                    <p>Created location: {state.createdLocation?.name}.</p>
                    <Link href="/manager/locations?page=1" className="underline underline-offset-4">
                      View newest locations
                    </Link>
                  </>
                )}
              </div>
            )}
          </FieldGroup>
        </Form>
      </CardContent>
      <CardFooter>
        <Button type="submit" form="create-location-form" disabled={pending} className="w-full">
          {pending && <Spinner />}
          {pending ? "Creating location…" : "Create location"}
        </Button>
        <span role="status" className="sr-only">{pending ? "Creating location…" : ""}</span>
      </CardFooter>
    </Card>
  );
}
