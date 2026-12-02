import { createFileRoute } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Btn, ProgressBar, Tag, notifySuccess } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { gbp } from "@/lib/reports/data";
import { TIER_PROGRESS, pc, type TierProgress } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/tier-performance")({
  head: () => ({
    meta: [
      { title: "Tier performance analysis · Rebate Ninja" },
      { name: "description", content: "How close each customer or supplier on a tiered program is to the next rebate threshold." },
    ],
  }),
  component: TierPerformancePage,
});

/** Accounts within this % of the next threshold are flagged as worth a nudge. */
const NEAR_PCT = 10;
const isNear = (r: TierProgress) => r.gapPct !== null && r.gapPct <= NEAR_PCT;
const tierLabel = (r: TierProgress) => `Tier ${r.tier + 1}`;

const FILTERS: ReportFilter<TierProgress>[] = [
  { kind: "select", key: "program", label: "Program name", get: (r) => r.programName, all: "All programs" },
  { kind: "select", key: "tier", label: "Current tier reached", get: tierLabel, all: "All tiers" },
  { kind: "select", key: "counterparty", label: "Counterparty", get: (r) => r.counterparty, all: "All counterparties" },
  { kind: "range", key: "gapPct", label: "Gap percentage", unit: "%", get: (r) => r.gapPct },
];

/** The message a commercial manager sends to nudge the account over the line. */
const nudge = (r: TierProgress) =>
  `Spend just ${gbp(r.gap)} more and your rebate rate jumps to ${pc(r.nextRate, r.nextRate! % 1 ? 1 : 0)}.`;

async function copyNudge(r: TierProgress) {
  try {
    await navigator.clipboard.writeText(nudge(r));
    notifySuccess("Message copied", `Paste it into your note to ${r.counterparty}`);
  } catch {
    toast.error("Couldn't copy the message", { description: "Your browser blocked clipboard access. Select the text and copy it manually." });
  }
}

function TierPerformancePage() {
  const columns: ReportColumn<TierProgress>[] = [
    { key: "program", header: "Program name", className: "min-w-56", csv: (r) => r.programName, cell: (r) => <ProgramLink id={r.programId}>{r.programName}</ProgramLink> },
    { key: "counterparty", header: "Counterparty", csv: (r) => r.counterparty, cell: (r) => r.counterparty },
    { key: "tier", header: "Current tier", csv: tierLabel, cell: tierLabel },
    { key: "rate", header: "Current rate", align: "right", className: "tabular-nums", csv: (r) => r.rate, cell: (r) => pc(r.rate) },
    { key: "spend", header: "Current spend", align: "right", className: "tabular-nums font-semibold", csv: (r) => r.spend, cell: (r) => gbp(r.spend) },
    {
      key: "progress",
      header: "Progress to next tier",
      className: "min-w-40",
      cell: (r) =>
        r.nextThreshold === null ? (
          <span className="text-muted-foreground">Top tier reached</span>
        ) : (
          <div className="flex flex-col gap-1">
            <ProgressBar value={(r.spend / r.nextThreshold) * 100} tone={isNear(r) ? "success" : "brand"} label={`${r.counterparty} spend towards ${gbp(r.nextThreshold)}`} />
            <span className="text-xs text-muted-foreground tabular-nums">{pc((r.spend / r.nextThreshold) * 100, 0)} of threshold</span>
          </div>
        ),
    },
    { key: "next", header: "Next tier threshold", align: "right", className: "tabular-nums", csv: (r) => r.nextThreshold, cell: (r) => gbp(r.nextThreshold) },
    { key: "gap", header: "Gap to next tier", align: "right", className: "tabular-nums", csv: (r) => r.gap, cell: (r) => gbp(r.gap) },
    {
      key: "gapPct",
      header: "Gap %",
      align: "right",
      sort: (r) => r.gapPct,
      csv: (r) => (r.gapPct === null ? "" : Number(r.gapPct.toFixed(2))),
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          {isNear(r) && <Tag tone="success">Within reach</Tag>}
          <span className={`tabular-nums ${isNear(r) ? "font-semibold" : ""}`}>{pc(r.gapPct, 1)}</span>
        </span>
      ),
    },
    { key: "nextRate", header: "Next tier rate", align: "right", className: "tabular-nums", csv: (r) => r.nextRate, cell: (r) => pc(r.nextRate) },
    { key: "end", header: "Period end", className: "whitespace-nowrap", csv: (r) => r.periodEnd, cell: (r) => fmtDate(r.periodEnd) },
    { key: "days", header: "Days to period end", align: "right", className: "tabular-nums", sort: (r) => r.daysToEnd, csv: (r) => r.daysToEnd, cell: (r) => r.daysToEnd },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.gap !== null ? (
          <Btn variant="subtle" size="sm" icon={Copy} onClick={() => copyNudge(r)} aria-label={`Copy nudge message for ${r.counterparty}`} title={nudge(r)}>
            Copy nudge
          </Btn>
        ) : null,
    },
  ];

  return (
    <SpecReport
      title="Tier performance analysis"
      subtitle="How close each customer or supplier on a tiered program is to the next rebate threshold."
      rows={TIER_PROGRESS}
      rowKey={(r) => r.programId}
      noun="programs"
      columns={columns}
      filters={FILTERS}
      defaultSort={{ key: "gapPct", dir: "asc" }}
      csvName="tier-performance"
      kpis={(rows) => {
        const near = rows.filter(isNear);
        return [
          { label: "Tiered programs", value: `${rows.length}` },
          { label: `Within ${NEAR_PCT}% of next tier`, value: `${near.length}`, tone: "success" },
          { label: "Spend needed (within reach)", value: gbp(near.reduce((n, r) => n + (r.gap ?? 0), 0)), hint: "Total gap for the flagged accounts" },
          {
            label: "Closest gap",
            value: near.length ? pc(Math.min(...near.map((r) => r.gapPct!)), 1) : "—",
            hint: near.length ? [...near].sort((a, b) => a.gapPct! - b.gapPct!)[0].counterparty : undefined,
            tone: "navy",
          },
        ];
      }}
    />
  );
}
