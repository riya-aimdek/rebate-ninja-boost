import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, RotateCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, ConfirmDialog, StatusPill, notifySuccess, type Tone } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { TODAY, programName, gbp } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/gl-journal-posting")({
  head: () => ({
    meta: [
      { title: "GL journal entry posting · Rebate Ninja" },
      {
        name: "description",
        content:
          "Track accrual journals from the rebate system into the ERP: pending, posted and failed.",
      },
    ],
  }),
  component: GlJournalPostingPage,
});

type PostingStatus = "Pending" | "Failed" | "Posted";
const STATUS_ORDER: PostingStatus[] = ["Pending", "Failed", "Posted"];
const STATUS_TONE: Record<PostingStatus, Tone> = {
  Pending: "warning",
  Failed: "danger",
  Posted: "success",
};

type Journal = {
  id: string;
  programId: string;
  runDate: string;
  status: PostingStatus;
  postedOn: string | null;
  debit: string;
  credit: string;
  amount: number;
  erpRef: string | null;
  error: string | null;
  retries: number;
};

/** Customer programs book a liability; supplier programs book a receivable. */
const LIAB = { debit: "6100 - Rebate Expense", credit: "2100 - Rebate Liability" };
const RECV = { debit: "1300 - Rebate Receivable", credit: "5100 - Cost of Sales Rebate" };

const SEED: Journal[] = [
  {
    id: "JRN-0891",
    programId: "PRG-2026-00412",
    runDate: "2026-06-04",
    status: "Posted",
    postedOn: "2026-06-05",
    ...LIAB,
    amount: 10300,
    erpRef: "ERP-12345",
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1012",
    programId: "PRG-2026-00215",
    runDate: "2026-09-30",
    status: "Posted",
    postedOn: "2026-10-01",
    ...RECV,
    amount: 21400,
    erpRef: "ERP-13102",
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1047",
    programId: "PRG-2026-00412",
    runDate: "2026-10-26",
    status: "Pending",
    postedOn: null,
    ...LIAB,
    amount: 10450,
    erpRef: null,
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1048",
    programId: "PRG-2026-00611",
    runDate: "2026-10-26",
    status: "Pending",
    postedOn: null,
    ...LIAB,
    amount: 3980,
    erpRef: null,
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1049",
    programId: "PRG-2026-00520",
    runDate: "2026-10-26",
    status: "Pending",
    postedOn: null,
    ...LIAB,
    amount: 2500,
    erpRef: null,
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1050",
    programId: "PRG-2026-00215",
    runDate: "2026-10-26",
    status: "Pending",
    postedOn: null,
    ...RECV,
    amount: 7120,
    erpRef: null,
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1051",
    programId: "PRG-2026-00244",
    runDate: "2026-10-26",
    status: "Pending",
    postedOn: null,
    ...RECV,
    amount: 5240,
    erpRef: null,
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1043",
    programId: "PRG-2026-00258",
    runDate: "2026-10-19",
    status: "Failed",
    postedOn: null,
    ...RECV,
    amount: 1650,
    erpRef: null,
    error: "Sage API timeout",
    retries: 2,
  },
  {
    id: "JRN-1044",
    programId: "PRG-2026-00330",
    runDate: "2026-10-19",
    status: "Failed",
    postedOn: null,
    ...LIAB,
    amount: 4170,
    erpRef: null,
    error: "Sage API timeout",
    retries: 1,
  },
  {
    id: "JRN-1039",
    programId: "PRG-2026-00265",
    runDate: "2026-10-12",
    status: "Posted",
    postedOn: "2026-10-13",
    ...RECV,
    amount: 950,
    erpRef: "ERP-13277",
    error: null,
    retries: 1,
  },
  {
    id: "JRN-1036",
    programId: "PRG-2026-00418",
    runDate: "2026-10-12",
    status: "Posted",
    postedOn: "2026-10-12",
    ...LIAB,
    amount: 232,
    erpRef: "ERP-13270",
    error: null,
    retries: 0,
  },
  {
    id: "JRN-1030",
    programId: "PRG-2026-00799",
    runDate: "2026-10-05",
    status: "Failed",
    postedOn: null,
    ...LIAB,
    amount: 1550,
    erpRef: null,
    error: "Period Oct-26 closed in Sage",
    retries: 3,
  },
];

const FILTERS: ReportFilter<Journal>[] = [
  {
    kind: "select",
    key: "status",
    label: "Posting status",
    get: (j) => j.status,
    all: "All statuses",
    options: STATUS_ORDER,
  },
  { kind: "dateRange", key: "run", label: "Accrual run date", get: (j) => j.runDate },
  { kind: "range", key: "amount", label: "Amount", get: (j) => j.amount, unit: "£" },
  { kind: "select", key: "error", label: "ERP error", get: (j) => j.error ?? "", all: "Any" },
  { kind: "text", key: "id", label: "Journal ID", get: (j) => j.id, placeholder: "e.g. JRN-0891" },
  { kind: "dateRange", key: "posted", label: "Posting date", get: (j) => j.postedOn },
];

let nextRef = 13400;

/** Related fields share a column so every field fits the card without sideways scrolling. */
const STACK: Record<string, string[]> = {
  programName: ["program"],
  id: ["run"],
  debit: ["credit"],
  debitAcc: ["creditAcc"],
  status: ["posted", "retries"],
  erpRef: ["erp", "error"],
};

function GlJournalPostingPage() {
  const [items, setItems] = useState<Journal[]>(SEED);
  const [busy, setBusy] = useState<string | null>(null);
  /** Journals waiting for approval confirmation: one journal, or every pending journal. */
  const [toApprove, setToApprove] = useState<Journal[] | null>(null);

  const post = (ids: string[], retry = false) =>
    setItems((cur) =>
      cur.map((j) =>
        ids.includes(j.id)
          ? {
              ...j,
              status: "Posted",
              postedOn: TODAY,
              erpRef: `ERP-${nextRef++}`,
              error: null,
              retries: j.retries + (retry ? 1 : 0),
            }
          : j,
      ),
    );

  const retry = (j: Journal) => {
    setBusy(j.id);
    setTimeout(() => {
      setBusy(null);
      // A closed ERP period can't be fixed by retrying: count the attempt and say how to fix it.
      if (j.error?.includes("closed")) {
        setItems((cur) => cur.map((x) => (x.id === j.id ? { ...x, retries: x.retries + 1 } : x)));
        toast.error(`${j.id} failed again`, {
          description: `${j.error}. Reopen the period in Sage 200 or move the journal to the next open period, then retry.`,
        });
        return;
      }
      post([j.id], true);
      notifySuccess(`${j.id} posted to Sage 200`, `Retry ${j.retries + 1} succeeded`);
    }, 800);
  };

  const pending = items.filter((j) => j.status === "Pending");
  const confirmTotal = (toApprove ?? []).reduce((n, j) => n + j.amount, 0);
  const confirmApprove = () => {
    if (!toApprove) return;
    post(toApprove.map((j) => j.id));
    notifySuccess(
      toApprove.length === 1
        ? `${toApprove[0].id} approved and posted`
        : `${toApprove.length} journals approved and posted`,
      `${gbp(confirmTotal, 2)} sent to Sage 200`,
    );
    setToApprove(null);
  };

  const columns: ReportColumn<Journal>[] = [
    {
      key: "id",
      header: "Journal ID",
      className: "font-mono whitespace-nowrap",
      sort: (j) => j.id,
      csv: (j) => j.id,
      cell: (j) => j.id,
    },
    {
      key: "program",
      header: "Program ID",
      sort: (j) => j.programId,
      csv: (j) => j.programId,
      cell: (j) => <ProgramLink id={j.programId} />,
    },
    {
      key: "programName",
      header: "Program name",
      className: "min-w-24",
      sort: (j) => programName(j.programId),
      csv: (j) => programName(j.programId),
      cell: (j) => programName(j.programId),
    },
    {
      key: "run",
      header: "Accrual run",
      className: "whitespace-nowrap",
      sort: (j) => j.runDate,
      csv: (j) => j.runDate,
      stackLabel: "Run",
      cell: (j) => fmtDate(j.runDate),
    },
    {
      key: "status",
      header: "Posting status",
      sort: (j) =>
        STATUS_ORDER.indexOf(j.status) * 100000 + Number(j.runDate.replace(/-/g, "")) / 1000,
      csv: (j) => j.status,
      cell: (j) => <StatusPill status={j.status} label={j.status} tone={STATUS_TONE[j.status]} />,
    },
    {
      key: "posted",
      header: "Posting date",
      className: "whitespace-nowrap",
      sort: (j) => j.postedOn,
      csv: (j) => j.postedOn,
      stackLabel: "Posted",
      // Unposted journals leave this blank: the status pill already says Pending or Failed.
      cell: (j) => (j.postedOn ? fmtDate(j.postedOn) : null),
    },
    {
      key: "debitAcc",
      header: "Debit account",
      className: "whitespace-nowrap",
      sort: (j) => j.debit,
      csv: (j) => j.debit,
      cell: (j) => j.debit,
    },
    {
      key: "debit",
      header: "Debit",
      align: "right",
      className: "tabular-nums whitespace-nowrap",
      sort: (j) => j.amount,
      csv: (j) => j.amount,
      cell: (j) => gbp(j.amount, 2),
    },
    {
      key: "creditAcc",
      header: "Credit account",
      className: "whitespace-nowrap",
      sort: (j) => j.credit,
      csv: (j) => j.credit,
      stackLabel: "Cr",
      cell: (j) => j.credit,
    },
    {
      key: "credit",
      header: "Credit",
      align: "right",
      className: "tabular-nums whitespace-nowrap",
      sort: (j) => j.amount,
      csv: (j) => j.amount,
      stackLabel: "Cr",
      cell: (j) => gbp(j.amount, 2),
    },
    { key: "erp", header: "ERP system", csv: () => "Sage 200", cell: () => "Sage 200" },
    {
      key: "erpRef",
      header: "ERP reference",
      className: "whitespace-nowrap",
      sort: (j) => j.erpRef,
      csv: (j) => j.erpRef,
      cell: (j) =>
        j.erpRef ? (
          <span className="font-mono">{j.erpRef}</span>
        ) : (
          <span className="text-muted-foreground">No reference yet</span>
        ),
    },
    {
      key: "error",
      header: "ERP error",
      sort: (j) => j.error,
      csv: (j) => j.error,
      cell: (j) => (j.error ? <span className="text-destructive">{j.error}</span> : null),
    },
    {
      key: "retries",
      header: "Retry count",
      align: "right",
      className: "tabular-nums",
      sort: (j) => j.retries,
      csv: (j) => j.retries,
      stackLabel: "Retries:",
      cell: (j) => (j.retries ? j.retries : null),
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (j) =>
        j.status === "Failed" ? (
          <Btn
            size="sm"
            variant="outline"
            icon={RotateCw}
            loading={busy === j.id}
            onClick={() => retry(j)}
            aria-label={`Retry ${j.id}`}
          >
            Retry
          </Btn>
        ) : j.status === "Pending" ? (
          <Btn
            size="sm"
            variant="outline"
            icon={CheckCircle2}
            onClick={() => setToApprove([j])}
            aria-label={`Approve ${j.id}`}
          >
            Approve
          </Btn>
        ) : null,
    },
  ];

  return (
    <SpecReport
      title="GL journal entry posting"
      subtitle="Accrual journals on their way from Rebate Ninja into the ERP: waiting, posted or failed."
      rows={items}
      rowKey={(j) => j.id}
      noun="journals"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "status", dir: "asc" }}
      csvName="gl-journal-posting"
      actions={
        <Btn
          icon={CheckCircle2}
          onClick={() => setToApprove(pending)}
          disabled={pending.length === 0}
          title={pending.length === 0 ? "No journals are pending" : undefined}
        >
          Approve all pending ({pending.length})
        </Btn>
      }
      kpis={(rows) => {
        const p = rows.filter((j) => j.status === "Pending");
        const f = rows.filter((j) => j.status === "Failed");
        const today = rows.filter((j) => j.status === "Posted" && j.postedOn === TODAY);
        return [
          {
            label: "Pending review",
            value: `${p.length}`,
            hint: gbp(
              p.reduce((n, j) => n + j.amount, 0),
              2,
            ),
            tone: "warning",
          },
          {
            label: "Failed",
            value: `${f.length}`,
            hint: f.length
              ? gbp(
                  f.reduce((n, j) => n + j.amount, 0),
                  2,
                )
              : undefined,
            tone: f.length ? "danger" : "success",
          },
          { label: "Posted today", value: `${today.length}`, tone: "success" },
          {
            label: "Posted (all)",
            value: `${rows.filter((j) => j.status === "Posted").length}`,
            tone: "navy",
          },
        ];
      }}
      below={
        <ConfirmDialog
          open={!!toApprove}
          title={
            toApprove?.length === 1
              ? `Approve ${toApprove[0].id}?`
              : `Approve ${toApprove?.length ?? 0} pending journals?`
          }
          description={`${toApprove?.length === 1 ? `${toApprove[0].id} (${programName(toApprove[0].programId)})` : `${toApprove?.length ?? 0} journals`} worth ${gbp(confirmTotal, 2)} will be posted to Sage 200. Posted journals can only be reversed in the ERP.`}
          confirmLabel={
            toApprove?.length === 1
              ? "Approve and post"
              : `Approve and post ${toApprove?.length ?? 0}`
          }
          onConfirm={confirmApprove}
          onCancel={() => setToApprove(null)}
        />
      }
    />
  );
}
