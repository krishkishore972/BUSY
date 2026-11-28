"use client";

import * as React from "react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  initialLoginState,
  type LoginFormState,
} from "./login-submission";
import { loginAction } from "./login-action";

export function LoginForm() {
  const [formState, formAction, pending] = React.useActionState<
    LoginFormState,
    FormData
  >(loginAction, initialLoginState);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (formState.success) {
      // Discard stale anonymous route state after the session cookie is set.
      window.location.replace("/");
      return;
    }
    const field = formState.errors?.email?.length
      ? "email"
      : formState.errors?.password?.length
        ? "password"
        : null;
    if (field) {
      const input = formRef.current?.elements.namedItem(field);
      if (input instanceof HTMLInputElement) input.focus();
    }
  }, [formState]);

  const busy = pending || formState.success;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <p className="mb-2 text-sm font-medium">Inventory &amp; Stock Control</p>
        <CardTitle>
          <h1 className="text-3xl font-semibold">Welcome back</h1>
        </CardTitle>
        <CardDescription>Sign in with your assigned account to continue.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form action={formAction} id="login-form" ref={formRef} noValidate aria-busy={busy}>
          <FieldGroup>
            <Field data-invalid={!!formState.errors?.email?.length} data-disabled={busy}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={formState.values.email}
                autoComplete="username"
                placeholder="you@example.com"
                disabled={busy}
                required
                aria-invalid={!!formState.errors?.email?.length}
                aria-describedby={formState.errors?.email ? "email-error" : undefined}
              />
              {formState.errors?.email && (
                <FieldError id="email-error">{formState.errors.email[0]}</FieldError>
              )}
            </Field>
            <Field data-invalid={!!formState.errors?.password?.length} data-disabled={busy}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                disabled={busy}
                required
                aria-invalid={!!formState.errors?.password?.length}
                aria-describedby={formState.errors?.password ? "password-error" : undefined}
              />
              {formState.errors?.password && (
                <FieldError id="password-error">{formState.errors.password[0]}</FieldError>
              )}
            </Field>
            {formState.error && <FieldError>{formState.error}</FieldError>}
            <FieldDescription>
              Need an account? Contact your inventory manager.
            </FieldDescription>
          </FieldGroup>
        </Form>
      </CardContent>
      <CardFooter>
        <Field orientation="horizontal">
          <Button type="submit" disabled={busy} form="login-form" className="w-full">
            {busy && <Spinner />}
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <span role="status" className="sr-only">
            {busy ? "Checking your credentials…" : ""}
          </span>
        </Field>
      </CardFooter>
    </Card>
  );
}
