import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Search, UserPlus } from "lucide-react";
import { useState } from "react";
import {
  Btn,
  Field,
  Modal,
  StatusPill,
  Tag,
  notifySuccess,
  notifyUndo,
  type Tone,
} from "@/components/pricing/kit";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { daysBetween } from "@/lib/pricing/csv";
import { ME, OWNERS, TODAY, programById, programName, fmtDateTime, gbp } from "@/lib/reports/data";
import { fmtDate, inputCls } from "@/components/ReportShell";

export const Route = createFileRoute("/reports/accrual-exceptions")({
  head: () => ({
    meta: [
      { title: "Accrual exceptions · Rebate Ninja" },
      {
        name: "description",
        content:
          "Exceptions flagged during accrual runs that Finance must investigate before GL posting.",
      },
    ],
  }),
  component: AccrualExceptionsPage,
});

type ExceptionType = "No transactions" | "Rate changed" | "Exceeds threshold" | "Data sync issue";
type ExceptionStatus = "Open" | "Under investigation" | "Resolved";
const STATUS_ORDER: ExceptionStatus[] = ["Open", "Under investigation", "Resolved"];
const STATUS_TONE: Record<ExceptionStatus, Tone> = {
  Open: "danger",
  "Under investigation": "warning",
  Resolved: "success",
};

type Exc = {
  id: string;
  programId: string;
  type: ExceptionType;
  detail: string;
  amount: number;
  runAt: string;
  status: ExceptionStatus;
  assignee: string | null;
  assignedAt: string | null;
  resolvedAt: string | null;
  notes: string | null;
};

const SEED: Exc[] = [
  {
    id: "EXC-00892",
    programId: "PRG-2026-00412",
    type: "No transactions",
    detail: "No data received this month. Check sync.",
    amount: 0,
    runAt: "2026-06-05T02:14",
    status: "Resolved",
    assignee: "Sarah Jones",
    assignedAt: "2026-06-06T12:45",
    resolvedAt: "2026-06-07T15:00",
    notes: "EDI feed restarted; June transactions loaded and re-accrued.",
  },
  {
    id: "EXC-00934",
    programId: "PRG-2026-00611",
    type: "Exceeds threshold",
    detail: "Accrual £9,850 is 210% of the 3-month average.",
    amount: 9850,
    runAt: "2026-09-30T02:14",
    status: "Resolved",
    assignee: "James Smith",
    assignedAt: "2026-09-30T09:10",
    resolvedAt: "2026-10-01T11:20",
    notes: "Seasonal stock build confirmed by customer; accrual correct.",
  },
  {
    id: "EXC-00951",
    programId: "PRG-2026-00799",
    type: "No transactions",
    detail: "No sales lines received since 1 Oct. Check ERP sync.",
    amount: 0,
    runAt: "2026-10-26T02:14",
    status: "Open",
    assignee: null,
    assignedAt: null,
    resolvedAt: null,
    notes: null,
  },
  {
    id: "EXC-00953",
    programId: "PRG-2026-00418",
    type: "Rate changed",
    detail: "Rate changed 3% → 5% between runs without an approved amendment.",
    amount: 4650,
    runAt: "2026-10-26T02:14",
    status: "Open",
    assignee: "Sarah Jones",
    assignedAt: "2026-10-27T09:05",
    resolvedAt: null,
    notes: null,
  },
  {
    id: "EXC-00948",
    programId: "PRG-2026-00244",
    type: "Data sync issue",
    detail: "Sage 200 returned 412 of 436 invoice lines; 24 lines missing.",
    amount: 5120,
    runAt: "2026-10-19T02:14",
    status: "Under investigation",
    assignee: "James Smith",
    assignedAt: "2026-10-19T10:30",
    resolvedAt: null,
    notes: null,
  },
  {
    id: "EXC-00944",
    programId: "PRG-2026-00520",
    type: "Exceeds threshold",
    detail: "MDF accrual would exceed the £30,000 fund cap by £1,200.",
    amount: 3400,
    runAt: "2026-10-12T02:14",
    status: "Under investigation",
    assignee: "Marcus Lee",
    assignedAt: "2026-10-13T14:00",
    resolvedAt: null,
    notes: null,
  },
  {
    id: "EXC-00955",
    programId: "PRG-2026-00265",
    type: "No transactions",
    detail: "No purchases recorded against supplier in October.",
    amount: 0,
    runAt: "2026-10-26T02:14",
    status: "Open",
    assignee: "Priya Shah",
    assignedAt: "2026-10-27T16:40",
    resolvedAt: null,
    notes: null,
  },
  {
    id: "EXC-00939",
    programId: "PRG-2026-00258",
    type: "Rate changed",
    detail: "Rate changed 2.0% → 2.25% (version 4 approved 2 Oct).",
    amount: 1180,
    runAt: "2026-10-05T02:14",
    status: "Resolved",
    assignee: "Priya Shah",
    assignedAt: "2026-10-05T09:00",
    resolvedAt: "2026-10-06T10:15",
    notes: "Amendment approved; new rate effective from 1 Oct.",
  },
  {
    id: "EXC-00957",
    programId: "PRG-2026-00611",
    type: "Data sync issue",
    detail: "Duplicate invoice INV-90311 received twice from ERP.",
    amount: 610,
    runAt: "2026-10-26T02:14",
    status: "Open",
    assignee: null,
    assignedAt: null,
    resolvedAt: null,
    notes: null,
  },
];

type Row = Exc & { counterparty: string; daysOpen: number };
const toRow = (e: Exc): Row => ({
  ...e,
  counterparty: programById(e.programId)?.counterparty ?? "Unknown",
  daysOpen: daysBetween(e.runAt.slice(0, 10), (e.resolvedAt ?? TODAY).slice(0, 10)),
});

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "status",
    label: "Exception status",
    get: (r) => r.status,
    all: "All statuses",
    options: STATUS_ORDER,
  },
  {
    kind: "select",
    key: "type",
    label: "Exception type",
    get: (r) => r.type,
    all: "All types",
    options: ["No transactions", "Rate changed", "Exceeds threshold", "Data sync issue"],
  },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All counterparties",
  },
  { kind: "range", key: "days", label: "Days open", get: (r) => r.daysOpen, unit: "days" },
  { kind: "dateRange", key: "run", label: "Accrual run date", get: (r) => r.runAt },
];

/** Open first, then longest open. */
const statusSort = (r: Row) => STATUS_ORDER.indexOf(r.status) * 10000 - r.daysOpen;

/** Related fields share a column so every field fits the card without sideways scrolling. */
// Merged in this order (most natural first) only while the table is wider than its card.
const STACK: Record<string, string[]> = {
  programName: ["program", "counterparty"],
  assignee: ["assignedAt", "resolvedAt"],
  amount: ["run"],
  status: ["type", "days"],
  detail: ["notes"],
};

function AccrualExceptionsPage() {
  const [items, setItems] = useState<Exc[]>(SEED);
  const [resolving, setResolving] = useState<Exc | null>(null);
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);

  const [assigning, setAssigning] = useState<Exc | null>(null);
  const [assignee, setAssignee] = useState(ME);

  const rows = items.map(toRow);
  const now = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;
  const update = (id: string, patch: Partial<Exc>) =>
    setItems((cur) => cur.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const openAssign = (e: Exc) => {
    setAssigning(e);
    setAssignee(e.assignee ?? ME);
  };
  /** Assigning starts the investigation: the exception moves to Under investigation. */
  const assign = () => {
    if (!assigning) return;
    update(assigning.id, { assignee, assignedAt: now(), status: "Under investigation" });
    notifySuccess(
      `${assigning.id} assigned to ${assignee}`,
      "Status changed to Under investigation",
    );
    setAssigning(null);
  };
  const startInvestigation = (e: Exc) => {
    const prev = { status: e.status };
    update(e.id, { status: "Under investigation" });
    notifyUndo(
      `${e.id} is under investigation`,
      () => update(e.id, prev),
      `${e.assignee} is looking into it`,
    );
  };
  const notesError =
    touched && notes.trim().length < 5
      ? "Enter what you found and how it was fixed (at least 5 characters)"
      : undefined;

  const open = (e: Exc) => {
    setResolving(e);
    setNotes("");
    setTouched(false);
  };
  const close = () => setResolving(null);
  const resolve = () => {
    setTouched(true);
    if (!resolving || notes.trim().length < 5) return;
    const at = `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;
    setItems((cur) =>
      cur.map((x) =>
        x.id === resolving.id
          ? {
              ...x,
              status: "Resolved",
              notes: notes.trim(),
              resolvedAt: at,
              assignee: x.assignee ?? ME,
              assignedAt: x.assignedAt ?? at,
            }
          : x,
      ),
    );
    notifySuccess(`${resolving.id} resolved`, "It no longer blocks GL posting.");
    close();
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "id",
      header: "Exception ID",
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
      className: "min-w-24",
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
      header: "Exception type",
      sort: (r) => r.type,
      csv: (r) => r.type,
      cell: (r) => <Tag>{r.type}</Tag>,
    },
    {
      key: "detail",
      header: "Exception detail",
      className: "min-w-28 whitespace-normal",
      csv: (r) => r.detail,
      cell: (r) => r.detail,
    },
    {
      key: "amount",
      header: "Accrual amount",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.amount,
      csv: (r) => r.amount,
      cell: (r) => gbp(r.amount, 2),
    },
    {
      key: "run",
      header: "Accrual run",
      className: "text-muted-foreground whitespace-nowrap",
      sort: (r) => r.runAt,
      csv: (r) => r.runAt,
      stackLabel: "Run",
      cell: (r) => fmtDateTime(r.runAt),
    },
    {
      key: "status",
      header: "Status",
      sort: statusSort,
      csv: (r) => r.status,
      cell: (r) => <StatusPill status={r.status} label={r.status} tone={STATUS_TONE[r.status]} />,
    },
    {
      key: "days",
      header: "Days open",
      align: "right",
      className: "tabular-nums",
      sort: (r) => (r.status === "Resolved" ? -1 : r.daysOpen),
      csv: (r) => r.daysOpen,
      stackLabel: "Open for",
      cell: (r) => `${r.daysOpen} ${r.daysOpen === 1 ? "day" : "days"}`,
    },
    {
      key: "assignee",
      header: "Assigned to",
      sort: (r) => r.assignee ?? "",
      csv: (r) => r.assignee,
      cell: (r) => r.assignee ?? <span className="text-muted-foreground">Unassigned</span>,
    },
    {
      key: "assignedAt",
      header: "Assigned",
      className: "text-muted-foreground",
      stackLabel: "Assigned",
      sort: (r) => r.assignedAt ?? "",
      csv: (r) => r.assignedAt,
      cell: (r) =>
        r.assignedAt ? (
          <span title={fmtDateTime(r.assignedAt)} className="whitespace-nowrap">
            {fmtDate(r.assignedAt.slice(0, 10))}
          </span>
        ) : null,
    },
    {
      key: "resolvedAt",
      header: "Resolved",
      className: "text-muted-foreground",
      stackLabel: "Resolved",
      sort: (r) => r.resolvedAt ?? "",
      csv: (r) => r.resolvedAt,
      cell: (r) =>
        r.resolvedAt ? (
          <span title={fmtDateTime(r.resolvedAt)} className="whitespace-nowrap">
            {fmtDate(r.resolvedAt.slice(0, 10))}
          </span>
        ) : null,
    },
    {
      key: "notes",
      header: "Resolution notes",
      className: "whitespace-normal",
      csv: (r) => r.notes,
      stackLabel: "Resolution:",
      cell: (r) => r.notes || null,
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.status === "Resolved" ? null : (
          <div className="flex flex-col gap-2">
            {!r.assignee ? (
              <Btn
                size="sm"
                variant="subtle"
                icon={UserPlus}
                onClick={() => openAssign(r)}
                aria-label={`Assign ${r.id}`}
              >
                Assign
              </Btn>
            ) : r.status === "Open" ? (
              <Btn
                size="sm"
                variant="subtle"
                icon={Search}
                onClick={() => startInvestigation(r)}
                aria-label={`Start investigating ${r.id}`}
              >
                Investigate
              </Btn>
            ) : (
              <Btn
                size="sm"
                variant="subtle"
                icon={UserPlus}
                onClick={() => openAssign(r)}
                aria-label={`Reassign ${r.id}`}
              >
                Reassign
              </Btn>
            )}
            <Btn
              size="sm"
              variant="outline"
              icon={CheckCircle2}
              onClick={() => open(r)}
              aria-label={`Resolve ${r.id}`}
            >
              Resolve
            </Btn>
          </div>
        ),
    },
  ];

  return (
    <SpecReport
      title="Accrual exceptions"
      subtitle="Anomalies flagged during accrual runs that must be investigated before journals post to the GL."
      rows={rows}
      rowKey={(r) => r.id}
      noun="exceptions"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "status", dir: "asc" }}
      csvName="accrual-exceptions"
      kpis={(shown) => {
        const unresolved = shown.filter((r) => r.status !== "Resolved");
        return [
          {
            label: "Blocking GL posting",
            value: `${unresolved.length}`,
            hint: "Open or under investigation",
            tone: unresolved.length ? "danger" : "success",
          },
          {
            label: "Open",
            value: `${shown.filter((r) => r.status === "Open").length}`,
            tone: "danger",
          },
          {
            label: "Under investigation",
            value: `${shown.filter((r) => r.status === "Under investigation").length}`,
            tone: "warning",
          },
          {
            label: "Oldest unresolved",
            value: unresolved.length
              ? `${Math.max(...unresolved.map((r) => r.daysOpen))} days`
              : "None",
            tone: "navy",
          },
        ];
      }}
      below={
        <>
          <Modal
            open={!!assigning}
            onClose={() => setAssigning(null)}
            title={`Assign ${assigning?.id ?? ""}`}
            subtitle={
              assigning ? `${programName(assigning.programId)} · ${assigning.type}` : undefined
            }
            footer={
              <>
                <Btn variant="subtle" onClick={() => setAssigning(null)}>
                  Cancel
                </Btn>
                <Btn onClick={assign} icon={UserPlus}>
                  Assign
                </Btn>
              </>
            }
          >
            {assigning && (
              <p className="text-base text-muted-foreground mb-4">{assigning.detail}</p>
            )}
            <Field label="Assign to" hint="The exception moves to Under investigation.">
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className={inputCls}
              >
                {Array.from(new Set([ME, ...OWNERS])).map((o) => (
                  <option key={o} value={o}>
                    {o === ME ? `${o} (me)` : o}
                  </option>
                ))}
              </select>
            </Field>
          </Modal>
          <Modal
            open={!!resolving}
            onClose={close}
            title={`Resolve ${resolving?.id ?? ""}`}
            subtitle={
              resolving ? `${programName(resolving.programId)} · ${resolving.type}` : undefined
            }
            footer={
              <>
                <Btn variant="subtle" onClick={close}>
                  Cancel
                </Btn>
                <Btn onClick={resolve} icon={CheckCircle2}>
                  Mark resolved
                </Btn>
              </>
            }
          >
            {resolving && (
              <p className="text-base text-muted-foreground mb-4">{resolving.detail}</p>
            )}
            <Field label="Resolution notes" required error={notesError}>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => setTouched(true)}
                className="w-full px-3 py-2 rounded-lg border border-input bg-card text-base focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand aria-[invalid=true]:border-destructive"
              />
            </Field>
          </Modal>
        </>
      }
    />
  );
}
