"use client";

import { Button } from "@/components/ui/button";
import { PageState } from "@/components/page-state";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl p-6 sm:p-10">
      <h1 className="sr-only">Page error</h1>
      <PageState kind="error" title="Unable to load this page"
        description="Please try again. If the problem continues, contact your manager."
        action={<Button type="button" variant="outline" onClick={reset}>Try again</Button>} />
    </main>
  );
}
