import { createAuthOptions } from "../../app/lib/auth-options.ts";

// Internal instances only: never mount these options on a public auth handler.
export function createProvisioningOptions(role: "MANAGER" | "STAFF") {
  const options = createAuthOptions(async () => true);
  return {
    ...options,
    // Report sanitized failures at the caller; don't log raw credential/DB errors.
    logger: { disabled: true },
    emailAndPassword: {
      ...options.emailAndPassword,
      disableSignUp: false,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    user: {
      additionalFields: {
        ...options.user.additionalFields,
        role: { ...options.user.additionalFields.role, defaultValue: role },
      },
    },
  };
}
