"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { initialItemState } from "@/lib/items/form-state";
import type { ItemInput } from "@/lib/validations/items";
import { createItemAction, editItemAction } from "./actions";

export function ItemForm({ categories, item }: {
  categories: { id: string; name: string }[];
  item?: ItemInput & { id: string };
}) {
  const [state, action, pending] = useActionState(item ? editItemAction : createItemAction,
    { ...initialItemState, values: item ?? initialItemState.values });
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const generalError = state.error ?? state.errors?.itemId?.[0];
  useEffect(() => {
    if (state.error || state.message || state.errors?.itemId) feedbackRef.current?.focus();
    else if (state.errors) {
      const first = Object.keys(state.errors)[0];
      const input = formRef.current?.elements.namedItem(first);
      if (input instanceof HTMLElement) input.focus();
    }
  }, [state]);
  const fields = [
    ["sku", "SKU", 100], ["name", "Name", 200], ["description", "Description", 2000],
    ["unitOfMeasure", "Unit of measure", 100], ["reorderLevel", "Reorder level", 19],
    ["categoryId", "Category", undefined],
  ] as const;
  return (
    <Form action={action} ref={formRef} noValidate aria-busy={pending} aria-label={item ? "Edit item" : "Create item"}>
      {item && <input type="hidden" name="itemId" value={item.id} />}
      <FieldGroup className="gap-5">
        {fields.map(([field, label, maxLength]) => {
          const id = `item-${item?.id ?? "new"}-${field}`;
          const props = {
            id, name: field, defaultValue: state.values[field], disabled: pending,
            "aria-invalid": !!state.errors?.[field],
            "aria-describedby": state.errors?.[field] ? `${id}-error` : undefined,
          };
          return (
            <Field key={field} data-invalid={!!state.errors?.[field]}>
              <FieldLabel htmlFor={id}>{label}</FieldLabel>
              {field === "categoryId" ? (
                <NativeSelect {...props} required>
                  <NativeSelectOption value="">Choose category</NativeSelectOption>
                  {categories.map((category) => (
                    <NativeSelectOption key={category.id} value={category.id}>{category.name}</NativeSelectOption>
                  ))}
                </NativeSelect>
              ) : field === "description" ? (
                <Textarea {...props} maxLength={maxLength} />
              ) : (
                <Input {...props} required maxLength={maxLength}
                  inputMode={field === "reorderLevel" ? "decimal" : undefined} />
              )}
              {state.errors?.[field] && <FieldError id={`${id}-error`}>{state.errors[field]?.[0]}</FieldError>}
            </Field>
          );
        })}
        <p className="rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">Reorder level: non-negative, up to 3 decimal places. Units are labels, not conversions. On-hand stock is calculated from movements, not entered here.</p>
        <Button type="submit" className="w-full" disabled={pending || !categories.length}>
          {pending && <Spinner />}{pending ? "Saving…" : item ? "Save changes" : "Create item"}
        </Button>
        {(generalError || state.message) && (
          <div ref={feedbackRef} tabIndex={-1} role={generalError ? "alert" : "status"}
            className="rounded-lg border p-3 text-sm">
            {generalError ?? state.message}
          </div>
        )}
      </FieldGroup>
    </Form>
  );
}
