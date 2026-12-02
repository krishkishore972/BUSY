export function ItemStatus({ archived }: { archived: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${archived ? "bg-muted text-muted-foreground" : "border-primary/20 bg-primary/5 text-primary"}`}>
    <span aria-hidden="true" className={`size-1.5 rounded-full ${archived ? "bg-muted-foreground" : "bg-primary"}`} />
    {archived ? "Archived" : "Active"}
  </span>;
}
