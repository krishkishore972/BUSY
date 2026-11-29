import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/app/lib/session";
import { staffCreationAccessError } from "@/lib/accounts/permissions";
import { CreateStaffForm } from "./create-staff-form";

async function ManagerContent() {
  const user = await requireActiveUser();
  if (staffCreationAccessError(user)) redirect("/");
  return (
    <section className="w-full max-w-md">
      <Link href="/" className="mb-5 inline-block text-sm underline underline-offset-4">
        Back to home
      </Link>
      <CreateStaffForm />
    </section>
  );
}

export default function NewStaffPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Suspense fallback={<p role="status">Checking manager access…</p>}>
        <ManagerContent />
      </Suspense>
    </main>
  );
}
