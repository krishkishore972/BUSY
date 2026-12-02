"use client";
import { PageState } from "@/components/page-state";
import { Button } from "@/components/ui/button";
export default function AlertsError({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-2xl p-6 sm:p-10">
    <h1 className="sr-only">Alerts error</h1>
    <PageState kind="error" title="Unable to load alerts" description="Please try again. Existing alert dismissals have not been cleared."
      action={<Button variant="outline" onClick={reset}>Try again</Button>} />
  </main>;
}
