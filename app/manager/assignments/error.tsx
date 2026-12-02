"use client";

import { ManagementError } from "@/components/management/error-state";

export default function AssignmentErrorPage({ reset }: { reset: () => void }) {
  return <ManagementError reset={reset} title="Unable to load assignments" description="Please try again. Your existing records have not been removed." />;
}
