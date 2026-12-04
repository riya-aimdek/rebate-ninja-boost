import { createFileRoute } from "@tanstack/react-router";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import { programById, daysSince, gbp } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/customer-liability-ageing")({
  head: () => ({
    meta: [
      { title: "Customer rebate liability ageing · Rebate Ninja" },
      {
        name: "description",
        content:
          "How long rebate owed to each customer has been outstanding, grouped by settlement maturity.",
      },
    ],
  }),
  // Saved views can open this report sorted oldest settlement first: ?sort=oldest.
  validateSearch: (s: Record<string, unknown>): { sort?: "oldest" } => ({
    sort: s.sort === "oldest" ? "oldest" : undefined,
  }),
  component: CustomerLiabilityAgeingPage,
});

type Row = {
  programId: string;
  current: number;
  upcoming: number;
  approaching: number;
  atRisk: number;
  lastSettlement: string | null;
  nextSettlement: string;
};

const ROWS: Row[] = [
  {
    programId: "PRG-2026-00412",
    current: 45000,
    upcoming: 30000,
    approaching: 25000,
    atRisk: 25000,
    lastSettlement: "2026-07-09",
    nextSettlement: "2026-10-31",
  },
  {
    programId: "PRG-2026-00418",
    current: 930,
    upcoming: 930,
    approaching: 930,
    atRisk: 0,
    lastSettlement: null,
    nextSettlement: "2027-01-15",
  },
  {
    programId: "PRG-2025-00991",
    current: 0,
    upcoming: 4500,
    approaching: 9000,
    atRisk: 15000,
    lastSettlement: "2026-05-30",
    nextSettlement: "2026-11-15",
  },
  {
    programId: "PRG-2026-00507",
    current: 0,
    upcoming: 14200,
    approaching: 0,
    atRisk: 0,
    lastSettlement: null,
    nextSettlement: "2026-11-30",
  },
  {
    programId: "PRG-2026-00799",
    current: 3100,
    upcoming: 0,
    approaching: 0,
    atRisk: 0,
    lastSettlement: null,
    nextSettlement: "2027-01-15",
  },
  {
    programId: "PRG-2026-00611",
    current: 11800,
    upcoming: 10000,
    approaching: 10000,
    atRisk: 10000,
    lastSettlement: "2026-08-31",
    nextSettlement: "2026-11-30",
  },
  {
    programId: "PRG-2026-00520",
    current: 8000,
    upcoming: 7000,
    approaching: 5000,
    atRisk: 0,
    lastSettlement: "2026-09-30",
    nextSettlement: "2026-12-31",
  },
  {
    programId: "PRG-2026-00330",
    current: 6000,
    upcoming: 6000,
    approaching: 0,
    atRisk: 0,
    lastSettlement: "2026-09-15",
    nextSettlement: "2026-12-15",
  },
  {
    programId: "PRG-2025-00877",
    current: 0,
    upcoming: 0,
    approaching: 7600,
    atRisk: 15000,
    lastSettlement: "2026-04-30",
    nextSettlement: "2026-11-10",
  },
];

const customerOf = (r: Row) => programById(r.programId)?.counterparty ?? "Unknown customer";
const total = (r: Row) => r.current + r.upcoming + r.approaching + r.atRisk;
const daysSinceLast = (r: Row) => (r.lastSettlement ? daysSince(r.lastSettlement) : null);

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "customer",
    label: "Customer name",
    get: customerOf,
    all: "All customers",
  },
  { kind: "range", key: "total", label: "Total liability", unit: "£", get: total },
];

const money = (n: number) => (
  <span className={n === 0 ? "text-muted-foreground" : ""}>{gbp(n)}</span>
);

const COLUMNS: ReportColumn<Row>[] = [
  {
    key: "customer",
    header: "Customer name",
    className: "font-medium",
    sort: customerOf,
    csv: customerOf,
    cell: customerOf,
  },
  {
    key: "program",
    header: "Program ID",
    sort: (r) => r.programId,
    csv: (r) => r.programId,
    cell: (r) => <ProgramLink id={r.programId} />,
  },
  {
    key: "total",
    header: "Total liability",
    align: "right",
    className: "tabular-nums font-semibold",
    sort: total,
    csv: total,
    cell: (r) => gbp(total(r)),
  },
  {
    key: "current",
    header: "Current (0–30 days)",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.current,
    csv: (r) => r.current,
    cell: (r) => money(r.current),
  },
  {
    key: "upcoming",
    header: "Upcoming (31–60 days)",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.upcoming,
    csv: (r) => r.upcoming,
    cell: (r) => money(r.upcoming),
  },
  {
    key: "approaching",
    header: "Approaching (61–90 days)",
    align: "right",
    className: "tabular-nums",
    sort: (r) => r.approaching,
    csv: (r) => r.approaching,
    cell: (r) => money(r.approaching),
  },
  {
    key: "atRisk",
    header: "At risk (over 90 days)",
    align: "right",
    sort: (r) => r.atRisk,
    csv: (r) => r.atRisk,
    cell: (r) => (
      <span
        className={`tabular-nums ${r.atRisk > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}
      >
        {gbp(r.atRisk)}
      </span>
    ),
  },
  {
    key: "last",
    header: "Last settlement",
    className: "whitespace-nowrap",
    sort: (r) => r.lastSettlement,
    csv: (r) => r.lastSettlement,
    cell: (r) =>
      r.lastSettlement ? (
        fmtDate(r.lastSettlement)
      ) : (
        <span className="text-muted-foreground">None yet</span>
      ),
  },
  {
    key: "days",
    header: "Days since last settlement",
    align: "right",
    // "Oldest settlement first" = most days since settlement first.
    sort: daysSinceLast,
    csv: daysSinceLast,
    cell: (r) => {
      const d = daysSinceLast(r);
      // Rows never settled already read "None yet" on the line above.
      return d === null ? null : (
        <span className={`tabular-nums ${d > 90 ? "font-semibold text-destructive" : ""}`}>
          {d} {d === 1 ? "day" : "days"} ago
        </span>
      );
    },
  },
  {
    key: "next",
    header: "Next scheduled settlement",
    className: "whitespace-nowrap",
    sort: (r) => r.nextSettlement,
    csv: (r) => r.nextSettlement,
    cell: (r) => fmtDate(r.nextSettlement),
  },
];


function CustomerLiabilityAgeingPage() {
  const { sort } = Route.useSearch();
  return (
    <SpecReport
      key={sort ?? "default"}
      title="Customer rebate liability ageing"
      subtitle="How long we have owed rebate to each customer, by settlement maturity, so the oldest balances get settled first."
      rows={ROWS}
      rowKey={(r) => r.programId}
      noun="liabilities"
      columns={COLUMNS}
      filters={FILTERS}
      defaultSort={sort === "oldest" ? { key: "days", dir: "desc" } : { key: "total", dir: "desc" }}
      csvName="customer-liability-ageing"
      kpis={(shown) => {
        const all = shown.reduce((n, r) => n + total(r), 0);
        const risk = shown.reduce((n, r) => n + r.atRisk, 0);
        const next = shown.map((r) => r.nextSettlement).sort()[0];
        return [
          { label: "Total liability", value: gbp(all), tone: "navy" },
          {
            label: "At risk (over 90 days)",
            value: gbp(risk),
            tone: risk > 0 ? "danger" : "success",
            hint: all ? `${((risk / all) * 100).toFixed(1)}% of liability` : undefined,
          },
          {
            label: "Customers with at-risk balances",
            value: `${new Set(shown.filter((r) => r.atRisk > 0).map(customerOf)).size}`,
            tone: "warning",
          },
          {
            label: "Next settlement due",
            value: next ? fmtDate(next) : "None due",
            to: "/reports/settlement-history",
            linkLabel: "Settlements",
          },
        ];
      }}
      footer={(shown, span) => {
        const sum = (f: (r: Row) => number) => gbp(shown.reduce((n, r) => n + f(r), 0));
        return (
          <tr>
            <FootLabel colSpan={span("total")}>
              Total ({shown.length} {shown.length === 1 ? "program" : "programs"})
            </FootLabel>
            <FootCell>{sum(total)}</FootCell>
            <FootCell>{sum((r) => r.current)}</FootCell>
            <FootCell>{sum((r) => r.upcoming)}</FootCell>
            <FootCell>{sum((r) => r.approaching)}</FootCell>
            <FootCell>
              <span className="text-destructive">{sum((r) => r.atRisk)}</span>
            </FootCell>
            <FootCell colSpan={span("") - span("atRisk") - 1} />
          </tr>
        );
      }}
    />
  );
}
