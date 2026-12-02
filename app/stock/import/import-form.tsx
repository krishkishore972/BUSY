"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { CsvUploadField } from "@/components/csv/upload-field";
import { ImportResults } from "@/components/csv/import-results";
import { initialReceiptImportState } from "@/lib/stock/import-state";
import { importReceiptsAction } from "./actions";

export function ReceiptImportForm({ importId: initialImportId }: { importId: string }) {
  const [state, action, pending] = useActionState(importReceiptsAction, initialReceiptImportState);
  // Freeze the session across root-layout revalidation so retries retain keys.
  const [importId] = useState(initialImportId);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error || state.message) feedback.current?.focus();
  }, [state]);
  return <div className="min-w-0 space-y-6">
    <Form action={action} noValidate aria-busy={pending} aria-label="Import stock receipts from CSV">
      <input type="hidden" name="importId" value={importId} />
      <FieldGroup className="gap-5">
        <CsvUploadField id="receipts-csv" pending={pending}
          description="Required: sku, location, quantity. Optional: location_id, request_id." />
        <div className="space-y-2 rounded-lg border bg-muted/20 p-4 text-xs leading-relaxed text-muted-foreground">
          <p>Each successful row creates a permanent receipt movement. Failed rows do not undo successful rows.</p>
          <p>Use location_id when location names are duplicated. Retrying the unchanged file on this page does not duplicate recorded rows.
            Reloading starts a new session; supply request_id values to preserve deduplication across reloads.</p>
        </div>
        <Button type="submit" disabled={pending}>{pending && <Spinner />}{pending ? "Importing…" : "Import receipts"}</Button>
        {(state.error || state.message) && <div ref={feedback} tabIndex={-1} role={state.error ? "alert" : "status"}
          className={`rounded-lg border p-3 text-sm ${state.error ? "text-destructive" : ""}`}>{state.error ?? state.message}</div>}
      </FieldGroup>
    </Form>
    <ImportResults kind="receipts" report={state} />
  </div>;
}
