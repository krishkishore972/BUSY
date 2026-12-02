import Form from "next/form";
import Link from "next/link";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DiscoverySubmit } from "./discovery-submit";
import type { DiscoveryErrors, DiscoveryValues } from "@/lib/validations/item-discovery";
import { Search, SlidersHorizontal } from "lucide-react";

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
  return <Form action="/stock" aria-label="Find items" key={JSON.stringify(values)} className="rounded-xl border bg-card p-5">
    <div className="mb-5 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={16} aria-hidden="true" />Find inventory</div>
    <FieldGroup className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Field data-invalid={!!errors?.q}>
        <FieldLabel htmlFor="discovery-q">Search name or SKU</FieldLabel>
        <div className="relative">
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-2 left-2.5 text-muted-foreground" />
          <Input id="discovery-q" name="q" type="search" maxLength={200} defaultValue={values.q} className="pl-8"
            placeholder="Name or SKU…" aria-invalid={!!errors?.q} aria-describedby={errors?.q ? "discovery-q-error" : undefined} />
        </div>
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
      <div className="flex flex-wrap items-end gap-4 self-end">
        <DiscoverySubmit />
        <Link href="/stock" className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Clear filters</Link>
      </div>
    </FieldGroup>
    <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
      Selecting a location scopes stock, stock sorting and the reorder filter to that location.
      Zero-stock items are included. Without a location, quantities are totals across all locations.
    </p>
  </Form>;
}
