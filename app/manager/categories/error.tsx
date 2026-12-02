"use client";

import { ManagementError } from "@/components/management/error-state";

export default function CategoriesError({ reset }: { reset: () => void }) {
  return <ManagementError reset={reset} title="Unable to load categories" description="Please try again. Your existing records have not been removed." />;
}
