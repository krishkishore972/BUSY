import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActiveUser } from "../lib/session";
import { LoginForm } from "./login-form";
import { LoginLayout } from "@/components/auth/login-layout";
import { PageState } from "@/components/page-state";

async function LoginContent() {
  if (await getActiveUser()) redirect("/");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main><LoginLayout>
      <Suspense fallback={<PageState kind="loading" title="Checking your session…" />}>
        <LoginContent />
      </Suspense>
    </LoginLayout></main>
  );
}
