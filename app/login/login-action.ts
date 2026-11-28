"use server";

import { headers } from "next/headers";
import { isAPIError } from "better-auth/api";
import { auth } from "../lib/auth";
import { submitLogin, type LoginFormState } from "./login-submission";

export async function loginAction(
  previousState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  return submitLogin(previousState, formData, async (input) => {
    try {
      await auth.api.signInEmail({
        body: input,
        headers: await headers(),
      });
      return { error: null };
    } catch (error) {
      // Never return raw API errors, user records, or session tokens as form state.
      if (isAPIError(error)) return { error: true };
      throw error;
    }
  });
}
