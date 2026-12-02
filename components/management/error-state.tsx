"use client";

import { Button } from "@/components/ui/button";
import { PageState } from "@/components/page-state";

export function ManagementError({ title, description, reset }: {
  title: string; description: string; reset: () => void;
}) {
  return <main className="mx-auto max-w-2xl p-6 sm:p-10">
    <h1 className="sr-only">Management page error</h1>
    <PageState kind="error" title={title} description={description}
      action={<Button variant="outline" onClick={reset}>Try again</Button>} />
  </main>;
}
