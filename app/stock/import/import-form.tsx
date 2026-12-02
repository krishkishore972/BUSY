"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { initialReceiptImportState } from "@/lib/stock/import-state";
import { importReceiptsAction } from "./actions";

export function ReceiptImportForm({ importId: initialImportId }: { importId: string }) {
  const [state, action, pending] = useActionState(importReceiptsAction, initialReceiptImportState);
  // Keep the page's import session stable across action re-renders so retrying
  // the same file replays instead of recording duplicate receipts.
  const [importId] = useState(initialImportId);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error || state.message) feedback.current?.focus();
  }, [state]);
  return (
    <div className="space-y-6">
      <Form action={action} noValidate aria-busy={pending} aria-label="Import stock receipts from CSV">
        <input type="hidden" name="importId" value={importId} />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="receipts-csv">CSV file</FieldLabel>
            <Input id="receipts-csv" name="file" type="file" accept=".csv,text/csv" required disabled={pending} />
            <p className="text-sm text-muted-foreground">
              Required columns: sku, location, quantity. Optional: location_id, request_id.
              Up to 1,000 data rows.
            </p>
          </Field>
          <p className="text-sm text-muted-foreground">
            Use location_id when two locations share a name. Each row becomes a normal receipt
            movement and cannot be edited or deleted. Retrying the same form does not duplicate
            rows already recorded.
          </p>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}{pending ? "Importing…" : "Import receipts"}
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
        <section aria-label="Receipt import results" className="space-y-3">
          <h2 className="text-xl font-semibold">Results</h2>
          <p>
            {state.summary.total} rows: {state.summary.recorded} recorded,{" "}
            {state.summary.replayed} already recorded, {state.summary.failed} failed.
            {state.fileName ? ` File: ${state.fileName}.` : ""}
          </p>
          {state.results.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Per-row receipt import results</caption>
                <thead><tr className="border-b">
                  <th scope="col" className="p-2">Row</th><th scope="col" className="p-2">SKU</th>
                  <th scope="col" className="p-2">Location</th><th scope="col" className="p-2">Quantity</th>
                  <th scope="col" className="p-2">Status</th><th scope="col" className="p-2">Message</th>
                </tr></thead>
                <tbody>{state.results.map((result) => (
                  <tr key={result.row} className="border-b align-top">
                    <td className="p-2 font-mono">{result.row}</td>
                    <td className="max-w-40 break-words p-2">{result.sku || "—"}</td>
                    <td className="max-w-40 break-words p-2">{result.location || "—"}</td>
                    <td className="p-2 font-mono">{result.quantity || "—"}</td>
                    <td className="p-2">
                      {result.status === "recorded" ? "Recorded"
                        : result.status === "replayed" ? "Already recorded" : "Failed"}
                    </td>
                    <td className="p-2">
                      {result.message}
                      {result.itemId && <> <a className="underline" href={`/stock/${result.itemId}`}>View item</a></>}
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
