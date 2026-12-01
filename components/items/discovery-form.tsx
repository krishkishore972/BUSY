import Form from "next/form";
import Link from "next/link";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DiscoverySubmit } from "./discovery-submit";
import type { DiscoveryErrors, DiscoveryValues } from "@/lib/validations/item-discovery";

export function ItemDiscoveryForm({ values, errors, categories, locations }: {
  values: DiscoveryValues; errors: DiscoveryErrors | null;
  categories: { id: string; name: string }[]; locations: { id: string; name: string }[];
}) {
  const select = (name: Exclude<keyof DiscoveryValues, "q">, label: string, options: { value: string; label: string }[]) => (
    <Field data-invalid={!!errors?.[name]}>
      <FieldLabel htmlFor={`discovery-${name}`}>{label}</FieldLabel>
      <NativeSelect id={`discovery-${name}`} name={name} defaultValue={values[name]}
        aria-invalid={!!errors?.[name]} aria-describedby={errors?.[name] ? `discovery-${name}-error` : undefined}>
        {!options.some((option) => option.value === values[name]) && <NativeSelectOption value={values[name]}>Invalid selection — choose again</NativeSelectOption>}
        {options.map((option) => <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>)}
      </NativeSelect>
      {errors?.[name] && <FieldError id={`discovery-${name}-error`}>{errors[name]?.[0]}</FieldError>}
    </Field>
  );
  return <Form action="/stock" aria-label="Find items" key={JSON.stringify(values)} className="rounded-lg border p-4">
    <FieldGroup className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field data-invalid={!!errors?.q}>
        <FieldLabel htmlFor="discovery-q">Search name or SKU</FieldLabel>
        <Input id="discovery-q" name="q" type="search" maxLength={200} defaultValue={values.q}
          placeholder="Cable or CAB-001" aria-invalid={!!errors?.q} aria-describedby={errors?.q ? "discovery-q-error" : undefined} />
        {errors?.q && <FieldError id="discovery-q-error">{errors.q[0]}</FieldError>}
      </Field>
      {select("categoryId", "Category", [{ value: "", label: "All categories" },
        ...categories.map((category) => ({ value: category.id, label: category.name }))])}
      {select("locationId", "Stock scope / location", [{ value: "", label: "All locations — total stock" },
        ...locations.map((location) => ({ value: location.id, label: `${location.name} · ${location.id.slice(-8)}` }))])}
      {select("status", "Archived status", [
        { value: "active", label: "Active items" }, { value: "archived", label: "Archived items" }, { value: "all", label: "All items" },
      ])}
      {select("lowStock", "Reorder filter", [
        { value: "", label: "Any stock level" }, { value: "true", label: "At or below reorder level" },
      ])}
      {select("sort", "Sort by", [
        { value: "name", label: "Name" }, { value: "onHand", label: "On-hand quantity" }, { value: "reorderLevel", label: "Reorder level" },
      ])}
      {select("direction", "Sort direction", [{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }])}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <DiscoverySubmit />
        <Link href="/stock" className="text-sm underline">Clear filters</Link>
      </div>
    </FieldGroup>
    <p className="mt-4 text-sm text-muted-foreground">
      Selecting a location scopes stock, stock sorting and the reorder filter to that location.
      Zero-stock items are included. Without a location, quantities are totals across all locations.
    </p>
  </Form>;
}
