import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardReport, StockBreakdown } from "@/lib/dashboard/read-dashboard";
import { WeeklyVolume } from "./weekly-volume";

function StockTable({ rows, label }: { rows: StockBreakdown[]; label: string }) {
  return rows.length ? <div className="overflow-x-auto"><table className="w-full text-sm">
    <caption className="sr-only">{label}; active items only, quantities separated by unit</caption>
    <thead><tr className="border-b"><th scope="col" className="py-2 text-left">{label}</th>
      <th scope="col" className="text-right">On hand</th><th scope="col" className="pl-3 text-left">Unit</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={`${row.id}:${row.unit ?? ""}`} className="border-b">
      <th scope="row" className="py-2 text-left font-normal">{row.name}</th>
      <td className="text-right font-mono">{row.quantity}</td><td className="pl-3">{row.unit ?? "No active stock recorded"}</td>
    </tr>)}</tbody>
  </table></div> : <p className="text-sm text-muted-foreground">No {label.toLowerCase()} groups yet.</p>;
}

export function DashboardOverview({ report }: { report: DashboardReport }) {
  const cards = [
    { label: "Active items", value: report.headlines.activeItems, detail: "Archived items excluded", href: "/stock" },
    { label: "Items at or below reorder", value: report.headlines.lowStockItems, detail: "Global active stock; includes dismissed alerts", href: "/stock?lowStock=true" },
    { label: "Movements today", value: report.headlines.movementsToday, detail: `Since local midnight on ${report.window.dayLabel}`, href: null },
    { label: "Distinct items moved this week", value: report.headlines.distinctItemsThisWeek, detail: `Since Monday ${report.window.weekLabel}`, href: null },
  ];
  return <section aria-label="Inventory dashboard" className="mt-8 space-y-6">
    <header>
      <h2 className="text-2xl font-semibold">Inventory dashboard</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Asia/Kolkata · Weeks start Monday · Snapshot <time dateTime={report.asOf.toISOString()}>
          {new Intl.DateTimeFormat("en-IN", { timeZone: report.timeZone, dateStyle: "medium", timeStyle: "short" }).format(report.asOf)}
        </time>
      </p>
    </header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => <Card key={card.label}>
        <CardHeader><CardTitle>{card.href ? <Link className="underline" href={card.href}>{card.label}</Link> : card.label}</CardTitle></CardHeader>
        <CardContent><p className="text-3xl font-semibold">{card.value}</p><p className="mt-2 text-xs text-muted-foreground">{card.detail}</p></CardContent>
      </Card>)}
    </div>
    <p className="text-sm text-muted-foreground">
      Activity includes archived-item history. Each transfer counts as one movement.
      Stock tables below show active inventory, separated by exact unit label; no unit conversions.
    </p>
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Stock by category</CardTitle></CardHeader><CardContent><StockTable rows={report.categories} label="Category" /></CardContent></Card>
      <Card><CardHeader><CardTitle>Stock by location</CardTitle></CardHeader><CardContent><StockTable rows={report.locations} label="Location" /></CardContent></Card>
    </div>
    <Card>
      <CardHeader><CardTitle>Receipts and issues — last eight weeks</CardTitle></CardHeader>
      <CardContent className="space-y-8">
        <p className="text-sm text-muted-foreground">Current week so far plus seven previous weeks. Historical volumes include archived items. Transfers and adjustments are not receipt/issue volume.</p>
        {!report.series.length && <div className="space-y-3">
          <p>No receipt or issue activity in this period.</p>
          <ol className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
            {report.window.weeks.map((week) => <li key={week}>{week}: no activity</li>)}
          </ol>
        </div>}
        {report.series.map((series) => <WeeklyVolume key={series.unit} series={series} />)}
      </CardContent>
    </Card>
  </section>;
}
