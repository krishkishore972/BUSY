import {
  createStaffSchema,
  type CreateStaffInput,
} from "../validations/accounts.ts";
import { AccountExistsError } from "./provision-account.ts";

// An actor is the person making the request.
type Actor = { role: string; isActive: boolean } | null;

type Staff = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
};

export function createStaffHandler(dependencies: {
  getActor: (headers: Headers) => Promise<Actor>;
  createStaff: (input: CreateStaffInput) => Promise<Staff>;
  trustedOrigin?: string;
}) {
  return async function POST(request: Request) {

    const respond = (body: unknown, status: number) =>
      Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

    const origin = dependencies.trustedOrigin ?? new URL(request.url).origin;
    if (request.headers.get("origin") !== origin) {
      return respond({ error: "Request origin is not allowed." }, 403);
    }
    if (
      request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json"
    ) {
      return respond({ error: "Expected application/json." }, 415);
    }

    try {
      const actor = await dependencies.getActor(request.headers);
      if (!actor?.isActive)
        return respond({ error: "Authentication required." }, 401);
      
      if (actor.role !== "MANAGER")
        return respond({ error: "Manager access required." }, 403);

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return respond({ error: "Invalid JSON." }, 400);
      }
      const parsed = createStaffSchema.safeParse(body);
      if (!parsed.success) {
        return respond(
          {
            error: "Invalid account details.",
            errors: parsed.error.flatten().fieldErrors,
          },
          400,
        );
      }

      const user = await dependencies.createStaff(parsed.data);
      // Explicit allowlist: never spread the credential/auth response.
      return respond(
        {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
          },
        },
        201,
      );
    } catch (error) {
      if (error instanceof AccountExistsError) {
        return respond({ error: "An account already uses that email." }, 409);
      }
      return respond(
        { error: "Unable to create the account. Please try again." },
        500,
      );
    }
  };
}
