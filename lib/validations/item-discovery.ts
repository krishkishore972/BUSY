import { z } from "zod";
import { pageNumberSchema } from "../pagination.ts";

export const itemDiscoverySchema = z.object({
  q: z.string().trim().max(200, "Use at most 200 search characters.").default(""),
  categoryId: z.union([z.uuid(), z.literal("")], { error: "Choose a valid category." }).default(""),
  locationId: z.union([z.uuid(), z.literal("")], { error: "Choose a valid location." }).default(""),
  status: z.enum(["active", "archived", "all"], { error: "Choose a valid archived status." }).default("active"),
  lowStock: z.enum(["", "true"], { error: "Choose a valid stock filter." }).default(""),
  sort: z.enum(["name", "onHand", "reorderLevel"], { error: "Choose a valid sort field." }).default("name"),
  direction: z.enum(["asc", "desc"], { error: "Choose a valid sort direction." }).default("asc"),
  page: pageNumberSchema,
});
export type ItemDiscoveryFilters = z.infer<typeof itemDiscoverySchema>;
export const discoveryFields = ["q", "categoryId", "locationId", "status", "lowStock", "sort", "direction"] as const;
export type DiscoveryValues = Record<(typeof discoveryFields)[number], string>;
export type DiscoveryErrors = Partial<Record<keyof DiscoveryValues, string[]>>;

export function parseItemDiscoverySearch(raw: Record<string, unknown>) {
  // Compatibility for the previous archived-only catalogue URLs.
  const source: Record<string, unknown> = { ...raw, status: raw.status ?? (raw.archived === "true" ? "archived" : undefined) };
  const parsed = itemDiscoverySchema.safeParse(source);
  const defaults = itemDiscoverySchema.parse({});
  const values = Object.fromEntries(discoveryFields.map((field) =>
    [field, typeof source[field] === "string" ? source[field] : defaults[field]])) as DiscoveryValues;
  return { parsed, values };
}

export function itemDiscoveryHref(filters: ItemDiscoveryFilters, page: number) {
  const params = new URLSearchParams();
  for (const field of discoveryFields) if (filters[field] !== "") params.set(field, filters[field]);
  params.set("page", String(page));
  return `/stock?${params}`;
}

export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
