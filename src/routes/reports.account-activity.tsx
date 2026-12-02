import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { fmtDate } from "@/components/ReportShell";
import { gbp } from "@/lib/reports/data";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type FilterState,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";

type Search = { region?: string; trend?: string };

export const Route = createFileRoute("/reports/account-activity")({
  head: () => ({
    meta: [
      { title: "Account activity · Rebate Ninja" },
      {
        name: "description",
        content:
          "Rebate earnings, claims and program participation summarised per customer account.",
      },
    ],
  }),
  // Saved views open this report with filters in the URL, e.g. ?region=West&trend=Growing.
  validateSearch: (s: Record<string, unknown>): Search => ({
    region: typeof s.region === "string" ? s.region : undefined,
    trend: s.trend === "Growing" || s.trend === "Declining" ? s.trend : undefined,
  }),
  component: AccountActivityPage,
});

type Row = {
  account: string;
  region: string;
  programs: number;
  revenue: number;
  earned: number;
  claims: number;
  lastActivity: string;
  /** % change vs the prior period. */
  trend: number;
};

const ROWS: Row[] = [
  {
    account: "Acme Electronics Ltd",
    region: "West",
    programs: 4,
    revenue: 428500,
    earned: 12480,
    claims: 6,
    lastActivity: "2026-07-20",
    trend: 12.4,
  },
  {
    account: "Northwind Components",
    region: "East",
    programs: 3,
    revenue: 312000,
    earned: 9210,
    claims: 4,
    lastActivity: "2026-07-19",
    trend: 8.1,
  },
  {
    account: "BluePeak Distribution",
    region: "Central",
    programs: 5,
    revenue: 618200,
    earned: 21890,
    claims: 9,
    lastActivity: "2026-07-21",
    trend: 22.7,
  },
  {
    account: "Vertex Semiconductor",
    region: "West",
    programs: 3,
    revenue: 895400,
    earned: 31500,
    claims: 12,
    lastActivity: "2026-07-21",
    trend: 4.3,
  },
  {
    account: "Harbor Point Supply",
    region: "South",
    programs: 2,
    revenue: 84500,
    earned: 1580,
    claims: 2,
    lastActivity: "2026-07-10",
    trend: -3.2,
  },
  {
    account: "Meridian Systems",
    region: "East",
    programs: 4,
    revenue: 216000,
    earned: 6320,
    claims: 5,
    lastActivity: "2026-07-18",
    trend: -1.8,
  },
  {
    account: "Ironline Trading",
    region: "Central",
    programs: 2,
    revenue: 118000,
    earned: 2100,
    claims: 3,
    lastActivity: "2026-07-15",
    trend: 5.5,
  },
];

const trendOf = (r: Row) => (r.trend >= 0 ? "Growing" : "Declining");
const fmt = (n: number) => gbp(n);
const plural = (n: number) => `${n} ${n === 1 ? "account" : "accounts"}`;
const sum = (rows: Row[], f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0);

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "text",
    key: "account",
    label: "Account",
    get: (r) => r.account,
    placeholder: "Account name",
  },
  { kind: "select", key: "region", label: "Region", get: (r) => r.region, all: "All regions" },
  {
    kind: "select",
    key: "trend",
    label: "Trend",
    get: trendOf,
    all: "Any trend",
    options: ["Growing", "Declining"],
  },
  { kind: "dateRange", key: "last", label: "Last activity", get: (r) => r.lastActivity },
];

const COLUMNS: ReportColumn<Row>[] = [
  {
    key: "account",
    header: "Account",
    className: "font-semibold whitespace-nowrap",
    sort: (r) => r.account,
    csv: (r) => r.account,
    cell: (r) => (
      <span className="flex items-center gap-3">
        <span
          className="size-8 shrink-0 rounded-full bg-brand/10 text-brand-strong grid place-items-center text-xs font-bold"
          aria-hidden
        >
          {r.account
            .split(" ")
            .map((w) => w[0])
            .slice(0, 2)
            .join("")}
        </span>
        {r.account}
      </span>
    ),
  },
  {
    key: "region",
    header: "Region",
    className: "text-muted-foreground",
    sort: (r) => r.region,
    csv: (r) => r.region,
    cell: (r) => r.region,
  },
  {
    key: "programs",
    header: "Programs",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.programs,
    csv: (r) => r.programs,
    cell: (r) => r.programs,
  },
  {
    key: "revenue",
    header: "Revenue",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.revenue,
    csv: (r) => r.revenue,
    cell: (r) => fmt(r.revenue),
  },
  {
    key: "earned",
    header: "Rebate earned",
    align: "right",
    className: "tabular-nums font-semibold",
    sort: (r) => r.earned,
    csv: (r) => r.earned,
    cell: (r) => fmt(r.earned),
  },
  {
    key: "claims",
    header: "Claims",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.claims,
    csv: (r) => r.claims,
    cell: (r) => r.claims,
  },
  {
    key: "trend",
    header: "Trend vs prior period",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.trend,
    csv: (r) => r.trend,
    cell: (r) => (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${r.trend >= 0 ? "bg-success-soft text-success" : "bg-danger-soft text-destructive"}`}
      >
        {r.trend >= 0 ? (
          <ArrowUpRight className="size-3" aria-hidden />
        ) : (
          <ArrowDownRight className="size-3" aria-hidden />
        )}
        {r.trend >= 0 ? "+" : "−"}
        {Math.abs(r.trend).toFixed(1)}%
        <span className="sr-only">{r.trend >= 0 ? " growth" : " decline"}</span>
      </span>
    ),
  },
  {
    key: "last",
    header: "Last activity",
    className: "text-muted-foreground whitespace-nowrap",
    sort: (r) => r.lastActivity,
    csv: (r) => r.lastActivity,
    cell: (r) => fmtDate(r.lastActivity),
  },
];

function AccountActivityPage() {
  const search = Route.useSearch();
  const initial: FilterState = {};
  if (search.region) initial.region = search.region;
  if (search.trend) initial.trend = search.trend;

  return (
    <SpecReport
      title="Account activity"
      subtitle="Rebate earnings, claims and program participation summarised per customer account."
      rows={ROWS}
      rowKey={(r) => r.account}
      noun="accounts"
      columns={COLUMNS}
      filters={FILTERS}
      initialFilters={initial}
      defaultSort={{ key: "earned", dir: "desc" }}
      csvName="account-activity"
      kpis={(rows) => [
        { label: "Accounts", value: `${rows.length}` },
        { label: "Total revenue", value: fmt(sum(rows, (r) => r.revenue)) },
        { label: "Rebate earned", value: fmt(sum(rows, (r) => r.earned)), tone: "success" },
        { label: "Claims filed", value: `${sum(rows, (r) => r.claims)}` },
      ]}
      footer={(rows) => (
        <tr>
          <FootLabel colSpan={3}>Totals ({plural(rows.length)})</FootLabel>
          <FootCell>{fmt(sum(rows, (r) => r.revenue))}</FootCell>
          <FootCell>{fmt(sum(rows, (r) => r.earned))}</FootCell>
          <FootCell>{sum(rows, (r) => r.claims)}</FootCell>
          <FootCell colSpan={2} />
        </tr>
      )}
    />
  );
}
