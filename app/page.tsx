import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getDashboard } from "./lib/dashboard";
import { PageHeader } from "@/components/page-header";
import { PageState } from "@/components/page-state";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { ArrowUpRight, Plus, Upload } from "lucide-react";

async function SignedInHome() {
  const { user, report } = await getDashboard();
  return (
    <section className="mx-auto w-full max-w-7xl p-6 sm:p-10">
      <PageHeader title="Overview" description={`Welcome, ${user.name}. Here’s your inventory at a glance.`}
        actions={<>
          <Button variant="outline" nativeButton={false} render={<Link href="/stock/import" />}>
            <Upload aria-hidden="true" />Import receipts
          </Button>
          <Button nativeButton={false} render={<Link href="/stock" />}>
            View stock<ArrowUpRight aria-hidden="true" />
          </Button>
        </>} />
      <DashboardOverview report={report} />
      {user.role === "MANAGER" && <section aria-label="Manager shortcuts" className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-4">
        <span className="mr-auto text-sm text-muted-foreground">Keep your catalogue and team up to date.</span>
        <Button variant="outline" nativeButton={false} render={<Link href="/manager/items" />}><Plus aria-hidden="true" />Manage items</Button>
        <Button variant="outline" nativeButton={false} render={<Link href="/staff/new" />}><Plus aria-hidden="true" />Create staff</Button>
      </section>}
    </section>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading your dashboard…" /></div>}>
        <SignedInHome />
      </Suspense>
    </main>
  );
}
