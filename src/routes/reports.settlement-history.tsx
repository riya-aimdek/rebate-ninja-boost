import { Link, createFileRoute } from "@tanstack/react-router";
import { FootTotals } from "@/components/reports/FootTotals";
import { useState } from "react";
import { BellRing, Check } from "lucide-react";
import { Btn, StatusPill, notifySuccess, type Tone } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { TODAY, programById, programName, gbp } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/settlement-history")({
  head: () => ({
    meta: [
      { title: "Settlement history · Rebate Ninja" },
      {
        name: "description",
        content:
          "Audit trail of every rebate settlement: amounts, payment, approval and GL posting.",
      },
    ],
  }),
  component: SettlementHistoryPage,
});

type Approval = "Approved" | "Pending" | "Disputed";
const APPROVAL_TONE: Record<Approval, Tone> = {
  Approved: "success",
  Pending: "warning",
  Disputed: "danger",
};
type Method = "Cheque" | "Credit note";

type Row = {
  id: string;
  programId: string;
  gross: number;
  /** Interim accruals already paid out, deducted from the gross (stored as a positive amount). */
  interim: number;
  period: string;
  paymentDate: string;
  method: Method;
  approval: Approval;
  /** GL journal reference; null until the settlement posts. */
  glRef: string | null;
  /** Who the approval is waiting on (pending settlements only). */
  approver?: string;
};

const ROWS: Row[] = [
  {
    id: "SET-2026-00412-01",
    programId: "PRG-2026-00412",
    gross: 31000,
    interim: 0,
    period: "Q1 2026 (Jan to Mar)",
    paymentDate: "2026-07-09",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0812",
  },
  {
    id: "SET-2026-00412-02",
    programId: "PRG-2026-00412",
    gross: 125000,
    interim: 80000,
    period: "Q3 2026 (Jul to Sep)",
    paymentDate: "2026-10-31",
    method: "Cheque",
    approval: "Pending",
    glRef: null,
    approver: "James Smith (Finance Manager)",
  },
  {
    id: "SET-2026-00611-01",
    programId: "PRG-2026-00611",
    gross: 20900,
    interim: 10000,
    period: "H1 2026 (Feb to Jul)",
    paymentDate: "2026-08-31",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0866",
  },
  {
    id: "SET-2026-00520-01",
    programId: "PRG-2026-00520",
    gross: 10000,
    interim: 0,
    period: "Q3 2026 (Jul to Sep)",
    paymentDate: "2026-09-30",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0884",
  },
  {
    id: "SET-2026-00330-01",
    programId: "PRG-2026-00330",
    gross: 20000,
    interim: 0,
    period: "H1 2026 (Jan to Jun)",
    paymentDate: "2026-09-15",
    method: "Cheque",
    approval: "Approved",
    glRef: "JRN-SET-0879",
  },
  {
    id: "SET-2025-00991-01",
    programId: "PRG-2025-00991",
    gross: 14000,
    interim: 0,
    period: "H2 2025 (Jun to Dec)",
    paymentDate: "2026-05-30",
    method: "Cheque",
    approval: "Approved",
    glRef: "JRN-SET-0790",
  },
  {
    id: "SET-2025-00877-01",
    programId: "PRG-2025-00877",
    gross: 12000,
    interim: 0,
    period: "H1 FY 2026 (Oct to Mar)",
    paymentDate: "2026-04-30",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0771",
  },
  {
    id: "SET-2025-00877-02",
    programId: "PRG-2025-00877",
    gross: 22600,
    interim: 12000,
    period: "FY 2026 final (Oct to Sep)",
    paymentDate: "2026-10-25",
    method: "Cheque",
    approval: "Disputed",
    glRef: null,
  },
  {
    id: "SET-2025-00812-01",
    programId: "PRG-2025-00812",
    gross: 36900,
    interim: 27600,
    period: "FY 2025 final (Jan to Dec)",
    paymentDate: "2026-02-15",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0702",
  },
  {
    id: "SET-2026-00215-01",
    programId: "PRG-2026-00215",
    gross: 9700,
    interim: 0,
    period: "Q1 2026 (Jan to Mar)",
    paymentDate: "2026-05-20",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0805",
  },
  {
    id: "SET-2026-00215-02",
    programId: "PRG-2026-00215",
    gross: 22500,
    interim: 0,
    period: "Q2 2026 (Apr to Jun)",
    paymentDate: "2026-07-20",
    method: "Credit note",
    approval: "Approved",
    glRef: "JRN-SET-0851",
  },
  {
    id: "SET-2026-00244-01",
    programId: "PRG-2026-00244",
    gross: 15050,
    interim: 0,
    period: "Q1 2026 (Jan to Mar)",
    paymentDate: "2026-05-12",
    method: "Cheque",
    approval: "Approved",
    glRef: "JRN-SET-0802",
  },
  {
    id: "SET-2026-00244-02",
    programId: "PRG-2026-00244",
    gross: 15960,
    interim: 0,
    period: "Q2 2026 (Apr to Jun)",
    paymentDate: "2026-08-14",
    method: "Cheque",
    approval: "Disputed",
    glRef: "JRN-SET-0870",
  },
  {
    id: "SET-2026-00258-01",
    programId: "PRG-2026-00258",
    gross: 6400,
    interim: 0,
    period: "Q2 2026 (Apr to Jun)",
    paymentDate: "2026-07-31",
    method: "Cheque",
    approval: "Approved",
    glRef: "JRN-SET-0859",
  },
];

const counterpartyOf = (r: Row) => programById(r.programId)?.counterparty ?? "Not set";
const typeOf = (r: Row) =>
  programById(r.programId)?.direction === "Supplier" ? "Supplier receipt" : "Customer payment";
const net = (r: Row) => r.gross - r.interim;
const glPosted = (r: Row) => (r.glRef ? "Yes" : "No");

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: counterpartyOf,
    all: "All counterparties",
  },
  { kind: "dateRange", key: "date", label: "Settlement date", get: (r) => r.paymentDate },
  {
    kind: "select",
    key: "gl",
    label: "GL posted",
    get: glPosted,
    all: "Posted or not",
    options: ["Yes", "No"],
  },
  {
    kind: "text",
    key: "program",
    label: "Program ID",
    get: (r) => r.programId,
    placeholder: "e.g. PRG-2026-00412",
  },
  {
    kind: "select",
    key: "method",
    label: "Payment method",
    get: (r) => r.method,
    all: "All methods",
    options: ["Cheque", "Credit note"],
  },
  { kind: "range", key: "net", label: "Net settlement amount", unit: "£", get: net },
];

const BASE_COLUMNS: ReportColumn<Row>[] = [
  {
    key: "id",
    header: "Settlement ID",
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
    key: "name",
    header: "Program name",
    className: "min-w-48",
    sort: (r) => programName(r.programId),
    csv: (r) => programName(r.programId),
    cell: (r) => programName(r.programId),
  },
  {
    key: "counterparty",
    header: "Counterparty",
    sort: counterpartyOf,
    csv: counterpartyOf,
    cell: counterpartyOf,
  },
  {
    key: "type",
    header: "Settlement type",
    sort: typeOf,
    csv: typeOf,
    cell: typeOf,
  },
  {
    key: "gross",
    header: "Gross amount",
    align: "right",
    className: "tabular-nums whitespace-nowrap",
    sort: (r) => r.gross,
    csv: (r) => r.gross,
    cell: (r) => gbp(r.gross),
  },
  {
    key: "interim",
    header: "Interim accruals deducted",
    align: "right",
    sort: (r) => r.interim,
    csv: (r) => -r.interim,
    cell: (r) => <span className="tabular-nums whitespace-nowrap">{gbp(-r.interim)}</span>,
  },
  {
    key: "net",
    header: "Net settlement",
    align: "right",
    className: "tabular-nums font-semibold whitespace-nowrap",
    sort: net,
    csv: net,
    cell: (r) => gbp(net(r)),
  },
  {
    key: "period",
    header: "Settlement period",
    sort: (r) => r.period,
    csv: (r) => r.period,
    cell: (r) => r.period,
  },
  {
    key: "date",
    header: "Payment date",
    className: "whitespace-nowrap",
    sort: (r) => r.paymentDate,
    csv: (r) => r.paymentDate,
    cell: (r) => (
      <>
        {fmtDate(r.paymentDate)}
        {r.paymentDate > TODAY && (
          <span className="block text-xs text-muted-foreground">Scheduled</span>
        )}
      </>
    ),
  },
  {
    key: "method",
    header: "Payment method",
    sort: (r) => r.method,
    csv: (r) => r.method,
    cell: (r) => r.method,
  },
  {
    key: "approval",
    header: "Approval status",
    sort: (r) => r.approval,
    csv: (r) => r.approval,
    cell: (r) => <StatusPill status={r.approval} tone={APPROVAL_TONE[r.approval]} />,
  },
  {
    key: "gl",
    header: "GL reference",
    className: "whitespace-nowrap",
    sort: (r) => r.glRef,
    csv: (r) => r.glRef,
    cell: (r) => (r.glRef ? <span className="font-mono">{r.glRef}</span> : null),
  },
];

const sumOf = (rows: Row[], f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0);

function SettlementHistoryPage() {
  // Settlements whose approver has been chased from this report.
  const [reminded, setReminded] = useState<string[]>([]);

  const remind = (r: Row) => {
    setReminded((cur) => [...cur, r.id]);
    notifySuccess(
      "Reminder sent",
      `${r.approver ?? "The approver"} was reminded to approve ${r.id}`,
    );
  };

  const columns: ReportColumn<Row>[] = [
    ...BASE_COLUMNS,
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      cell: (r) => {
        if (r.approval === "Pending") {
          const sent = reminded.includes(r.id);
          return (
            <div className="flex flex-col items-start gap-1">
              <Btn
                variant="outline"
                size="sm"
                icon={sent ? Check : BellRing}
                onClick={() => remind(r)}
                disabled={sent}
                aria-label={
                  sent ? `Reminder sent for ${r.id}` : `Send approval reminder for ${r.id}`
                }
              >
                {sent ? "Reminder sent" : "Send reminder"}
              </Btn>
              {r.approver && (
                <span className="text-xs text-muted-foreground max-w-40 whitespace-normal">
                  Waiting on {r.approver}
                </span>
              )}
            </div>
          );
        }
        if (r.approval === "Disputed") {
          // Supplier receipts are investigated in Variance analysis (opened on that supplier);
          // customer payment disputes are handled with the customer, so there is nothing to open.
          return typeOf(r) === "Supplier receipt" ? (
            <Link
              to="/reports/variance-analysis"
              search={{ counterparty: counterpartyOf(r) }}
              className="inline-flex items-center text-sm font-medium text-brand-strong hover:underline whitespace-nowrap"
              aria-label={`View variances for ${counterpartyOf(r)}`}
            >
              View variance
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground max-w-40 whitespace-normal">
              Disputed by {counterpartyOf(r)}
            </span>
          );
        }
        return null;
      },
    },
  ];

  return (
    <SpecReport
      title="Settlement history"
      subtitle="Every rebate settlement (calculated, approved, paid, disputed and resolved) for reconciliation and audit."
      rows={ROWS}
      rowKey={(r) => r.id}
      noun="settlements"
      columns={columns}
      filters={FILTERS}
      defaultSort={{ key: "date", dir: "desc" }}
      csvName="settlement-history"
      footer={(shown, span) => (
        <FootTotals
          label={`Total (${shown.length} ${shown.length === 1 ? "settlement" : "settlements"})`}
          span={span}
          totals={[
            { key: "gross", value: gbp(sumOf(shown, (r) => r.gross)) },
            {
              key: "interim",
              value: gbp(-sumOf(shown, (r) => r.interim)),
            },
            { key: "net", value: gbp(sumOf(shown, net)) },
          ]}
        />
      )}
      kpis={(shown) => {
        const approved = shown.filter((r) => r.approval === "Approved");
        const pending = shown.filter((r) => r.approval === "Pending");
        const disputed = shown.filter((r) => r.approval === "Disputed");
        const notPosted = shown.filter((r) => !r.glRef).length;
        return [
          {
            label: "Net settled (approved)",
            value: gbp(approved.reduce((n, r) => n + net(r), 0)),
            tone: "success",
          },
          {
            label: "Pending approval",
            value: gbp(pending.reduce((n, r) => n + net(r), 0)),
            tone: "warning",
            hint: `${pending.length} ${pending.length === 1 ? "settlement" : "settlements"}`,
          },
          {
            label: "Disputed",
            value: `${disputed.length}`,
            tone: disputed.length ? "danger" : "success",
            hint: disputed.length ? gbp(disputed.reduce((n, r) => n + net(r), 0)) : undefined,
          },
          {
            label: "Not posted to GL",
            value: `${notPosted}`,
            tone: notPosted ? "warning" : "success",
            to: "/reports/gl-journal-posting",
            linkLabel: "Journals",
          },
        ];
      }}
    />
  );
}
