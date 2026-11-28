"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "./lib/auth-client";
import { Button } from "@/components/ui/button";

export function LogoutForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function logout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Unable to sign out. Please try again.");
        setPending(false);
        return;
      }
      window.location.replace("/login");
    } catch {
      setError("Unable to connect. Please try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={logout}>
      <Button
        type="submit"
        variant="outline"
        disabled={pending}
      >
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  );
}
