import { createFileRoute } from "@tanstack/react-router";
import { Tag } from "@/components/pricing/kit";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { gbp } from "@/lib/reports/data";
import { TIER_PROGRESS, pc, tierIndex, type TierProgress } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/rebate-forecast")({
  head: () => ({
    meta: [
      { title: "Rebate forecast by period · Rebate Ninja" },
      {
        name: "description",
        content:
          "Projects each program's year-end spend, tier and rebate from the current run rate.",
      },
    ],
  }),
  component: RebateForecastPage,
});

type Row = TierProgress & {
  actualRebate: number;
  daysRemaining: number;
  runRate: number;
  projectedSpend: number;
  attainment: number;
  projectedRate: number;
  projectedRebate: number;
  /** Spend still needed after the projection to reach the next tier; null when the projection is already in the top tier. */
  projectedGap: number | null;
  projectedGapPct: number | null;
};

/** Run-rate projection: spend so far ÷ days elapsed, carried to the period end. */
function forecast(p: TierProgress): Row {
  const daysRemaining = Math.max(0, p.daysToEnd);
  const runRate = p.spend / p.daysElapsed;
  const projectedSpend = p.spend + runRate * daysRemaining;
  const pt = tierIndex(p.tiers, projectedSpend);
  const projectedRate = p.tiers[pt].rate;
  const next = p.tiers[pt + 1];
  const projectedGap = next ? next.from - projectedSpend : null;
  return {
    ...p,
    actualRebate: (p.spend * p.rate) / 100,
    daysRemaining,
    runRate,
    projectedSpend,
    attainment: (projectedSpend / p.target) * 100,
    projectedRate,
    projectedRebate: (projectedSpend * projectedRate) / 100,
    projectedGap,
    projectedGapPct: next && projectedGap !== null ? (projectedGap / next.from) * 100 : null,
  };
}

const ROWS = TIER_PROGRESS.map(forecast);

/** Projected to miss the next tier by 10% or less: a quick conversation could push them over. */
const isOpportunity = (r: Row) => r.projectedGapPct !== null && r.projectedGapPct <= 10;

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "program",
    label: "Program name",
    get: (r) => r.programName,
    all: "All programs",
  },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All counterparties",
  },
  {
    kind: "range",
    key: "days",
    label: "Days remaining",
    unit: "days",
    get: (r) => r.daysRemaining,
  },
];

const round = (n: number) => Math.round(n);

function RebateForecastPage() {
  const columns: ReportColumn<Row>[] = [
    {
      key: "program",
      header: "Program name",
      className: "min-w-28",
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
    {
      key: "spend",
      header: "Actual YTD spend",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.spend,
      csv: (r) => r.spend,
      cell: (r) => gbp(r.spend),
    },
    {
      key: "actualRebate",
      header: "Actual YTD rebate",
      align: "right",
      className: "tabular-nums",
      sort: (r) => round(r.actualRebate),
      csv: (r) => round(r.actualRebate),
      stackLabel: "Rebate",
      cell: (r) => gbp(r.actualRebate),
    },
    {
      key: "daysRemaining",
      header: "Days remaining",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.daysRemaining,
      csv: (r) => r.daysRemaining,
      cell: (r) => `${r.daysRemaining} ${r.daysRemaining === 1 ? "day" : "days"} left`,
    },
    {
      key: "runRate",
      header: "Current run rate",
      align: "right",
      className: "tabular-nums",
      sort: (r) => round(r.runRate),
      csv: (r) => round(r.runRate),
      cell: (r) => `${gbp(r.runRate)}/day`,
    },
    {
      key: "projectedSpend",
      header: "Projected year-end spend",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => round(r.projectedSpend),
      csv: (r) => round(r.projectedSpend),
      cell: (r) => gbp(r.projectedSpend),
    },
    {
      key: "target",
      header: "Spend target",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.target,
      csv: (r) => r.target,
      stackLabel: "Target",
      cell: (r) => gbp(r.target),
    },
    {
      key: "attainment",
      header: "Projected attainment",
      stackLabel: "Attainment",
      align: "right",
      sort: (r) => r.attainment,
      csv: (r) => Number(r.attainment.toFixed(2)),
      cell: (r) => (
        <span className={`tabular-nums ${r.attainment >= 100 ? "text-success font-semibold" : ""}`}>
          {pc(r.attainment)}
        </span>
      ),
    },
    {
      key: "rate",
      header: "Current tier rate",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.rate,
      csv: (r) => r.rate,
      stackLabel: "Now",
      cell: (r) => pc(r.rate),
    },
    {
      key: "projectedRate",
      header: "Projected tier rate",
      align: "right",
      sort: (r) => r.projectedRate,
      csv: (r) => r.projectedRate,
      cell: (r) => (
        <span
          className={`tabular-nums ${r.projectedRate > r.rate ? "text-success font-semibold" : ""}`}
        >
          {pc(r.projectedRate)}
        </span>
      ),
    },
    {
      key: "projectedRebate",
      header: "Projected rebate",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.projectedRebate,
      csv: (r) => round(r.projectedRebate),
      cell: (r) => gbp(r.projectedRebate),
    },
    {
      key: "projectedGap",
      header: "Gap to next tier",
      align: "right",
      sort: (r) => r.projectedGap,
      csv: (r) => (r.projectedGap === null ? "" : round(r.projectedGap)),
      cell: (r) =>
        r.projectedGap === null ? (
          <span className="text-muted-foreground">Top tier</span>
        ) : (
          <span className="inline-flex flex-col items-end gap-1">
            <span className={`tabular-nums ${isOpportunity(r) ? "font-semibold" : ""}`}>
              {gbp(r.projectedGap)}
            </span>
            {isOpportunity(r) && <Tag tone="success">Opportunity</Tag>}
          </span>
        ),
    },
  ];

  return (
    <SpecReport
      title="Rebate forecast by period"
      subtitle="Projects each program's year-end spend, tier and rebate from the current spending run rate."
      rows={ROWS}
      rowKey={(r) => r.programId}
      noun="programs"
      columns={columns}
      stack={{
        program: ["counterparty"],
        spend: ["actualRebate"],
        runRate: ["daysRemaining"],
        projectedSpend: ["target", "attainment"],
        projectedRate: ["rate"],
      }}
      filters={FILTERS}
      defaultSort={{ key: "projectedGap", dir: "asc" }}
      csvName="rebate-forecast"
      kpis={(rows) => {
        const opp = rows.filter(isOpportunity);
        const actual = rows.reduce((n, r) => n + r.actualRebate, 0);
        const projected = rows.reduce((n, r) => n + r.projectedRebate, 0);
        return [
          { label: "Programs forecast", value: `${rows.length}` },
          { label: "Actual rebate YTD", value: gbp(actual) },
          {
            label: "Projected rebate",
            value: gbp(projected),
            hint: `${gbp(projected - actual)} still to accrue`,
            tone: "navy",
          },
          {
            label: "Just missing a tier",
            value: `${opp.length}`,
            hint: opp.length ? opp.map((r) => r.counterparty).join(", ") : "None within 10%",
            tone: "success",
          },
        ];
      }}
    />
  );
}
