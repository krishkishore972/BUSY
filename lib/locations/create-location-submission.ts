import { managerAccessError, type IdentifiedActor } from "../authorization.ts";
import { createLocationSchema, type CreateLocationInput } from "../validations/locations.ts";
import type { CreateLocationState } from "./form-state.ts";

export async function submitCreateLocation(
  formData: FormData,
  dependencies: {
    getActor: () => Promise<IdentifiedActor>;
    createLocation: (input: CreateLocationInput & { createdById: string }) =>
      Promise<{ id: string; name: string }>;
  },
): Promise<CreateLocationState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const values = { name: text("name"), description: text("description") };
  const state: CreateLocationState = { values, errors: null, error: null, createdLocation: null };
  try {
    const actor = await dependencies.getActor();
    const denied = managerAccessError(actor);
    if (denied || !actor) return { ...state, error: denied?.message ?? "Authentication required." };

    const parsed = createLocationSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description"),
    });
    if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };

    const created = await dependencies.createLocation({
      name: parsed.data.name,
      description: parsed.data.description,
      createdById: actor.id,
    });
    return {
      values: { name: "", description: "" },
      errors: null,
      error: null,
      createdLocation: { id: created.id, name: created.name },
    };
  } catch {
    return { ...state, error: "Unable to create the location. Please try again." };
  }
}
