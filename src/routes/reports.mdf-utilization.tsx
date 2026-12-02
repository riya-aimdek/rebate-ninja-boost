import { createFileRoute } from "@tanstack/react-router";
import { FootTotals } from "@/components/reports/FootTotals";
import { Flag } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { daysUntil, gbp } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/mdf-utilization")({
  head: () => ({
    meta: [
      { title: "MDF utilisation · Rebate Ninja" },
      {
        name: "description",
        content:
          "Market development fund balances per customer (accrued, approved, pending and remaining) and how actively each fund is used.",
      },
    ],
  }),
  component: MdfUtilizationPage,
});

type Row = {
  programId: string;
  name: string;
  customer: string;
  period: string;
  accrued: number;
  approved: number;
  pending: number;
  remaining: number;
  lastActivity: string;
  carryOver: boolean;
  unspentExpiry: string;
};

const ROWS: Row[] = [
  {
    programId: "PRG-2026-00330",
    name: "CEF Marketing Fund 2026",
    customer: "CEF",
    period: "Jan 2026 to Dec 2026",
    accrued: 50000,
    approved: 20000,
    pending: 4000,
    remaining: 26000,
    lastActivity: "2026-10-15",
    carryOver: false,
    unspentExpiry: "2026-12-31",
  },
  {
    programId: "PRG-2026-00520",
    name: "Brightside Marketing Fund 2026",
    customer: "Brightside Stores",
    period: "Jan 2026 to Dec 2026",
    accrued: 30000,
    approved: 21500,
    pending: 3000,
    remaining: 5500,
    lastActivity: "2026-10-22",
    carryOver: true,
    unspentExpiry: "2027-03-31",
  },
  {
    programId: "PRG-2026-00534",
    name: "Harbour Foods Co-op Fund 2026",
    customer: "Harbour Foods",
    period: "Jan 2026 to Dec 2026",
    accrued: 18000,
    approved: 4000,
    pending: 0,
    remaining: 14000,
    lastActivity: "2026-05-12",
    carryOver: false,
    unspentExpiry: "2026-12-31",
  },
  {
    programId: "PRG-2026-00541",
    name: "Northwind Display Fund H2 2026",
    customer: "Northwind Retail",
    period: "Jul 2026 to Dec 2026",
    accrued: 12000,
    approved: 9600,
    pending: 1200,
    remaining: 1200,
    lastActivity: "2026-10-27",
    carryOver: false,
    unspentExpiry: "2026-12-31",
  },
  {
    programId: "PRG-2026-00556",
    name: "ANU Launch Support Fund 2026",
    customer: "ANU",
    period: "Jan 2026 to Dec 2026",
    accrued: 40000,
    approved: 31000,
    pending: 2000,
    remaining: 6500,
    lastActivity: "2026-10-09",
    carryOver: true,
    unspentExpiry: "2027-03-31",
  },
  {
    programId: "PRG-2026-00563",
    name: "AWEB Digital Marketing Fund 2026",
    customer: "AWEB",
    period: "Jan 2026 to Dec 2026",
    accrued: 15000,
    approved: 3000,
    pending: 1500,
    remaining: 10500,
    lastActivity: "2026-08-30",
    carryOver: false,
    unspentExpiry: "2026-12-31",
  },
  {
    programId: "PRG-2026-00570",
    name: "Brightside Seasonal Fund Q4 2026",
    customer: "Brightside Stores",
    period: "Oct 2026 to Dec 2026",
    accrued: 8000,
    approved: 0,
    pending: 2000,
    remaining: 6000,
    lastActivity: "2026-10-20",
    carryOver: false,
    unspentExpiry: "2026-12-31",
  },
  {
    programId: "PRG-2025-00702",
    name: "CEF Marketing Fund 2025",
    customer: "CEF",
    period: "Jan 2025 to Dec 2025",
    accrued: 45000,
    approved: 42000,
    pending: 0,
    remaining: 3000,
    lastActivity: "2026-02-18",
    carryOver: true,
    unspentExpiry: "2026-03-31",
  },
];

/** Accrued must equal Approved + Pending + Remaining; anything else is money unaccounted for. */
const imbalance = (r: Row) => r.accrued - r.approved - r.pending - r.remaining;
/** Share of the fund already used or committed. */
const utilisation = (r: Row) => (r.accrued ? ((r.approved + r.pending) / r.accrued) * 100 : 0);

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "customer",
    label: "Customer",
    get: (r) => r.customer,
    all: "All customers",
  },
  { kind: "select", key: "period", label: "Fund period", get: (r) => r.period, all: "All periods" },
  { kind: "range", key: "util", label: "Utilisation rate", get: utilisation, unit: "%" },
  {
    kind: "dateRange",
    key: "expiry",
    label: "Expiry date for unspent funds",
    get: (r) => r.unspentExpiry,
  },
];

const sum = (rows: Row[], k: "accrued" | "approved" | "pending" | "remaining") =>
  rows.reduce((n, r) => n + r[k], 0);

function MdfUtilizationPage() {
  /** Related fields share a column so every field fits the card without sideways scrolling. */
  const STACK: Record<string, string[]> = {
    name: ["customer", "programId"],
    period: ["last"],
    approved: ["pending"],
    expiry: ["carry"],
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "customer",
      header: "Customer",
      sort: (r) => r.customer,
      csv: (r) => r.customer,
      stackLabel: "Customer:",
      cell: (r) => r.customer,
    },
    {
      key: "programId",
      header: "Program ID",
      sort: (r) => r.programId,
      csv: (r) => r.programId,
      cell: (r) => <ProgramLink id={r.programId} />,
    },
    {
      key: "name",
      header: "MDF program name",
      className: "min-w-28 font-medium",
      sort: (r) => r.name,
      csv: (r) => r.name,
      cell: (r) => r.name,
    },
    {
      key: "period",
      header: "Fund period",
      className: "whitespace-nowrap",
      sort: (r) => r.period,
      csv: (r) => r.period,
      cell: (r) => r.period,
    },
    {
      key: "accrued",
      header: "Accrued",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.accrued,
      csv: (r) => r.accrued,
      cell: (r) => gbp(r.accrued),
    },
    {
      key: "approved",
      header: "Approved",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.approved,
      csv: (r) => r.approved,
      cell: (r) => gbp(r.approved),
    },
    {
      key: "pending",
      header: "Pending",
      align: "right",
      className: "tabular-nums whitespace-nowrap",
      sort: (r) => r.pending,
      csv: (r) => r.pending,
      stackLabel: "Pending",
      cell: (r) => gbp(r.pending),
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "right",
      sort: (r) => r.remaining,
      csv: (r) => r.remaining,
      cell: (r) => (
        <span className="inline-flex flex-col items-end gap-1">
          <span className="tabular-nums">{gbp(r.remaining)}</span>
          {imbalance(r) !== 0 && (
            <Flag tone="danger">Out of balance by {gbp(Math.abs(imbalance(r)))}</Flag>
          )}
        </span>
      ),
    },
    {
      key: "util",
      header: "Utilisation rate",
      align: "right",
      sort: utilisation,
      csv: (r) => Number(utilisation(r).toFixed(1)),
      cell: (r) => (
        <span
          className={`tabular-nums font-semibold ${utilisation(r) < 50 ? "text-warning-foreground" : "text-success"}`}
        >
          {utilisation(r).toFixed(0)}%
        </span>
      ),
    },
    {
      key: "last",
      header: "Last activity",
      className: "whitespace-nowrap",
      sort: (r) => r.lastActivity,
      csv: (r) => r.lastActivity,
      stackLabel: "Last activity",
      cell: (r) => fmtDate(r.lastActivity),
    },
    {
      key: "carry",
      header: "Carry-over",
      sort: (r) => (r.carryOver ? "Yes" : "No"),
      csv: (r) => (r.carryOver ? "Yes" : "No"),
      cell: (r) => (r.carryOver ? "Yes" : "No"),
      stackLabel: "Carry-over:",
    },
    {
      key: "expiry",
      header: "Unspent funds expire",
      sort: (r) => r.unspentExpiry,
      csv: (r) => r.unspentExpiry,
      cell: (r) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="whitespace-nowrap">{fmtDate(r.unspentExpiry)}</span>
          {daysUntil(r.unspentExpiry) < 0 && <Flag tone="neutral">Expired</Flag>}
          {daysUntil(r.unspentExpiry) >= 0 &&
            daysUntil(r.unspentExpiry) <= 90 &&
            r.remaining > 0 && <Flag tone="warning">{daysUntil(r.unspentExpiry)} days left</Flag>}
        </span>
      ),
    },
  ];

  return (
    <SpecReport
      title="MDF utilisation"
      subtitle="Market development fund balances per customer. Accrued must always equal approved + pending + remaining."
      rows={ROWS}
      rowKey={(r) => r.programId}
      noun="funds"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "util", dir: "desc" }}
      csvName="mdf-utilisation"
      kpis={(rows) => {
        const accrued = sum(rows, "accrued");
        const used = sum(rows, "approved") + sum(rows, "pending");
        const off = rows.filter((r) => imbalance(r) !== 0).length;
        return [
          { label: "Total accrued", value: gbp(accrued), tone: "navy" },
          {
            label: "Approved + pending",
            value: gbp(used),
            hint: `${accrued ? ((used / accrued) * 100).toFixed(0) : 0}% utilised overall`,
            tone: "success",
          },
          {
            label: "Remaining",
            value: gbp(sum(rows, "remaining")),
            hint: `${rows.filter((r) => utilisation(r) < 50).length} funds under 50% utilised`,
            tone: "warning",
          },
          { label: "Funds out of balance", value: `${off}`, tone: off ? "danger" : "success" },
        ];
      }}
      footer={(rows, span) => (
        <FootTotals
          label={`Totals (${rows.length} ${rows.length === 1 ? "fund" : "funds"})`}
          span={span}
          stack={STACK}
          totals={[
            { key: "accrued", value: gbp(sum(rows, "accrued")) },
            { key: "approved", value: gbp(sum(rows, "approved")) },
            { key: "pending", value: gbp(sum(rows, "pending")), stackLabel: "Pending" },
            { key: "remaining", value: gbp(sum(rows, "remaining")) },
          ]}
        />
      )}
    />
  );
}
