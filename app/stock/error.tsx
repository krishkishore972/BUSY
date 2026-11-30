"use client";
import { Button } from "@/components/ui/button";
export default function StockErrorPage({ reset }: { reset: () => void }) {
  return <main className="space-y-4 p-8">
    <h1 className="text-2xl font-semibold">Unable to load stock</h1>
    <p>Please try again. Recorded movements have not been removed.</p>
    <Button type="button" onClick={reset}>Try again</Button>
  </main>;
}
