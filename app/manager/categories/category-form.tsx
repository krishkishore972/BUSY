"use client";

import { useActionState, useEffect, useRef } from "react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { initialCategoryState } from "@/lib/categories/form-state";
import { createCategoryAction, editCategoryAction } from "./actions";

export function CategoryForm({ category }: { category?: { id: string; name: string } }) {
  const [state, formAction, pending] = useActionState(
    category ? editCategoryAction : createCategoryAction,
    { ...initialCategoryState, values: { name: category?.name ?? "" } },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const id = category?.id ?? "new";
  const generalError = state.error ?? state.errors?.categoryId?.[0];

  useEffect(() => {
    if (state.message || state.error || state.errors?.categoryId) {
      feedbackRef.current?.focus();
    } else if (state.errors?.name) {
      const input = formRef.current?.elements.namedItem("name");
      if (input instanceof HTMLElement) input.focus();
    }
  }, [state]);

  return (
    <Form ref={formRef} action={formAction} noValidate aria-busy={pending} aria-label={category ? `Edit ${category.name}` : "Create category"}>
      {category && <input type="hidden" name="categoryId" value={category.id} />}
      <FieldGroup className="gap-5">
        <Field data-invalid={!!state.errors?.name?.length} data-disabled={pending}>
          <FieldLabel htmlFor={`category-name-${id}`}>Category name</FieldLabel>
          <Input id={`category-name-${id}`} name="name" defaultValue={state.values.name}
            required maxLength={100} autoComplete="off" disabled={pending}
            placeholder="Electronics"
            aria-invalid={!!state.errors?.name?.length}
            aria-describedby={state.errors?.name ? `category-error-${id}` : undefined} />
          {state.errors?.name && <FieldError id={`category-error-${id}`}>{state.errors.name[0]}</FieldError>}
        </Field>
        <Button type="submit" disabled={pending} className={category ? "w-fit" : "w-full"}>
          {pending && <Spinner />}
          {pending ? "Saving…" : category ? "Save changes" : "Create category"}
        </Button>
        {(generalError || state.message) && (
          <div ref={feedbackRef} tabIndex={-1} role={generalError ? "alert" : "status"}
            className="rounded-lg border p-3 text-sm">
            {generalError ? <span className="text-destructive">{generalError}</span> : state.message}
          </div>
        )}
      </FieldGroup>
    </Form>
  );
}
