import type { CreateLocationInput } from "../validations/locations.ts";

export type CreateLocationState = {
  values: { name: CreateLocationInput["name"]; description: string };
  errors: Partial<Record<keyof CreateLocationInput, string[]>> | null;
  error: string | null;
  createdLocation: { id: string; name: string } | null;
};

export const initialCreateLocationState: CreateLocationState = {
  values: { name: "", description: "" },
  errors: null,
  error: null,
  createdLocation: null,
};
