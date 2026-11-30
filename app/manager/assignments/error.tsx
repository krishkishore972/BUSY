"use client";

import { Button } from "@/components/ui/button";

export default function AssignmentErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="mb-3 text-2xl font-semibold">Unable to load assignments</h1>
      <p className="mb-5">Please try again. Your existing records have not been removed.</p>
      <Button type="button" variant="outline" onClick={reset}>Try again</Button>
    </main>
  );
}
