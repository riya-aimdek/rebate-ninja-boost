import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Segmented, StatusPill } from "@/components/pricing/kit";
import {
  SpecReport,
  type FilterState,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import {
  CUSTOMERS,
  PROGRAMS,
  SUPPLIERS,
  fmtDateTime,
  gbp,
  type ProgramType,
} from "@/lib/reports/data";

export const Route = createFileRoute("/reports/accrual-summary")({
  head: () => ({
    meta: [
      { title: "Accrual summary by period · Rebate Ninja" },
      {
        name: "description",
        content:
          "Rebate accrued per financial period: customer liability, supplier receivable, net position and GL posting status.",
      },
    ],
  }),
  // Saved views open this report with their filters in the URL.
  validateSearch: (
    s: Record<string, unknown>,
  ): { periodType?: PeriodType; period?: string; type?: string; counterparty?: string } => ({
    periodType:
      s.periodType === "Monthly" || s.periodType === "Quarterly" || s.periodType === "Annual"
        ? s.periodType
        : undefined,
    period: typeof s.period === "string" ? s.period : undefined,
    type: typeof s.type === "string" ? s.type : undefined,
    counterparty: typeof s.counterparty === "string" ? s.counterparty : undefined,
  }),
  component: AccrualSummaryPage,
});

type PeriodType = "Monthly" | "Quarterly" | "Annual";

/** One accrual line: a program's accrual in one month. Period rows are built from these. */
type Line = {
  month: number;
  programId: string;
  counterparty: string;
  type: ProgramType;
  liability: number;
  receivable: number;
  exceptions: number;
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const YEAR = 2026;
/** Months of 2026 with accrual runs so far (to October). */
const MONTHS = Array.from({ length: 10 }, (_, i) => i + 1);
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (m: number) => new Date(Date.UTC(YEAR, m, 0)).getUTCDate();

/**
 * Unresolved exceptions from the accrual runs, by month and program. Kept in step with the
 * Accrual exceptions report (open or under investigation there).
 */
const OPEN_EXCEPTIONS: Array<{ month: number; programId: string }> = [
  { month: 10, programId: "PRG-2026-00799" },
  { month: 10, programId: "PRG-2026-00418" },
  { month: 10, programId: "PRG-2026-00244" },
  { month: 10, programId: "PRG-2026-00520" },
  { month: 10, programId: "PRG-2026-00265" },
  { month: 10, programId: "PRG-2026-00611" },
];

const LINES: Line[] = MONTHS.flatMap((m) => {
  const from = `${YEAR}-${pad(m)}-01`;
  const to = `${YEAR}-${pad(m)}-${pad(lastDay(m))}`;
  return PROGRAMS.filter((d) => d.accrued > 0 && d.start <= to && d.expiry >= from).map((d, i) => {
    // Deterministic spread of the program's accrual over its months (±10 %).
    const amount = Math.round((d.accrued / 12) * (1 + (((i * 7 + m * 3) % 5) - 2) * 0.05));
    return {
      month: m,
      programId: d.id,
      counterparty: d.counterparty,
      type: d.type,
      liability: d.direction === "Customer" ? amount : 0,
      receivable: d.direction === "Supplier" ? amount : 0,
      exceptions: OPEN_EXCEPTIONS.filter((e) => e.month === m && e.programId === d.id).length,
    };
  });
});

/** Accrual runs per month (month-end run plus any re-runs). */
const RUNS: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 1,
  5: 1,
  6: 3,
  7: 1,
  8: 2,
  9: 1,
  10: 3,
};
/** Last run timestamp for a month: the 1st of the next month at 02:14, or this month's latest run if not yet closed. */
const lastRun = (m: number) =>
  m === 10
    ? `${YEAR}-10-26T02:14`
    : m === 12
      ? `${YEAR + 1}-01-01T02:14`
      : `${YEAR}-${pad(m + 1)}-01T02:14`;
const runId = (iso: string) => `RUN-${iso.slice(0, 10).replace(/-/g, "")}-001`;

type Row = {
  key: string;
  periodType: PeriodType;
  name: string;
  /** First month of the period, for chronological sort. */
  order: number;
  runs: number;
  liability: number;
  receivable: number;
  net: number;
  programs: number;
  lastRun: string;
  runId: string;
  exceptions: number;
  glPosted: boolean;
};

const PERIODS: Array<{ type: PeriodType; name: string; months: number[] }> = [
  ...MONTHS.map((m) => ({
    type: "Monthly" as const,
    name: `${MONTH_NAMES[m - 1]} ${YEAR}`,
    months: [m],
  })),
  { type: "Quarterly", name: `Q1 ${YEAR} (Jan to Mar)`, months: [1, 2, 3] },
  { type: "Quarterly", name: `Q2 ${YEAR} (Apr to Jun)`, months: [4, 5, 6] },
  { type: "Quarterly", name: `Q3 ${YEAR} (Jul to Sep)`, months: [7, 8, 9] },
  { type: "Quarterly", name: `Q4 ${YEAR} (Oct to Dec, to date)`, months: [10] },
  { type: "Annual", name: `FY ${YEAR} (to date)`, months: MONTHS },
];

function buildRows(lines: Line[]): Row[] {
  return PERIODS.map((p) => {
    const ls = lines.filter((l) => p.months.includes(l.month));
    const allInPeriod = LINES.filter((l) => p.months.includes(l.month));
    const liability = ls.reduce((n, l) => n + l.liability, 0);
    const receivable = ls.reduce((n, l) => n + l.receivable, 0);
    const last = lastRun(Math.max(...p.months));
    return {
      key: `${p.type}|${p.name}`,
      periodType: p.type,
      name: p.name,
      order: p.months[0],
      runs: p.months.reduce((n, m) => n + RUNS[m], 0),
      liability,
      receivable,
      net: receivable - liability,
      programs: new Set(ls.map((l) => l.programId)).size,
      lastRun: last,
      runId: runId(last),
      exceptions: ls.reduce((n, l) => n + l.exceptions, 0),
      // Journals post for the whole period only once every exception in it is resolved.
      glPosted: allInPeriod.every((l) => l.exceptions === 0),
    };
  });
}

const COUNTERPARTIES = [...CUSTOMERS, ...SUPPLIERS].sort();
const PROGRAM_TYPES: ProgramType[] = ["Fixed", "Growth", "Tiered", "Targeted", "MDF"];

function AccrualSummaryPage() {
  // Period type is a required choice outside the filters: mixing months, quarters and the year would double-count totals.
  const search = Route.useSearch();
  const [periodType, setPeriodType] = useState<PeriodType>(search.periodType ?? "Monthly");
  const [state, setState] = useState<FilterState>(() => {
    const s: FilterState = {};
    if (search.period) {
      const type = search.periodType ?? "Monthly";
      const match = PERIODS.find(
        (p) =>
          p.type === type && (p.name === search.period || p.name.startsWith(`${search.period} `)),
      );
      if (match) s.period = match.name;
    }
    if (search.type) s.type = search.type;
    if (search.counterparty) s.counterparty = search.counterparty;
    return s;
  });
  const cp = (state.counterparty as string | undefined) ?? "all";
  const type = (state.type as string | undefined) ?? "all";

  // Counterparty and program type narrow the accrual lines first; period rows are then re-totalled.
  const rows = useMemo(
    () =>
      buildRows(
        LINES.filter(
          (l) => (cp === "all" || l.counterparty === cp) && (type === "all" || l.type === type),
        ),
      ).filter((r) => r.periodType === periodType),
    [cp, type, periodType],
  );

  const filters: ReportFilter<Row>[] = [
    {
      kind: "select",
      key: "period",
      label: "Financial period",
      get: (r) => r.name,
      all: "All periods",
      options: PERIODS.filter((p) => p.type === periodType).map((p) => p.name),
    },
    // Applied to the accrual lines above, so every period row matches.
    {
      kind: "select",
      key: "counterparty",
      label: "Counterparty",
      get: () => cp,
      all: "All counterparties",
      options: COUNTERPARTIES,
    },
    {
      kind: "select",
      key: "type",
      label: "Program type",
      get: () => type,
      all: "All program types",
      options: PROGRAM_TYPES,
    },
  ];

  const columns: ReportColumn<Row>[] = [
    {
      key: "period",
      header: "Financial period",
      className: "font-medium whitespace-nowrap",
      sort: (r) => r.order,
      csv: (r) => r.name,
      cell: (r) => r.name,
    },
    {
      key: "runs",
      header: "Accrual runs",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.runs,
      csv: (r) => r.runs,
      cell: (r) => r.runs,
    },
    {
      key: "liability",
      header: "Customer liability accrued",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.liability,
      csv: (r) => r.liability,
      cell: (r) => gbp(r.liability),
    },
    {
      key: "receivable",
      header: "Supplier receivable accrued",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.receivable,
      csv: (r) => r.receivable,
      cell: (r) => gbp(r.receivable),
    },
    {
      key: "net",
      header: "Net position",
      align: "right",
      sort: (r) => r.net,
      csv: (r) => r.net,
      cell: (r) => (
        <span
          className={`tabular-nums font-semibold ${r.net < 0 ? "text-destructive" : "text-success"}`}
        >
          {gbp(r.net)}
        </span>
      ),
    },
    {
      key: "total",
      label: "Total accrual",
      header: "Total accrual",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.liability + r.receivable,
      csv: (r) => r.liability + r.receivable,
      cell: (r) => gbp(r.liability + r.receivable),
    },
    {
      key: "programs",
      header: "Programs processed",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.programs,
      csv: (r) => r.programs,
      cell: (r) => r.programs,
    },
    {
      key: "lastRun",
      header: "Last accrual run",
      className: "whitespace-nowrap text-muted-foreground",
      sort: (r) => r.lastRun,
      csv: (r) => r.lastRun,
      cell: (r) => fmtDateTime(r.lastRun),
    },
    {
      key: "runId",
      header: "Run ID",
      className: "font-mono whitespace-nowrap",
      sort: (r) => r.runId,
      csv: (r) => r.runId,
      cell: (r) => r.runId,
    },
    {
      key: "exceptions",
      header: "Unresolved exceptions",
      align: "right",
      sort: (r) => r.exceptions,
      csv: (r) => r.exceptions,
      cell: (r) => (
        <span
          className={`tabular-nums ${r.exceptions > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}
        >
          {r.exceptions}
        </span>
      ),
    },
    {
      key: "gl",
      header: "GL posted",
      sort: (r) => (r.glPosted ? 1 : 0),
      csv: (r) => (r.glPosted ? "Yes" : "No"),
      cell: (r) => (
        <StatusPill status={r.glPosted ? "Yes" : "No"} tone={r.glPosted ? "success" : "warning"} />
      ),
    },
  ];

  return (
    <SpecReport
      title="Accrual summary by period"
      subtitle="Rebate set aside each period: what we owe customers, what suppliers owe us, and whether journals have posted."
      rows={rows}
      rowKey={(r) => r.key}
      noun="periods"
      columns={columns}
      filters={filters}
      filterState={state}
      onFilterState={setState}
      criteria={
        <div
          className="flex flex-wrap items-center gap-3 mb-4"
          role="group"
          aria-labelledby="as-period-type"
        >
          <span id="as-period-type" className="text-sm font-medium text-foreground">
            Period type
          </span>
          <Segmented<PeriodType>
            value={periodType}
            onChange={(k) => {
              setPeriodType(k);
              // The selected period belongs to the old period type.
              setState({ ...state, period: "all" });
            }}
            options={[
              { key: "Monthly", label: "Monthly" },
              { key: "Quarterly", label: "Quarterly" },
              { key: "Annual", label: "Annual" },
            ]}
          />
        </div>
      }
      defaultSort={{ key: "period", dir: "asc" }}
      csvName="accrual-summary"
      kpis={(shown) => {
        const liability = shown.reduce((n, r) => n + r.liability, 0);
        const receivable = shown.reduce((n, r) => n + r.receivable, 0);
        const exceptions = shown.reduce((n, r) => n + r.exceptions, 0);
        return [
          { label: "Customer liability accrued", value: gbp(liability), tone: "danger" },
          { label: "Supplier receivable accrued", value: gbp(receivable), tone: "success" },
          { label: "Net position", value: gbp(receivable - liability), tone: "navy" },
          {
            label: "Unresolved exceptions",
            value: `${exceptions}`,
            tone: exceptions > 0 ? "danger" : "success",
            hint:
              exceptions > 0 ? "Journals wait until these are resolved" : "All journals can post",
            to: "/reports/accrual-exceptions",
            linkLabel: "View exceptions",
          },
        ];
      }}
    />
  );
}
