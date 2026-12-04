import { createFileRoute } from "@tanstack/react-router";
import { StatusPill, Tag } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { useMemo } from "react";
import { programName, gbp } from "@/lib/reports/data";
import { useRaisedDisputes, type RaisedDispute } from "@/lib/reports/session";

/** ISO date `n` days after `iso` (UTC, string in/out so server and client match). */
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const Route = createFileRoute("/reports/variance-analysis")({
  // Other reports link here pre-filtered: one variance (?id=VAR-00960) or a counterparty.
  validateSearch: (s: Record<string, unknown>): { id?: string; counterparty?: string } => ({
    id: typeof s.id === "string" ? s.id : undefined,
    counterparty: typeof s.counterparty === "string" ? s.counterparty : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Variance analysis · Rebate Ninja" },
      {
        name: "description",
        content:
          "Line-by-line investigation of claimed vs received rebate amounts that do not match.",
      },
    ],
  }),
  component: VarianceAnalysisPage,
});

type Category = "Rate dispute" | "Missing transaction" | "Partial payment" | "Clerical error";
type Resolution = "Pending" | "Recovered" | "Written off" | "Credit note issued";

type Variance = {
  id: string;
  claimId: string;
  programId: string;
  counterparty: string;
  claimed: number;
  received: number;
  category: Category;
  notes: string;
  raised: string;
  target: string;
  investigator: string;
  resolution: Resolution;
};

const VARIANCES: Variance[] = [
  {
    id: "VAR-00892",
    claimId: "CLM-00398",
    programId: "PRG-2026-00215",
    counterparty: "ABC Supplies",
    claimed: 10000,
    received: 9700,
    category: "Rate dispute",
    notes: "Supplier applied old rate of 2.5% instead of agreed 3.0%.",
    raised: "2026-07-10",
    target: "2026-07-24",
    investigator: "Sarah Jones",
    resolution: "Recovered",
  },
  {
    id: "VAR-00905",
    claimId: "CLM-00431",
    programId: "PRG-2026-00244",
    counterparty: "XYZ Ltd",
    claimed: 62300,
    received: 60100,
    category: "Missing transaction",
    notes: "Three June invoices (INV-88412 to 88414) missing from supplier's statement.",
    raised: "2026-08-18",
    target: "2026-09-01",
    investigator: "James Smith",
    resolution: "Credit note issued",
  },
  {
    id: "VAR-00911",
    claimId: "CLM-00488",
    programId: "PRG-2026-00244",
    counterparty: "XYZ Ltd",
    claimed: 7400,
    received: 7000,
    category: "Clerical error",
    notes: "Remittance keyed £7,000 against a £7,400 claim; supplier confirmed typo.",
    raised: "2026-10-14",
    target: "2026-10-28",
    investigator: "Priya Shah",
    resolution: "Pending",
  },
  {
    id: "VAR-00918",
    claimId: "CLM-00412",
    programId: "PRG-2026-00215",
    counterparty: "ABC Supplies",
    claimed: 45000,
    received: 44550,
    category: "Rate dispute",
    notes: "Tier 2 rate disputed for April; supplier says threshold reached in May.",
    raised: "2026-07-22",
    target: "2026-08-05",
    investigator: "Sarah Jones",
    resolution: "Written off",
  },
  {
    id: "VAR-00924",
    claimId: "CLM-00466",
    programId: "PRG-2025-00840",
    counterparty: "Orion Distribution",
    claimed: 17300,
    received: 12000,
    category: "Partial payment",
    notes: "Supplier paid first instalment only; balance promised after their month-end.",
    raised: "2026-10-02",
    target: "2026-10-30",
    investigator: "James Smith",
    resolution: "Pending",
  },
  {
    id: "VAR-00931",
    claimId: "CLM-00447",
    programId: "PRG-2026-00258",
    counterparty: "Delta Components",
    claimed: 19750,
    received: 18900,
    category: "Missing transaction",
    notes: "Returns credited twice in supplier's calculation (RMA-2291).",
    raised: "2026-10-08",
    target: "2026-10-22",
    investigator: "Priya Shah",
    resolution: "Pending",
  },
  {
    id: "VAR-00936",
    claimId: "CLM-00452",
    programId: "PRG-2026-00265",
    counterparty: "Kestrel Packaging",
    claimed: 11400,
    received: 11250,
    category: "Clerical error",
    notes: "Rounding on per-unit rebate applied per line instead of per invoice.",
    raised: "2026-09-15",
    target: "2026-09-29",
    investigator: "Sarah Jones",
    resolution: "Recovered",
  },
  {
    id: "VAR-00940",
    claimId: "CLM-00478",
    programId: "PRG-2026-00278",
    counterparty: "ABC Supplies",
    claimed: 8800,
    received: 6600,
    category: "Rate dispute",
    notes: "Growth kicker disputed: supplier measures growth on net, contract says gross.",
    raised: "2026-10-19",
    target: "2026-11-02",
    investigator: "James Smith",
    resolution: "Pending",
  },
  {
    id: "VAR-00944",
    claimId: "CLM-00503",
    programId: "PRG-2026-00215",
    counterparty: "ABC Supplies",
    claimed: 48200,
    received: 47900,
    category: "Partial payment",
    notes: "£300 withheld pending proof of delivery for two September orders.",
    raised: "2026-10-24",
    target: "2026-11-07",
    investigator: "Sarah Jones",
    resolution: "Pending",
  },
];

type Row = Variance & { amount: number; pct: number };
const ROWS: Row[] = VARIANCES.map((v) => {
  const amount = v.received - v.claimed;
  return { ...v, amount, pct: (Math.abs(amount) / v.claimed) * 100 };
});

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "category",
    label: "Variance category",
    get: (r) => r.category,
    all: "All categories",
    options: ["Rate dispute", "Missing transaction", "Partial payment", "Clerical error"],
  },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All counterparties",
  },
  {
    kind: "select",
    key: "resolution",
    label: "Final resolution",
    get: (r) => r.resolution,
    all: "All",
  },
  {
    kind: "select",
    key: "investigator",
    label: "Assigned investigator",
    get: (r) => r.investigator,
    all: "All investigators",
  },
  {
    kind: "text",
    key: "id",
    label: "Variance ID",
    get: (r) => r.id,
    placeholder: "e.g. VAR-00892",
  },
  {
    kind: "text",
    key: "claim",
    label: "Claim ID",
    get: (r) => r.claimId,
    placeholder: "e.g. CLM-00412",
  },
  { kind: "text", key: "program", label: "Program name", get: (r) => programName(r.programId) },
  {
    kind: "range",
    key: "amount",
    label: "Variance amount",
    get: (r) => Math.abs(r.amount),
    unit: "£",
  },
  { kind: "range", key: "pct", label: "Variance percentage", get: (r) => r.pct, unit: "%" },
  { kind: "dateRange", key: "raised", label: "Dispute raised date", get: (r) => r.raised },
];

/** A dispute raised from Supplier earned vs received, shown here until it is investigated. */
const fromRaised = (d: RaisedDispute): Row => {
  const amount = d.received - d.claimed;
  return {
    id: d.id,
    claimId: "Not assigned",
    programId: d.programId,
    counterparty: d.counterparty,
    claimed: d.claimed,
    received: d.received,
    category: d.category,
    notes: `Raised from Supplier earned vs received for ${d.period}. Add root cause once investigated.`,
    raised: d.raised,
    target: addDays(d.raised, 14),
    investigator: d.investigator,
    resolution: "Pending",
    amount,
    pct: d.claimed ? (Math.abs(amount) / d.claimed) * 100 : 0,
  };
};

function VarianceAnalysisPage() {
  const search = Route.useSearch();
  const raised = useRaisedDisputes();
  const rows = useMemo(() => [...raised.map(fromRaised), ...ROWS], [raised]);
  const columns: ReportColumn<Row>[] = [
    {
      key: "id",
      header: "Variance ID",
      className: "font-mono whitespace-nowrap",
      sort: (r) => r.id,
      csv: (r) => r.id,
      cell: (r) => r.id,
    },
    {
      key: "claim",
      header: "Claim ID",
      className: "font-mono whitespace-nowrap",
      sort: (r) => r.claimId,
      csv: (r) => r.claimId,
      cell: (r) => r.claimId,
    },
    {
      key: "program",
      header: "Program name",
      className: "min-w-48",
      sort: (r) => programName(r.programId),
      csv: (r) => programName(r.programId),
      cell: (r) => <ProgramLink id={r.programId}>{programName(r.programId)}</ProgramLink>,
    },
    {
      key: "counterparty",
      header: "Counterparty",
      sort: (r) => r.counterparty,
      csv: (r) => r.counterparty,
      cell: (r) => r.counterparty,
    },
    {
      key: "claimed",
      header: "Claimed",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.claimed,
      csv: (r) => r.claimed,
      cell: (r) => gbp(r.claimed),
    },
    {
      key: "received",
      header: "Received",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.received,
      csv: (r) => r.received,
      cell: (r) => gbp(r.received),
    },
    {
      key: "amount",
      header: "Variance",
      align: "right",
      className: "tabular-nums font-semibold text-destructive",
      sort: (r) => Math.abs(r.amount),
      csv: (r) => r.amount,
      cell: (r) => gbp(r.amount),
    },
    {
      key: "pct",
      header: "Variance %",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.pct,
      csv: (r) => r.pct.toFixed(2),
      cell: (r) => `${r.pct.toFixed(2)}%`,
    },
    {
      key: "category",
      header: "Category",
      sort: (r) => r.category,
      csv: (r) => r.category,
      cell: (r) => <Tag>{r.category}</Tag>,
    },
    {
      key: "notes",
      header: "Root cause notes",
      className: "w-72 min-w-64 whitespace-normal",
      sort: (r) => r.notes,
      csv: (r) => r.notes,
      cell: (r) => r.notes,
    },
    {
      key: "raised",
      header: "Dispute raised",
      className: "whitespace-nowrap",
      sort: (r) => r.raised,
      csv: (r) => r.raised,
      cell: (r) => fmtDate(r.raised),
    },
    {
      key: "target",
      header: "Resolution target",
      className: "whitespace-nowrap",
      sort: (r) => r.target,
      csv: (r) => r.target,
      cell: (r) => fmtDate(r.target),
    },
    {
      key: "investigator",
      header: "Assigned investigator",
      sort: (r) => r.investigator,
      csv: (r) => r.investigator,
      cell: (r) => r.investigator,
    },
    {
      key: "resolution",
      header: "Final resolution",
      sort: (r) => r.resolution,
      csv: (r) => r.resolution,
      cell: (r) => (
        <StatusPill
          status={r.resolution}
          label={r.resolution}
          tone={
            r.resolution === "Pending"
              ? "warning"
              : r.resolution === "Written off"
                ? "neutral"
                : "success"
          }
        />
      ),
    },
  ];

  return (
    <SpecReport
      title="Variance analysis"
      subtitle="Why claimed and received amounts differ: rate disputes, missing transactions, partial payments or clerical errors."
      rows={rows}
      rowKey={(r) => r.id}
      noun="variances"
      columns={columns}
      filters={FILTERS}
      initialFilters={
        search.id || search.counterparty
          ? {
              ...(search.id ? { id: search.id } : {}),
              ...(search.counterparty ? { counterparty: search.counterparty } : {}),
            }
          : undefined
      }
      defaultSort={{ key: "raised", dir: "desc" }}
      csvName="variance-analysis"
      kpis={(rows) => {
        const pending = rows.filter((r) => r.resolution === "Pending");
        const byCat = new Map<string, number>();
        rows.forEach((r) =>
          byCat.set(r.category, (byCat.get(r.category) ?? 0) + Math.abs(r.amount)),
        );
        const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
        return [
          { label: "Variances", value: `${rows.length}` },
          {
            label: "Total variance",
            value: gbp(-rows.reduce((n, r) => n + Math.abs(r.amount), 0)),
            tone: "danger",
          },
          {
            label: "Pending resolution",
            value: `${pending.length}`,
            hint: gbp(-pending.reduce((n, r) => n + Math.abs(r.amount), 0)),
            tone: "warning",
          },
          {
            label: "Largest category",
            value: top ? top[0] : "None",
            hint: top ? gbp(-top[1]) : undefined,
            tone: "navy",
          },
        ];
      }}
    />
  );
}
