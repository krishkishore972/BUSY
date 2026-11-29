import { loginSchema, type LoginInput } from "../../lib/validations/auth.ts";

export type LoginFormState = {
  values: { email: string };
  errors: { email?: string[]; password?: string[] } | null;
  error: string | null;
  success: boolean;
};

export const initialLoginState: LoginFormState = {
  values: { email: "" },
  errors: null,
  error: null,
  success: false,
};

// Shared action-state logic, independent of the server framework and database.
// Inject authentication so validation/state handling can be tested in isolation.
export async function submitLogin(
  _previousState: LoginFormState,
  formData: FormData,
  signIn: (input: LoginInput) => Promise<{ error: unknown }>,
): Promise<LoginFormState> {
  const email = formData.get("email");
  const values = { email: typeof email === "string" ? email : "" };
  const parsed = loginSchema.safeParse({
    email,
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const errors: NonNullable<LoginFormState["errors"]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "email" || field === "password") {
        (errors[field] ??= []).push(issue.message);
      }
    }
    return { values, errors, error: null, success: false };
  }

  try {
    const result = await signIn(parsed.data);
    if (result.error) {
      return {
        values,
        errors: null,
        error:
          "Unable to sign in. Check your email and password and try again.",
        success: false,
      };
    }
    return {
      values: { email: parsed.data.email },
      errors: null,
      error: null,
      success: true,
    };
  } catch {
    return {
      values,
      errors: null,
      error: "Unable to connect. Please try again.",
      success: false,
    };
  }
}
