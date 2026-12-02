import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export function ManagementWorkspace({ title, description, actions, children }: {
  title: string; description: string; actions?: ReactNode; children: ReactNode;
}) {
  return <section className="mx-auto w-full max-w-7xl space-y-6 p-6 sm:p-10">
    <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
      <ShieldCheck size={14} aria-hidden="true" />Management
    </p>
    <PageHeader title={title} description={description} actions={actions} />
    {children}
  </section>;
}

export function ManagementColumns({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">{children}</div>;
}
