import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActiveUser } from "../lib/session";
import { LoginForm } from "./login-form";

async function LoginContent() {
  if (await getActiveUser()) redirect("/");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Suspense fallback={<p role="status">Checking your session…</p>}>
        <LoginContent />
      </Suspense>
    </main>
  );
}
