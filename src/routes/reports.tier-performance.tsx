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
      {
        name: "description",
        content:
          "How close each customer or supplier on a tiered program is to the next rebate threshold.",
      },
    ],
  }),
  // Saved views open this report with a maximum gap % in the URL.
  validateSearch: (s: Record<string, unknown>): { gapMax?: string } => ({
    gapMax:
      typeof s.gapMax === "string" || typeof s.gapMax === "number" ? String(s.gapMax) : undefined,
  }),
  component: TierPerformancePage,
});

/** Accounts within this % of the next threshold are flagged as worth a nudge. */
const NEAR_PCT = 10;
const isNear = (r: TierProgress) => r.gapPct !== null && r.gapPct <= NEAR_PCT;
const tierLabel = (r: TierProgress) => `Tier ${r.tier + 1}`;

const FILTERS: ReportFilter<TierProgress>[] = [
  {
    kind: "select",
    key: "program",
    label: "Program name",
    get: (r) => r.programName,
    all: "All programs",
  },
  { kind: "select", key: "tier", label: "Current tier reached", get: tierLabel, all: "All tiers" },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All counterparties",
  },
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
    toast.error("Couldn't copy the message", {
      description: "Your browser blocked clipboard access. Select the text and copy it manually.",
    });
  }
}

/** Related fields share a column so every field fits the card without sideways scrolling. */
const STACK: Record<string, string[]> = {
  program: ["counterparty"],
  tier: ["rate"],
  next: ["nextRate"],
  gap: ["gapPct"],
  end: ["days"],
};

function TierPerformancePage() {
  const search = Route.useSearch();
  const columns: ReportColumn<TierProgress>[] = [
    {
      key: "program",
      header: "Program name",
      className: "min-w-28 font-medium",
      sort: (r) => r.programName,
      csv: (r) => r.programName,
      cell: (r) => <ProgramLink id={r.programId}>{r.programName}</ProgramLink>,
    },
    {
      key: "counterparty",
      header: "Counterparty",
      sort: (r) => r.counterparty,
      csv: (r) => r.counterparty,
      cell: (r) => r.counterparty,
    },
    { key: "tier", header: "Current tier", sort: (r) => r.tier, csv: tierLabel, cell: tierLabel },
    {
      key: "rate",
      header: "Current rate",
      align: "right",
      className: "tabular-nums whitespace-nowrap",
      sort: (r) => r.rate,
      csv: (r) => r.rate,
      stackLabel: "Rate",
      cell: (r) => pc(r.rate),
    },
    {
      key: "spend",
      header: "Current spend",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.spend,
      csv: (r) => r.spend,
      cell: (r) => gbp(r.spend),
    },
    {
      key: "progress",
      header: "Progress to next tier",
      className: "min-w-32",
      cell: (r) =>
        r.nextThreshold === null ? (
          <span className="text-muted-foreground">Top tier reached</span>
        ) : (
          <div className="flex flex-col gap-1">
            <ProgressBar
              value={(r.spend / r.nextThreshold) * 100}
              tone={isNear(r) ? "success" : "brand"}
              label={`${r.counterparty} spend towards ${gbp(r.nextThreshold)}`}
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {pc((r.spend / r.nextThreshold) * 100, 0)} of threshold
            </span>
          </div>
        ),
    },
    {
      key: "next",
      header: "Next tier threshold",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.nextThreshold,
      csv: (r) => r.nextThreshold,
      cell: (r) =>
        r.nextThreshold === null ? (
          <span className="text-muted-foreground">Top tier</span>
        ) : (
          gbp(r.nextThreshold)
        ),
    },
    {
      key: "gap",
      header: "Gap to next tier",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.gap,
      csv: (r) => r.gap,
      cell: (r) =>
        r.gap === null ? <span className="text-muted-foreground">None</span> : gbp(r.gap),
    },
    {
      key: "gapPct",
      header: "Gap %",
      stackLabel: "Gap",
      align: "right",
      sort: (r) => r.gapPct,
      csv: (r) => (r.gapPct === null ? "" : Number(r.gapPct.toFixed(2))),
      cell: (r) =>
        r.gapPct === null ? null : (
          <>
            <span className={`tabular-nums ${isNear(r) ? "font-semibold" : ""}`}>
              {pc(r.gapPct, 1)}
            </span>
            {isNear(r) && (
              <div className="mt-1">
                <Tag tone="success">Within reach</Tag>
              </div>
            )}
          </>
        ),
    },
    {
      key: "nextRate",
      header: "Next tier rate",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.nextRate,
      csv: (r) => r.nextRate,
      stackLabel: "Next rate",
      cell: (r) => (r.nextRate === null ? "None" : pc(r.nextRate)),
    },
    {
      key: "end",
      header: "Period end",
      className: "whitespace-nowrap",
      sort: (r) => r.periodEnd,
      csv: (r) => r.periodEnd,
      cell: (r) => fmtDate(r.periodEnd),
    },
    {
      key: "days",
      header: "Days to period end",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.daysToEnd,
      csv: (r) => r.daysToEnd,
      cell: (r) => `${r.daysToEnd} ${r.daysToEnd === 1 ? "day" : "days"} left`,
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.gap !== null ? (
          <Btn
            variant="subtle"
            size="sm"
            icon={Copy}
            onClick={() => copyNudge(r)}
            aria-label={`Copy nudge message for ${r.counterparty}`}
            title={nudge(r)}
          >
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
      stack={STACK}
      filters={FILTERS}
      initialFilters={search.gapMax ? { gapPct: ["", search.gapMax] } : undefined}
      defaultSort={{ key: "gapPct", dir: "asc" }}
      csvName="tier-performance"
      kpis={(rows) => {
        const near = rows.filter(isNear);
        return [
          { label: "Tiered programs", value: `${rows.length}` },
          { label: `Within ${NEAR_PCT}% of next tier`, value: `${near.length}`, tone: "success" },
          {
            label: "Spend needed (within reach)",
            value: gbp(near.reduce((n, r) => n + (r.gap ?? 0), 0)),
            hint: "Total gap for the flagged accounts",
          },
          {
            label: "Closest gap",
            value: near.length ? pc(Math.min(...near.map((r) => r.gapPct!)), 1) : "None",
            hint: near.length
              ? [...near].sort((a, b) => a.gapPct! - b.gapPct!)[0].counterparty
              : undefined,
            tone: "navy",
          },
        ];
      }}
    />
  );
}
