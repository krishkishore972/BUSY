"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { CsvUploadField } from "@/components/csv/upload-field";
import { ImportResults } from "@/components/csv/import-results";
import { initialItemImportState } from "@/lib/items/import-state";
import { importItemsAction } from "./actions";

export function ItemImportForm({ categories }: { categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(importItemsAction, initialItemImportState);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error || state.message) feedback.current?.focus();
  }, [state]);
  return <div className="min-w-0 space-y-6">
    <Form action={action} noValidate aria-busy={pending} aria-label="Import items from CSV">
      <FieldGroup className="gap-5">
        <CsvUploadField id="items-csv" pending={pending}
          description="Required: sku, name, description, unit_of_measure, reorder_level, category. Categories match by name, ignoring case." />
        <div className="rounded-lg border bg-muted/20 p-4">
          <p className="mb-2 text-xs font-medium">Available categories</p>
          {categories.length ? <ul aria-label="Available import categories" className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {categories.map((category) => <li key={category.id} className="max-w-full break-words rounded-md border bg-card px-2 py-1 text-xs text-muted-foreground">{category.name}</li>)}
          </ul> : <p className="text-xs text-muted-foreground">No categories yet. Create a category before importing items.</p>}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">Each valid row creates a new item and its creation history. Existing SKUs fail rather than being edited.</p>
        <Button type="submit" disabled={pending || !categories.length}>{pending && <Spinner />}{pending ? "Importing…" : "Import items"}</Button>
        {(state.error || state.message) && <div ref={feedback} tabIndex={-1} role={state.error ? "alert" : "status"}
          className={`rounded-lg border p-3 text-sm ${state.error ? "text-destructive" : ""}`}>{state.error ?? state.message}</div>}
      </FieldGroup>
    </Form>
    <ImportResults kind="items" report={state} />
  </div>;
}
