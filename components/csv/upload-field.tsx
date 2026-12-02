import { FileUp } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function CsvUploadField({ id, pending, description }: {
  id: string; pending: boolean; description: string;
}) {
  return <Field className="rounded-xl border border-dashed bg-muted/20 p-5">
    <span className="mb-1 w-fit rounded-lg bg-primary/10 p-2.5 text-primary"><FileUp size={22} aria-hidden="true" /></span>
    <FieldLabel htmlFor={id}>Choose a CSV file</FieldLabel>
    <p id={`${id}-help`} className="text-xs leading-relaxed text-muted-foreground">{description}</p>
    <Input id={id} name="file" type="file" accept=".csv,text/csv" required disabled={pending}
      className="mt-2 h-auto min-h-10 py-2" aria-describedby={`${id}-help ${id}-limits`} />
    <p id={`${id}-limits`} className="text-xs text-muted-foreground">CSV only · Up to 512 KB · 1,000 data rows maximum</p>
  </Field>;
}
