"use client";
import { Button } from "@/components/ui/button";

export default function ItemsError({ reset }: { reset: () => void }) {
  return <main className="space-y-4 p-8">
    <h1 className="text-2xl font-semibold">Unable to load items</h1>
    <p>Please try again. Existing items have not been removed.</p>
    <Button onClick={reset}>Try again</Button>
  </main>;
}
