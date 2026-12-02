import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Mail } from "lucide-react";
import { Btn, StatusPill, notifySuccess, type Tone } from "@/components/pricing/kit";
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

export const Route = createFileRoute("/reports/supplier-payment-ageing")({
  head: () => ({
    meta: [
      { title: "Supplier payment ageing · Rebate Ninja" },
      {
        name: "description",
        content: "How much each supplier owes us in rebate and how long it has been outstanding.",
      },
    ],
  }),
  component: SupplierPaymentAgeingPage,
});

type ClaimStatus = "Acknowledged" | "Approved" | "Overdue";
const STATUS_TONE: Record<ClaimStatus, Tone> = {
  Acknowledged: "info",
  Approved: "success",
  Overdue: "danger",
};

type Row = {
  programId: string;
  current: number;
  upcoming: number;
  approaching: number;
  atRisk: number;
  lastClaim: string;
  expected: string;
  /** Status the supplier last gave the claim; shown as Overdue once the expected date passes. */
  claimStatus: Exclude<ClaimStatus, "Overdue">;
};

const ROWS: Row[] = [
  {
    programId: "PRG-2026-00215",
    current: 20000,
    upcoming: 35000,
    approaching: 20000,
    atRisk: 10000,
    lastClaim: "2026-08-01",
    expected: "2026-09-15",
    claimStatus: "Acknowledged",
  },
  {
    programId: "PRG-2026-00278",
    current: 8800,
    upcoming: 0,
    approaching: 0,
    atRisk: 0,
    lastClaim: "2026-10-20",
    expected: "2026-11-20",
    claimStatus: "Acknowledged",
  },
  {
    programId: "PRG-2026-00244",
    current: 17300,
    upcoming: 35000,
    approaching: 9000,
    atRisk: 1000,
    lastClaim: "2026-10-08",
    expected: "2026-11-08",
    claimStatus: "Approved",
  },
  {
    programId: "PRG-2026-00258",
    current: 6750,
    upcoming: 6900,
    approaching: 6100,
    atRisk: 0,
    lastClaim: "2026-10-06",
    expected: "2026-10-20",
    claimStatus: "Approved",
  },
  {
    programId: "PRG-2026-00265",
    current: 0,
    upcoming: 3900,
    approaching: 4080,
    atRisk: 3420,
    lastClaim: "2026-07-09",
    expected: "2026-08-20",
    claimStatus: "Acknowledged",
  },
  {
    programId: "PRG-2025-00840",
    current: 0,
    upcoming: 0,
    approaching: 4150,
    atRisk: 13150,
    lastClaim: "2026-07-07",
    expected: "2026-09-01",
    claimStatus: "Approved",
  },
];

const supplierOf = (r: Row) => programById(r.programId)?.counterparty ?? "Unknown supplier";
const total = (r: Row) => r.current + r.upcoming + r.approaching + r.atRisk;
const daysOverdue = (r: Row) => Math.max(0, daysSince(r.expected));
const status = (r: Row): ClaimStatus => (daysOverdue(r) > 0 ? "Overdue" : r.claimStatus);

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "supplier",
    label: "Supplier name",
    get: supplierOf,
    all: "All suppliers",
  },
  { kind: "range", key: "overdue", label: "Days overdue", unit: "days", get: daysOverdue },
  {
    kind: "select",
    key: "status",
    label: "Claim status",
    get: status,
    all: "All statuses",
    options: ["Acknowledged", "Approved", "Overdue"],
  },
  { kind: "dateRange", key: "lastClaim", label: "Last claim submitted", get: (r) => r.lastClaim },
  { kind: "range", key: "total", label: "Total receivable", unit: "£", get: total },
];

const money = (n: number) => (
  <span className={n === 0 ? "text-muted-foreground" : ""}>{gbp(n)}</span>
);

const BASE_COLUMNS: ReportColumn<Row>[] = [
  {
    key: "supplier",
    header: "Supplier name",
    className: "font-medium",
    sort: supplierOf,
    csv: supplierOf,
    cell: supplierOf,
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
    header: "Total receivable",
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
    key: "lastClaim",
    header: "Last claim submitted",
    className: "whitespace-nowrap",
    sort: (r) => r.lastClaim,
    csv: (r) => r.lastClaim,
    stackLabel: "Last claim",
    cell: (r) => fmtDate(r.lastClaim),
  },
  {
    key: "overdue",
    header: "Days overdue",
    align: "right",
    sort: daysOverdue,
    csv: daysOverdue,
    cell: (r) => {
      const d = daysOverdue(r);
      return d > 0 ? (
        <span className="tabular-nums font-semibold text-destructive">{d} days overdue</span>
      ) : (
        <span className="text-muted-foreground">Not due</span>
      );
    },
  },
  {
    key: "status",
    header: "Claim status",
    sort: status,
    csv: status,
    cell: (r) => <StatusPill status={status(r)} tone={STATUS_TONE[status(r)]} />,
  },
  {
    key: "expected",
    header: "Expected payment",
    className: "whitespace-nowrap",
    sort: (r) => r.expected,
    csv: (r) => r.expected,
    stackLabel: "Expected",
    cell: (r) => fmtDate(r.expected),
  },
];

/** Related fields share a column so every field fits the card without sideways scrolling. */
const STACK: Record<string, string[]> = {
  supplier: ["program"],
  status: ["overdue", "lastClaim", "expected"],
};

function SupplierPaymentAgeingPage() {
  // Overdue suppliers chased from this report.
  const [chased, setChased] = useState<string[]>([]);
  const chase = (r: Row) => {
    setChased((cur) => [...cur, r.programId]);
    notifySuccess(
      "Payment reminder sent",
      `${supplierOf(r)} accounts payable was emailed about ${gbp(total(r))} (${daysOverdue(r)} days overdue)`,
    );
  };

  const columns: ReportColumn<Row>[] = [
    ...BASE_COLUMNS,
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      cell: (r) => {
        if (daysOverdue(r) === 0) return null;
        const done = chased.includes(r.programId);
        return (
          <Btn
            variant="outline"
            size="sm"
            icon={done ? Check : Mail}
            onClick={() => chase(r)}
            disabled={done}
            aria-label={
              done
                ? `Reminder sent to ${supplierOf(r)}`
                : `Send payment reminder to ${supplierOf(r)}`
            }
          >
            {done ? "Reminder sent" : "Send reminder"}
          </Btn>
        );
      },
    },
  ];

  return (
    <SpecReport
      title="Supplier payment ageing"
      subtitle="How much suppliers owe us and for how long, to chase overdue payments and plan expected cash in."
      rows={ROWS}
      rowKey={(r) => r.programId}
      noun="receivables"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "overdue", dir: "desc" }}
      csvName="supplier-payment-ageing"
      kpis={(shown) => {
        const all = shown.reduce((n, r) => n + total(r), 0);
        const risk = shown.reduce((n, r) => n + r.atRisk, 0);
        const overdue = shown.filter((r) => daysOverdue(r) > 0);
        const dueIn30 = shown
          .filter((r) => daysOverdue(r) === 0 && daysSince(r.expected) >= -30)
          .reduce((n, r) => n + total(r), 0);
        return [
          { label: "Total receivable", value: gbp(all), tone: "navy" },
          {
            label: "At risk (over 90 days)",
            value: gbp(risk),
            tone: risk > 0 ? "danger" : "success",
          },
          {
            label: "Overdue claims",
            value: `${overdue.length}`,
            tone: overdue.length > 0 ? "danger" : "success",
            hint: overdue.length ? gbp(overdue.reduce((n, r) => n + total(r), 0)) : undefined,
          },
          { label: "Expected in next 30 days", value: gbp(dueIn30), tone: "success" },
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
            <FootCell colSpan={span("action") - span("atRisk")} />
          </tr>
        );
      }}
    />
  );
}
