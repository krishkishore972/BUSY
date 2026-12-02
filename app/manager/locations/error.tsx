"use client";

import { ManagementError } from "@/components/management/error-state";

export default function LocationsError({ reset }: { reset: () => void }) {
  return <ManagementError reset={reset} title="Unable to load locations" description="Please try again. Your existing locations have not been removed." />;
}
