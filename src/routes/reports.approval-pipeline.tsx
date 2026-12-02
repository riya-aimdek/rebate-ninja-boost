import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Check, Send } from "lucide-react";
import { useState } from "react";
import { Btn, ConfirmDialog, Flag, StatusPill, notifySuccess } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { TODAY, programName } from "@/lib/reports/data";
import { daysBetween } from "@/lib/pricing/csv";

export const Route = createFileRoute("/reports/approval-pipeline")({
  head: () => ({
    meta: [
      { title: "Program approval pipeline · Rebate Ninja" },
      {
        name: "description",
        content:
          "Programs moving through approval: current step, approver, time in step and overdue approvals.",
      },
    ],
  }),
  component: ApprovalPipelinePage,
});

type Level = "Commercial" | "Credit" | "Finance";
type Row = {
  ref: string;
  programId: string;
  submittedBy: string;
  submitted: string;
  level: Level;
  approver: string;
  status: "Pending" | "Approved" | "Rejected";
  /** When the program reached its current step. */
  stepSince: string;
  /** When the current step was decided (approved / rejected). */
  decided: string | null;
  rejection: string | null;
};

const ROWS: Row[] = [
  {
    ref: "APR-0231",
    programId: "PRG-2026-00731",
    submittedBy: "Marcus Lee",
    submitted: "2026-10-24",
    level: "Credit",
    approver: "James Smith",
    status: "Pending",
    stepSince: "2026-10-24",
    decided: null,
    rejection: null,
  },
  {
    ref: "APR-0229",
    programId: "PRG-2026-00744",
    submittedBy: "Priya Shah",
    submitted: "2026-10-22",
    level: "Finance",
    approver: "Anita Rao",
    status: "Pending",
    stepSince: "2026-10-27",
    decided: null,
    rejection: null,
  },
  {
    ref: "APR-0224",
    programId: "PRG-2026-01402",
    submittedBy: "Sarah Jones",
    submitted: "2026-10-12",
    level: "Commercial",
    approver: "Tom Bradley",
    status: "Pending",
    stepSince: "2026-10-12",
    decided: null,
    rejection: null,
  },
  {
    ref: "APR-0230",
    programId: "PRG-2026-00244",
    submittedBy: "James Smith",
    submitted: "2026-10-21",
    level: "Credit",
    approver: "Daniel Hughes",
    status: "Pending",
    stepSince: "2026-10-23",
    decided: null,
    rejection: null,
  },
  {
    ref: "APR-0233",
    programId: "PRG-2026-00278",
    submittedBy: "James Smith",
    submitted: "2026-10-28",
    level: "Commercial",
    approver: "Tom Bradley",
    status: "Pending",
    stepSince: "2026-10-28",
    decided: null,
    rejection: null,
  },
  {
    ref: "APR-0227",
    programId: "PRG-2026-00752",
    submittedBy: "James Smith",
    submitted: "2026-10-15",
    level: "Finance",
    approver: "Anita Rao",
    status: "Rejected",
    stepSince: "2026-10-18",
    decided: "2026-10-23",
    rejection: "MDF budget exceeds annual cap",
  },
  {
    ref: "APR-0232",
    programId: "PRG-2026-00611",
    submittedBy: "Marcus Lee",
    submitted: "2026-10-23",
    level: "Credit",
    approver: "James Smith",
    status: "Rejected",
    stepSince: "2026-10-23",
    decided: "2026-10-26",
    rejection: "Rate exceeds authority limit",
  },
  {
    ref: "APR-0219",
    programId: "PRG-2026-00799",
    submittedBy: "Marcus Lee",
    submitted: "2026-09-25",
    level: "Finance",
    approver: "Anita Rao",
    status: "Approved",
    stepSince: "2026-09-27",
    decided: "2026-09-29",
    rejection: null,
  },
  {
    ref: "APR-0220",
    programId: "PRG-2026-00520",
    submittedBy: "Marcus Lee",
    submitted: "2026-09-24",
    level: "Finance",
    approver: "Anita Rao",
    status: "Approved",
    stepSince: "2026-09-28",
    decided: "2026-09-30",
    rejection: null,
  },
];

const LEVEL_ORDER: Record<Level, number> = { Commercial: 1, Credit: 2, Finance: 3 };
/** Pending approvals older than this are overdue. */
const OVERDUE_DAYS = 3;

const daysInStep = (r: Row) => daysBetween(r.stepSince, r.decided ?? TODAY);
const isOverdue = (r: Row) => r.status === "Pending" && daysInStep(r) > OVERDUE_DAYS;

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "level",
    label: "Current approval level",
    get: (r) => r.level,
    all: "All levels",
    options: ["Commercial", "Credit", "Finance"],
  },
  {
    kind: "select",
    key: "approver",
    label: "Current approver",
    get: (r) => r.approver,
    all: "All approvers",
  },
  {
    kind: "select",
    key: "status",
    label: "Approval status",
    get: (r) => r.status,
    all: "All statuses",
    options: ["Pending", "Approved", "Rejected"],
  },
  { kind: "range", key: "days", label: "Days in current step", get: daysInStep, unit: "days" },
];

function ApprovalPipelinePage() {
  const [rows, setRows] = useState<Row[]>(ROWS);
  const [reminded, setReminded] = useState<Set<string>>(new Set());
  const [resubmitting, setResubmitting] = useState<Row | null>(null);

  /** A resubmitted program restarts at the first approval level; the old rejection reason stays visible for context. */
  const resubmit = () => {
    if (!resubmitting) return;
    const r = resubmitting;
    setRows((cur) =>
      cur.map((x) =>
        x.ref === r.ref
          ? {
              ...x,
              status: "Pending",
              level: "Commercial",
              approver: "Tom Bradley",
              submitted: TODAY,
              stepSince: TODAY,
              decided: null,
            }
          : x,
      ),
    );
    notifySuccess(
      "Program resubmitted",
      `${programName(r.programId)} is back with Tom Bradley for Commercial approval`,
    );
    setResubmitting(null);
  };

  const remind = (r: Row) => {
    setReminded((cur) => new Set(cur).add(r.ref));
    notifySuccess(
      `Reminder sent to ${r.approver}`,
      `${programName(r.programId)}: ${r.level} approval, ${daysInStep(r)} days in step`,
    );
  };

  /** Related fields share a column so every field fits the card without sideways scrolling. */
  // Merged in this order only while the table is wider than its card (most natural first).
  const STACK: Record<string, string[]> = {
    name: ["programId"],
    submittedBy: ["submitted"],
    approver: ["level"],
    status: ["days"],
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "programId",
      header: "Program ID",
      sort: (r) => r.programId,
      csv: (r) => r.programId,
      cell: (r) => <ProgramLink id={r.programId} />,
    },
    {
      key: "name",
      header: "Program name",
      className: "min-w-28",
      sort: (r) => programName(r.programId),
      csv: (r) => programName(r.programId),
      cell: (r) => programName(r.programId),
    },
    {
      key: "submittedBy",
      header: "Submitted by",
      sort: (r) => r.submittedBy,
      csv: (r) => r.submittedBy,
      cell: (r) => r.submittedBy,
    },
    {
      key: "submitted",
      header: "Submitted",
      className: "whitespace-nowrap",
      sort: (r) => r.submitted,
      csv: (r) => r.submitted,
      stackLabel: "Submitted",
      cell: (r) => fmtDate(r.submitted),
    },
    {
      key: "level",
      header: "Current approver level",
      sort: (r) => LEVEL_ORDER[r.level],
      csv: (r) => r.level,
      stackLabel: "Level:",
      cell: (r) => r.level,
    },
    {
      key: "approver",
      header: "Current approver",
      sort: (r) => r.approver,
      csv: (r) => r.approver,
      cell: (r) => r.approver,
    },
    {
      key: "status",
      header: "Approval status",
      sort: (r) => r.status,
      csv: (r) => r.status,
      cell: (r) => <StatusPill status={r.status} />,
    },
    {
      key: "days",
      header: "Days in current step",
      align: "right",
      sort: daysInStep,
      csv: daysInStep,
      stackLabel: "In step for",
      cell: (r) => (
        <span className="inline-flex flex-wrap items-center justify-end gap-2 align-middle">
          <span className={`tabular-nums ${isOverdue(r) ? "font-semibold text-destructive" : ""}`}>
            {daysInStep(r)} {daysInStep(r) === 1 ? "day" : "days"}
          </span>
          {isOverdue(r) && <Flag tone="danger">Overdue</Flag>}
        </span>
      ),
    },
    {
      key: "rejection",
      header: "Rejection reason",
      className: "min-w-32 whitespace-normal",
      sort: (r) => r.rejection,
      csv: (r) => r.rejection ?? "",
      cell: (r) =>
        r.rejection ? (
          r.status === "Pending" ? (
            <span className="text-muted-foreground">Previously rejected: {r.rejection}</span>
          ) : (
            r.rejection
          )
        ) : (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.status === "Rejected" ? (
          <Btn
            variant="outline"
            size="sm"
            icon={Send}
            onClick={() => setResubmitting(r)}
            aria-label={`Resubmit ${programName(r.programId)} for approval`}
          >
            Resubmit
          </Btn>
        ) : r.status !== "Pending" ? null : reminded.has(r.ref) ? (
          <Btn
            variant="subtle"
            size="sm"
            icon={Check}
            disabled
            title="A reminder was already sent today"
          >
            Reminder sent
          </Btn>
        ) : (
          <Btn
            variant="outline"
            size="sm"
            icon={BellRing}
            onClick={() => remind(r)}
            aria-label={`Send reminder to ${r.approver} for ${programName(r.programId)}`}
          >
            Send reminder
          </Btn>
        ),
    },
  ];

  return (
    <SpecReport
      title="Program approval pipeline"
      subtitle="Where each program sits in the approval workflow, who holds it, and which approvals are overdue."
      rows={rows}
      below={
        <ConfirmDialog
          open={!!resubmitting}
          title={resubmitting ? `Resubmit ${programName(resubmitting.programId)}?` : ""}
          description={
            resubmitting
              ? `It was rejected at ${resubmitting.level} approval: "${resubmitting.rejection}". Resubmitting restarts approval at the Commercial step. Make sure the program has been changed to address the reason.`
              : undefined
          }
          confirmLabel="Resubmit for approval"
          onConfirm={resubmit}
          onCancel={() => setResubmitting(null)}
        />
      }
      rowKey={(r) => r.ref}
      noun="approvals"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "days", dir: "desc" }}
      csvName="program-approval-pipeline"
      kpis={(rows) => {
        const pending = rows.filter((r) => r.status === "Pending");
        const avg = pending.length
          ? pending.reduce((n, r) => n + daysInStep(r), 0) / pending.length
          : 0;
        return [
          {
            label: "Pending approvals",
            value: `${pending.length}`,
            hint: `Average ${avg.toFixed(1)} days in step`,
            tone: "warning",
          },
          {
            label: `Overdue (over ${OVERDUE_DAYS} days)`,
            value: `${rows.filter(isOverdue).length}`,
            tone: "danger",
          },
          {
            label: "Rejected this week",
            value: `${rows.filter((r) => r.status === "Rejected" && r.decided && daysBetween(r.decided, TODAY) <= 7).length}`,
            tone: "neutral",
          },
          {
            label: "Approved",
            value: `${rows.filter((r) => r.status === "Approved").length}`,
            tone: "success",
          },
        ];
      }}
    />
  );
}
