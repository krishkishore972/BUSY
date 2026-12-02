"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { initialItemImportState } from "@/lib/items/import-state";
import { importItemsAction } from "./actions";

export function ItemImportForm({ categories }: { categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(importItemsAction, initialItemImportState);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error || state.message) feedback.current?.focus();
  }, [state]);
  return (
    <div className="space-y-6">
      <Form action={action} noValidate aria-busy={pending} aria-label="Import items from CSV">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="items-csv">CSV file</FieldLabel>
            <Input id="items-csv" name="file" type="file" accept=".csv,text/csv" required disabled={pending} />
            <p className="text-sm text-muted-foreground">
              Required columns: sku, name, description, unit_of_measure, reorder_level, category.
              Categories are matched case-insensitively by name. Up to 1,000 data rows.
            </p>
          </Field>
          <p className="text-sm text-muted-foreground">
            Existing categories: {categories.length ? categories.map((category) => category.name).join(", ") : "none yet"}.
          </p>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}{pending ? "Importing…" : "Import items"}
          </Button>
          {(state.error || state.message) && (
            <div ref={feedback} tabIndex={-1} role={state.error ? "alert" : "status"}
              className="rounded-lg border p-3 text-sm">
              {state.error ?? state.message}
            </div>
          )}
        </FieldGroup>
      </Form>
      {state.summary && (
        <section aria-label="Item import results" className="space-y-3">
          <h2 className="text-xl font-semibold">Results</h2>
          <p>
            {state.summary.total} rows: {state.summary.created} created, {state.summary.failed} failed.
            {state.fileName ? ` File: ${state.fileName}.` : ""}
          </p>
          {state.results.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Per-row item import results</caption>
                <thead><tr className="border-b">
                  <th scope="col" className="p-2">Row</th><th scope="col" className="p-2">SKU</th>
                  <th scope="col" className="p-2">Status</th><th scope="col" className="p-2">Message</th>
                </tr></thead>
                <tbody>{state.results.map((result) => (
                  <tr key={result.row} className="border-b align-top">
                    <td className="p-2 font-mono">{result.row}</td>
                    <td className="max-w-48 break-words p-2">{result.sku || "—"}</td>
                    <td className="p-2">{result.status === "created" ? "Created" : "Failed"}</td>
                    <td className="p-2">
                      {result.message}
                      {result.itemId && <> <a className="underline" href={`/manager/items/${result.itemId}`}>View item</a></>}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
