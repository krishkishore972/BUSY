import type { WeeklySeries } from "@/lib/dashboard/read-dashboard";
import { maximumVolume, volumeBarHeight } from "@/lib/dashboard/chart-math";

export function WeeklyVolume({ series }: { series: WeeklySeries }) {
  const maximum = maximumVolume(series.weeks);
  return <figure className="min-w-0 space-y-4 rounded-xl border p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <figcaption className="break-words font-medium">Receipt and issue volume — {series.unit}</figcaption>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[#0f766e]" />Receipts</span>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[#c2410c]" />Issues</span>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Each unit chart has its own scale. Exact quantities are listed below.</p>
    <div role="region" aria-label={`Weekly chart in ${series.unit}`} tabIndex={0} className="overflow-x-auto rounded-lg bg-muted/30 p-2 focus-visible:outline-2 focus-visible:outline-ring">
    <svg viewBox="0 0 640 175" role="img" aria-label={`Eight-week receipt and issue volumes in ${series.unit}; exact quantities in the table below.`} className="min-w-[480px] w-full text-muted-foreground">
      <desc>Weekly receipts and issues in {series.unit}. The exact quantities are in the table below.</desc>
      {[15, 55, 95, 135].map((y) => <line key={y} x1="20" y1={y} x2="630" y2={y} stroke="currentColor" opacity={y === 135 ? 0.4 : 0.15} strokeDasharray={y === 135 ? undefined : "3 5"} />)}
      {series.weeks.map((week, index) => {
        const x = 30 + index * 75;
        const receiptHeight = volumeBarHeight(week.receipts, maximum);
        const issueHeight = volumeBarHeight(week.issues, maximum);
        return <g key={week.week}>
          <rect x={x} y={135 - receiptHeight} width="20" height={receiptHeight} rx="3" fill="#0f766e" />
          <rect x={x + 24} y={135 - issueHeight} width="20" height={issueHeight} rx="3" fill="#c2410c" />
          <text x={x + 22} y="156" textAnchor="middle" fontSize="10" fill="currentColor">{week.week.slice(5)}</text>
        </g>;
      })}
    </svg>
    </div>
    <div role="region" aria-label={`Exact weekly quantities in ${series.unit}`} tabIndex={0} className="overflow-x-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-ring">
      <table className="w-full text-sm">
        <caption className="sr-only">Exact weekly volumes in {series.unit}; weeks start Monday in Asia/Kolkata</caption>
        <thead className="bg-muted/50 text-xs text-muted-foreground"><tr className="border-b"><th scope="col" className="px-3 py-2.5 text-left font-medium">Week starting</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Receipts</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Issues</th></tr></thead>
        <tbody className="divide-y">{series.weeks.map((week, index) => <tr key={week.week} className="hover:bg-muted/30">
          <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left font-normal">{week.week}{index === series.weeks.length - 1 && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">This week</span>}</th>
          <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">{week.receipts}</td><td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">{week.issues}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </figure>;
}
