import { createAuthClient } from "better-auth/react";

// Same-origin requests work locally and on deployment without exposing server env.
export const authClient = createAuthClient();
