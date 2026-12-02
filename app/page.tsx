import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getDashboard } from "./lib/dashboard";
import { LogoutForm } from "./logout-form";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

async function SignedInHome() {
  const { user, report } = await getDashboard();
  return (
    <section className="mx-auto w-full max-w-7xl p-6 sm:p-10">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Inventory &amp; Stock Control</h1>
        <LogoutForm />
      </header>
      <h2 className="mb-2 text-xl font-medium">Welcome, {user.name}</h2>
      <p>{user.email}</p>
      <p className="mt-2 text-sm">Role: {user.role === "MANAGER" ? "Inventory manager" : "Warehouse staff"}</p>
      <div className="mt-6">
        <Button nativeButton={false} render={<Link href="/stock" />}>Stock and movements</Button>
      </div>
      {user.role === "MANAGER" && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Button nativeButton={false} render={<Link href="/staff/new" />}>
            Create staff
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/manager/locations" />}>
            Locations
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/manager/assignments" />}>
            Staff assignments
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/manager/categories" />}>
            Categories
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/manager/items" />}>
            Items
          </Button>
        </div>
      )}
      <p className="mt-8 text-sm">
        Record stock movements above. Managers also maintain items, locations, and staff access.
      </p>
      <DashboardOverview report={report} />
    </section>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense fallback={<p role="status" className="p-6">Loading your dashboard…</p>}>
        <SignedInHome />
      </Suspense>
    </main>
  );
}
