import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { loginSchema } from "../../lib/validations/auth.ts";

// Injectable lookup lets tests exercise the real auth endpoints without a live DB.
export function createAuthOptions(
  isActiveUser: (userId: string) => Promise<boolean>,
) {
  return {
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const result = loginSchema.safeParse(ctx.body);
        if (!result.success) {
          throw new APIError("BAD_REQUEST", {
            message: "Enter a valid email address and password.",
          });
        }
        // Preserve Better Auth options such as rememberMe and callbackURL.
        return { context: { body: { ...ctx.body, ...result.data } } };
      }),
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
    },
    user: {
      additionalFields: {
        role: { type: ["MANAGER", "STAFF"], defaultValue: "STAFF", input: false },
        isActive: { type: "boolean", defaultValue: true, input: false },
      },
    },
    advanced: {
      database: { generateId: "uuid" },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            if (!(await isActiveUser(session.userId))) {
              throw new APIError("UNAUTHORIZED", {
                message: "Invalid email or password",
              });
            }
          },
        },
      },
    },
  } satisfies BetterAuthOptions;
}
