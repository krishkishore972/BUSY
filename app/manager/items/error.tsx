"use client";
import { ManagementError } from "@/components/management/error-state";

export default function ItemsError({ reset }: { reset: () => void }) {
  return <ManagementError reset={reset} title="Unable to load items" description="Please try again. Existing items have not been removed." />;
}
