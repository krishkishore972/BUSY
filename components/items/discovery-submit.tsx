"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function DiscoverySubmit() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>
    {pending && <Spinner />}{pending ? "Searching…" : "Apply filters"}
  </Button>;
}
