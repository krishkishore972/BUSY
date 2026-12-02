import Link from "next/link";
import { ArrowUpRight, Package, TriangleAlert, ArrowLeftRight, Layers, Clock3, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageState } from "@/components/page-state";
import type { DashboardReport, StockBreakdown } from "@/lib/dashboard/read-dashboard";
import { WeeklyVolume } from "./weekly-volume";

function StockTable({ rows, label }: { rows: StockBreakdown[]; label: string }) {
  return rows.length ? <div role="region" aria-label={`${label} stock table`} tabIndex={0} className="overflow-x-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-ring">
    <table className="w-full text-sm">
      <caption className="sr-only">{label}; active items only, quantities separated by unit</caption>
      <thead className="bg-muted/60 text-xs text-muted-foreground"><tr className="border-b">
        <th scope="col" className="px-4 py-3 text-left font-medium">{label}</th>
        <th scope="col" className="px-4 py-3 text-right font-medium">On hand</th>
        <th scope="col" className="px-4 py-3 text-left font-medium">Unit</th>
      </tr></thead>
      <tbody className="divide-y">{rows.map((row) => <tr key={`${row.id}:${row.unit ?? ""}`} className="align-top transition-colors hover:bg-muted/30">
        <th scope="row" className="min-w-36 max-w-xs break-words px-4 py-3.5 text-left font-medium">
          {row.name}
          {label === "Location" && <span className="mt-1 block font-mono text-[10px] font-normal text-muted-foreground">ID: {row.id}</span>}
        </th>
        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums">{row.quantity}</td>
        <td className="max-w-40 break-words px-4 py-3.5 text-muted-foreground">{row.unit === null
          ? <span className="text-xs">No active stock recorded</span>
          : <span className="rounded-md bg-muted px-2 py-1 text-xs">{row.unit}</span>}</td>
      </tr>)}</tbody>
    </table>
  </div> : <PageState title={`No ${label.toLowerCase()} groups yet`}
    description="Stock will appear here as your inventory is set up." />;
}

export function DashboardOverview({ report }: { report: DashboardReport }) {
  const cards = [
    { label: "Active items", value: report.headlines.activeItems, detail: "In your current catalogue", href: "/stock", icon: Package, warning: false },
    { label: "At or below reorder", value: report.headlines.lowStockItems, detail: "Includes dismissed alerts", href: "/stock?lowStock=true", icon: TriangleAlert, warning: report.headlines.lowStockItems > 0 },
    { label: "Movements today", value: report.headlines.movementsToday, detail: `Since midnight · ${report.window.dayLabel}`, href: null, icon: ArrowLeftRight, warning: false },
    { label: "Items moved this week", value: report.headlines.distinctItemsThisWeek, detail: `Distinct items · since ${report.window.weekLabel}`, href: null, icon: Layers, warning: false },
  ];
  return <section aria-label="Inventory dashboard" className="mt-8 space-y-8">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <h2 className="font-medium uppercase tracking-widest">Inventory snapshot</h2>
      <p className="flex flex-wrap items-center gap-1.5"><Clock3 size={13} aria-hidden="true" />
        <span>Asia/Kolkata · Updated </span><time dateTime={report.asOf.toISOString()}>
          {new Intl.DateTimeFormat("en-IN", { timeZone: report.timeZone, dateStyle: "medium", timeStyle: "short" }).format(report.asOf)}
        </time>
      </p>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return <Card key={card.label} className={`relative gap-4 p-5 ${card.warning ? "bg-amber-50/70 ring-amber-200 dark:bg-amber-950/30 dark:ring-amber-800" : ""}`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">{card.href
              ? <Link href={card.href} className="rounded-sm after:absolute after:inset-0 after:rounded-xl focus-visible:outline-2 focus-visible:outline-ring">{card.label}</Link>
              : card.label}</h3>
            <span className={`rounded-lg p-2 ${card.warning ? "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100" : "bg-primary/10 text-primary"}`}>
              <Icon size={18} aria-hidden="true" />
            </span>
          </div>
          <p className="break-all text-4xl font-semibold tracking-tight tabular-nums">{card.value}</p>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs leading-relaxed text-muted-foreground">{card.detail}</p>
            {card.href && <ArrowUpRight size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />}
          </div>
        </Card>;
      })}
    </div>
    <section aria-labelledby="stock-breakdown-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 id="stock-breakdown-heading" className="text-lg font-semibold">Where your stock stands</h2>
          <p className="mt-1 text-sm text-muted-foreground">Active inventory, grouped by exact unit label. No unit conversions.</p></div>
        <Link href="/stock" className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">Explore stock<ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card className="[--card-spacing:--spacing(5)]"><CardHeader><CardTitle><h3>Stock by category</h3></CardTitle>
          <CardDescription>On-hand quantities across your catalogue.</CardDescription></CardHeader>
          <CardContent><StockTable rows={report.categories} label="Category" /></CardContent></Card>
        <Card className="[--card-spacing:--spacing(5)]"><CardHeader><CardTitle><h3>Stock by location</h3></CardTitle>
          <CardDescription>See how stock is distributed across sites.</CardDescription></CardHeader>
          <CardContent><StockTable rows={report.locations} label="Location" /></CardContent></Card>
      </div>
    </section>
    <Card className="[--card-spacing:--spacing(5)]">
      <CardHeader className="border-b"><CardTitle><h2>Stock flow · last eight weeks</h2></CardTitle>
        <CardDescription>Receipts and issues by unit. Current week so far, plus seven previous weeks.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!report.series.length && <div className="space-y-4">
          <PageState title="No receipt or issue activity" description="Your weekly charts will appear here once receipts or issues are recorded in this period." />
          <ol className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
            {report.window.weeks.map((week) => <li key={week} className="rounded-md border border-dashed p-2">{week}<span className="mt-1 block">No activity</span></li>)}
          </ol>
        </div>}
        {report.series.map((series) => <WeeklyVolume key={series.unit} series={series} />)}
      </CardContent>
    </Card>
    <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
      <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>Weeks start Monday. Activity includes archived-item history; each transfer counts as one movement.
        Transfers and adjustments are excluded from receipt/issue volume. Current stock excludes archived items.</p>
    </div>
  </section>;
}
