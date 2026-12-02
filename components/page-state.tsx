import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";

export function PageState({ title, description, kind = "empty", action }: {
  title: string; description?: string;
  kind?: "empty" | "loading" | "error"; action?: ReactNode;
}) {
  return <section role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}
    className="rounded-xl border bg-card p-6 sm:p-8">
    <div className="flex items-center gap-3">
      {kind === "loading" && <Spinner />}
      <h2 className={`font-medium ${kind === "error" ? "text-destructive" : ""}`}>{title}</h2>
    </div>
    {description && <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </section>;
}
