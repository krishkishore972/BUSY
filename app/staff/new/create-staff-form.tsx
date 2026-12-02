"use client";

import { useActionState, useEffect, useRef } from "react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { createStaffAction } from "./create-staff-action";
import { initialCreateStaffState } from "./create-staff-state";

export function CreateStaffForm() {
  const [state, formAction, pending] = useActionState(createStaffAction, initialCreateStaffState);
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.createdStaff || state.error) {
      feedbackRef.current?.focus();
      return;
    }
    const firstInvalid = (["name", "email", "password"] as const)
      .find((field) => state.errors?.[field]?.length);
    if (firstInvalid) {
      const input = formRef.current?.elements.namedItem(firstInvalid);
      if (input instanceof HTMLInputElement) input.focus();
    }
  }, [state]);

  return (
    <Card className="min-w-0 [--card-spacing:--spacing(5)]">
      <CardHeader className="border-b">
        <CardTitle><h2>Create staff account</h2></CardTitle>
        <CardDescription>
          Create a warehouse staff login. You will remain signed in as the manager.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form id="create-staff-form" ref={formRef} action={formAction} noValidate aria-busy={pending}>
          <FieldGroup className="gap-5">
            <Field data-invalid={!!state.errors?.name?.length} data-disabled={pending}>
              <FieldLabel htmlFor="staff-name">Full name</FieldLabel>
              <Input id="staff-name" name="name" defaultValue={state.values.name}
                autoComplete="off" maxLength={100} required disabled={pending}
                aria-invalid={!!state.errors?.name?.length}
                aria-describedby={state.errors?.name ? "staff-name-error" : undefined} />
              {state.errors?.name && <FieldError id="staff-name-error">{state.errors.name[0]}</FieldError>}
            </Field>
            <Field data-invalid={!!state.errors?.email?.length} data-disabled={pending}>
              <FieldLabel htmlFor="staff-email">Email</FieldLabel>
              <Input id="staff-email" name="email" type="email" defaultValue={state.values.email}
                autoComplete="off" required disabled={pending}
                aria-invalid={!!state.errors?.email?.length}
                aria-describedby={state.errors?.email ? "staff-email-error" : undefined} />
              {state.errors?.email && <FieldError id="staff-email-error">{state.errors.email[0]}</FieldError>}
            </Field>
            <Field data-invalid={!!state.errors?.password?.length} data-disabled={pending}>
              <FieldLabel htmlFor="staff-password">Initial password</FieldLabel>
              <Input id="staff-password" name="password" type="password" autoComplete="new-password"
                minLength={8} maxLength={128} required disabled={pending}
                aria-invalid={!!state.errors?.password?.length}
                aria-describedby={state.errors?.password ? "staff-password-help staff-password-error" : "staff-password-help"} />
              <FieldDescription id="staff-password-help">
                Use 8–128 characters. Share it privately with the staff member.
                Passwords are cleared after submission.
              </FieldDescription>
              {state.errors?.password && <FieldError id="staff-password-error">{state.errors.password[0]}</FieldError>}
            </Field>
            <FieldDescription>
              Role: Warehouse staff. No locations are assigned by this form.
            </FieldDescription>
            {(state.createdStaff || state.error) && (
              <div ref={feedbackRef} tabIndex={-1}
                role={state.error ? "alert" : "status"}
                className="rounded-lg border p-3 text-sm">
                {state.error ? <span className="text-destructive">{state.error}</span> : (
                  <>
                    <p className="font-medium">Staff account created</p>
                    <p>{state.createdStaff?.name} ({state.createdStaff?.email}) can now sign in.</p>
                  </>
                )}
              </div>
            )}
          </FieldGroup>
        </Form>
      </CardContent>
      <CardFooter>
        <Button type="submit" form="create-staff-form" disabled={pending} className="w-full">
          {pending && <Spinner />}
          {pending ? "Creating account…" : "Create staff account"}
        </Button>
        <span role="status" className="sr-only">{pending ? "Creating staff account…" : ""}</span>
      </CardFooter>
    </Card>
  );
}
