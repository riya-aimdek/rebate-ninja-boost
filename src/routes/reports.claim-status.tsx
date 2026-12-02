import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Megaphone } from "lucide-react";
import { Btn, Flag, StatusPill, notifySuccess, type Tone } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import { programName, daysSince, gbp } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/claim-status")({
  head: () => ({
    meta: [
      { title: "Claim status · Rebate Ninja" },
      {
        name: "description",
        content:
          "Track every supplier rebate claim from submission through payment and reconciliation.",
      },
    ],
  }),
  component: ClaimStatusPage,
});

const STAGES = ["Submitted", "Acknowledged", "Approved", "Payment received", "Reconciled"] as const;
type Stage = (typeof STAGES)[number];
const STAGE_TONE: Record<Stage, Tone> = {
  Submitted: "info",
  Acknowledged: "warning",
  Approved: "brand",
  "Payment received": "success",
  Reconciled: "neutral",
};

type Claim = {
  id: string;
  programId: string;
  counterparty: string;
  type: "Rebate" | "Growth" | "MDF";
  period: string;
  amount: number;
  submitted: string;
  acknowledged: string | null;
  approved: string | null;
  paid: string | null;
  reconciled: string | null;
};

const CLAIMS: Claim[] = [
  {
    id: "CLM-00412",
    programId: "PRG-2026-00215",
    counterparty: "ABC Supplies",
    type: "Rebate",
    period: "Q2 2026",
    amount: 45000,
    submitted: "2026-07-01",
    acknowledged: "2026-07-05",
    approved: "2026-07-10",
    paid: "2026-07-20",
    reconciled: "2026-07-24",
  },
  {
    id: "CLM-00431",
    programId: "PRG-2026-00244",
    counterparty: "XYZ Ltd",
    type: "Rebate",
    period: "Q2 2026",
    amount: 62300,
    submitted: "2026-07-03",
    acknowledged: "2026-07-09",
    approved: "2026-07-22",
    paid: "2026-08-14",
    reconciled: null,
  },
  {
    id: "CLM-00447",
    programId: "PRG-2026-00258",
    counterparty: "Delta Components",
    type: "Rebate",
    period: "Q2 2026",
    amount: 19750,
    submitted: "2026-07-06",
    acknowledged: "2026-07-14",
    approved: "2026-08-04",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00452",
    programId: "PRG-2026-00265",
    counterparty: "Kestrel Packaging",
    type: "Growth",
    period: "Q2 2026",
    amount: 11400,
    submitted: "2026-07-08",
    acknowledged: "2026-07-15",
    approved: "2026-08-12",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00466",
    programId: "PRG-2025-00840",
    counterparty: "Orion Distribution",
    type: "Rebate",
    period: "Final 2025/26",
    amount: 17300,
    submitted: "2026-08-05",
    acknowledged: "2026-08-11",
    approved: "2026-09-02",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00478",
    programId: "PRG-2026-00278",
    counterparty: "ABC Supplies",
    type: "Growth",
    period: "H1 2026",
    amount: 8800,
    submitted: "2026-08-20",
    acknowledged: "2026-08-27",
    approved: "2026-09-21",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00503",
    programId: "PRG-2026-00215",
    counterparty: "ABC Supplies",
    type: "Rebate",
    period: "Q3 2026",
    amount: 48200,
    submitted: "2026-10-01",
    acknowledged: "2026-10-06",
    approved: "2026-10-16",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00507",
    programId: "PRG-2026-00244",
    counterparty: "XYZ Ltd",
    type: "Rebate",
    period: "Q3 2026",
    amount: 58900,
    submitted: "2026-10-02",
    acknowledged: "2026-10-09",
    approved: null,
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00512",
    programId: "PRG-2026-00258",
    counterparty: "Delta Components",
    type: "Rebate",
    period: "Q3 2026",
    amount: 21350,
    submitted: "2026-10-05",
    acknowledged: null,
    approved: null,
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00515",
    programId: "PRG-2026-00265",
    counterparty: "Kestrel Packaging",
    type: "Growth",
    period: "Q3 2026",
    amount: 9600,
    submitted: "2026-10-07",
    acknowledged: "2026-10-13",
    approved: "2026-10-27",
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00521",
    programId: "PRG-2026-00278",
    counterparty: "ABC Supplies",
    type: "Growth",
    period: "Q3 2026",
    amount: 6500,
    submitted: "2026-10-20",
    acknowledged: null,
    approved: null,
    paid: null,
    reconciled: null,
  },
  {
    id: "CLM-00488",
    programId: "PRG-2026-00244",
    counterparty: "XYZ Ltd",
    type: "Rebate",
    period: "Q2 2026 adjustment",
    amount: 7400,
    submitted: "2026-08-28",
    acknowledged: "2026-09-04",
    approved: "2026-09-08",
    paid: "2026-10-12",
    reconciled: null,
  },
];

type Row = Claim & { status: Stage; since: string; days: number; overdue: boolean };

const ROWS: Row[] = CLAIMS.map((c) => {
  const stages: Array<[Stage, string | null]> = [
    ["Submitted", c.submitted],
    ["Acknowledged", c.acknowledged],
    ["Approved", c.approved],
    ["Payment received", c.paid],
    ["Reconciled", c.reconciled],
  ];
  const [status, since] = stages.filter(([, d]) => d).pop() as [Stage, string];
  const days = daysSince(since);
  // Closed stages don't age; anything still open for 30+ days needs chasing.
  const overdue = status !== "Reconciled" && days >= 30;
  return { ...c, status, since, days, overdue };
});

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "status",
    label: "Current status",
    get: (r) => r.status,
    all: "All statuses",
    options: [...STAGES],
  },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All suppliers",
  },
  {
    kind: "select",
    key: "type",
    label: "Claim type",
    get: (r) => r.type,
    all: "All types",
    options: ["Rebate", "Growth", "MDF"],
  },
  { kind: "range", key: "days", label: "Days in status", get: (r) => r.days, unit: "days" },
  { kind: "range", key: "amount", label: "Claim amount", get: (r) => r.amount, unit: "£" },
];

/** Labelled stage date, e.g. "Approved 8 Sep 2026" or "Approved: not yet". */
const date = (d: string | null) =>
  d ? fmtDate(d) : <span className="text-muted-foreground">Not yet</span>;

/** Related fields merge (in this order, most natural first) only while the table is wider than its card. */
const STACK: Record<string, string[]> = {
  programName: ["program", "counterparty"],
  submitted: ["acknowledged", "approved", "paid"],
  id: ["type", "period"],
  status: ["days"],
};

function ClaimStatusPage() {
  // Overdue claims escalated from this report (finance chases the supplier or the payment run).
  const [escalated, setEscalated] = useState<string[]>([]);
  const escalate = (r: Row) => {
    setEscalated((cur) => [...cur, r.id]);
    notifySuccess(
      "Claim escalated",
      `${r.id} (${r.counterparty}, ${gbp(r.amount)}) was escalated to Finance`,
    );
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "id",
      header: "Claim ID",
      className: "font-mono whitespace-nowrap",
      sort: (r) => r.id,
      csv: (r) => r.id,
      cell: (r) => r.id,
    },
    {
      key: "program",
      header: "Program ID",
      sort: (r) => r.programId,
      csv: (r) => r.programId,
      cell: (r) => <ProgramLink id={r.programId} />,
    },
    {
      key: "programName",
      header: "Program name",
      className: "min-w-28",
      sort: (r) => programName(r.programId),
      csv: (r) => programName(r.programId),
      cell: (r) => programName(r.programId),
    },
    {
      key: "counterparty",
      header: "Counterparty",
      sort: (r) => r.counterparty,
      csv: (r) => r.counterparty,
      cell: (r) => r.counterparty,
    },
    {
      key: "type",
      header: "Claim type",
      sort: (r) => r.type,
      csv: (r) => r.type,
      stackLabel: "Type:",
      cell: (r) => r.type,
    },
    {
      key: "period",
      header: "Claim period",
      className: "whitespace-nowrap",
      sort: (r) => r.period,
      csv: (r) => r.period,
      stackLabel: "Period:",
      cell: (r) => r.period,
    },
    {
      key: "amount",
      header: "Claimed amount",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.amount,
      csv: (r) => r.amount,
      cell: (r) => gbp(r.amount),
    },
    {
      key: "submitted",
      header: "Submitted",
      className: "whitespace-nowrap",
      sort: (r) => r.submitted,
      csv: (r) => r.submitted,
      cell: (r) => date(r.submitted),
    },
    {
      key: "acknowledged",
      header: "Acknowledged",
      className: "whitespace-nowrap",
      sort: (r) => r.acknowledged,
      csv: (r) => r.acknowledged,
      stackLabel: "Acknowledged:",
      cell: (r) => date(r.acknowledged),
    },
    {
      key: "approved",
      header: "Approved",
      className: "whitespace-nowrap",
      sort: (r) => r.approved,
      csv: (r) => r.approved,
      stackLabel: "Approved:",
      cell: (r) => date(r.approved),
    },
    {
      key: "paid",
      header: "Payment date",
      className: "whitespace-nowrap",
      sort: (r) => r.paid,
      csv: (r) => r.paid,
      stackLabel: "Paid:",
      cell: (r) => date(r.paid),
    },
    {
      key: "status",
      header: "Current status",
      sort: (r) => STAGES.indexOf(r.status),
      csv: (r) => r.status,
      cell: (r) => <StatusPill status={r.status} label={r.status} tone={STAGE_TONE[r.status]} />,
    },
    {
      key: "days",
      header: "Days in status",
      align: "right",
      stackLabel: "In status for",
      sort: (r) => (r.status === "Reconciled" ? -1 : r.days),
      csv: (r) => (r.status === "Reconciled" ? "" : r.days),
      cell: (r) =>
        r.status === "Reconciled" ? null : r.overdue ? (
          <Flag tone="danger">{r.days} days · overdue</Flag>
        ) : (
          <span className="tabular-nums">
            {r.days} {r.days === 1 ? "day" : "days"}
          </span>
        ),
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      cell: (r) => {
        if (!r.overdue) return null;
        const done = escalated.includes(r.id);
        return (
          <Btn
            variant="outline"
            size="sm"
            icon={done ? Check : Megaphone}
            onClick={() => escalate(r)}
            disabled={done}
            aria-label={done ? `${r.id} escalated` : `Escalate overdue claim ${r.id}`}
          >
            {done ? "Escalated" : "Escalate"}
          </Btn>
        );
      },
    },
  ];

  return (
    <SpecReport
      title="Claim status"
      subtitle="Where every supplier rebate claim sits: submitted, acknowledged, approved, paid or reconciled."
      rows={ROWS}
      rowKey={(r) => r.id}
      noun="claims"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "days", dir: "desc" }}
      csvName="claim-status"
      footer={(shown, span) => (
        <tr>
          <FootLabel colSpan={span("amount")}>
            Total ({shown.length} {shown.length === 1 ? "claim" : "claims"})
          </FootLabel>
          <FootCell>{gbp(shown.reduce((n, r) => n + r.amount, 0))}</FootCell>
          {/* span("") is the visible column count: fill every column after the amount. */}
          <FootCell colSpan={span("") - span("amount") - 1} />
        </tr>
      )}
      kpis={(rows) => {
        const approved = rows.filter((r) => r.status === "Approved");
        const open = rows.filter((r) => r.status !== "Reconciled");
        return [
          {
            label: "Open claims",
            value: `${open.length}`,
            hint: gbp(open.reduce((n, r) => n + r.amount, 0)),
          },
          {
            label: "Approved, awaiting payment",
            value: `${approved.length}`,
            hint: gbp(approved.reduce((n, r) => n + r.amount, 0)),
            tone: "warning",
          },
          {
            label: "Overdue (30+ days)",
            value: `${rows.filter((r) => r.overdue).length}`,
            tone: "danger",
          },
          {
            label: "Reconciled",
            value: `${rows.filter((r) => r.status === "Reconciled").length}`,
            tone: "success",
          },
        ];
      }}
    />
  );
}
