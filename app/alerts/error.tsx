"use client";
import { Button } from "@/components/ui/button";
export default function AlertsError({ reset }: { reset: () => void }) {
  return <main className="space-y-4 p-8">
    <h1 className="text-2xl font-semibold">Unable to load alerts</h1>
    <p>Please try again. Existing alert dismissals have not been cleared.</p>
    <Button onClick={reset}>Try again</Button>
  </main>;
}
