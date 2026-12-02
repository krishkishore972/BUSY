import type { WeeklySeries } from "@/lib/dashboard/read-dashboard";
import { maximumVolume, volumeBarHeight } from "@/lib/dashboard/chart-math";

export function WeeklyVolume({ series }: { series: WeeklySeries }) {
  const maximum = maximumVolume(series.weeks);
  return <figure className="space-y-3">
    <figcaption className="font-medium">Receipt and issue volume — {series.unit}</figcaption>
    <p className="text-xs text-muted-foreground">Blue: receipts · Orange: issues · Each chart has its own scale.</p>
    <svg viewBox="0 0 640 175" role="img" aria-label={`Eight-week receipt and issue volumes in ${series.unit}; exact quantities in the table below.`} className="w-full min-w-0">
      <desc>Weekly receipts and issues in {series.unit}. The exact quantities are in the table below.</desc>
      <line x1="20" y1="135" x2="630" y2="135" stroke="currentColor" />
      {series.weeks.map((week, index) => {
        const x = 30 + index * 75;
        const receiptHeight = volumeBarHeight(week.receipts, maximum);
        const issueHeight = volumeBarHeight(week.issues, maximum);
        return <g key={week.week}>
          <rect x={x} y={135 - receiptHeight} width="20" height={receiptHeight} fill="#2563eb" />
          <rect x={x + 24} y={135 - issueHeight} width="20" height={issueHeight} fill="#c2410c" />
          <text x={x + 22} y="156" textAnchor="middle" fontSize="10" fill="currentColor">{week.week.slice(5)}</text>
        </g>;
      })}
    </svg>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Exact weekly volumes in {series.unit}; weeks start Monday in Asia/Kolkata</caption>
        <thead><tr className="border-b"><th scope="col" className="py-2 text-left">Week starting</th><th scope="col" className="text-right">Receipts</th><th scope="col" className="text-right">Issues</th></tr></thead>
        <tbody>{series.weeks.map((week) => <tr key={week.week} className="border-b">
          <th scope="row" className="py-2 text-left font-normal">{week.week}</th>
          <td className="text-right font-mono">{week.receipts}</td><td className="text-right font-mono">{week.issues}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </figure>;
}
