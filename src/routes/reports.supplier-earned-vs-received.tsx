import { Link, createFileRoute } from "@tanstack/react-router";
import { FootTotals } from "@/components/reports/FootTotals";
import { useMemo, useState } from "react";
import { Gavel } from "lucide-react";
import {
  Btn,
  ConfirmDialog,
  Flag,
  StatusPill,
  notifyUndo,
  type Tone,
} from "@/components/pricing/kit";
import { Field, fmtDate, inputCls } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { ME, TODAY, programById, programName, gbp } from "@/lib/reports/data";
import {
  addDispute,
  removeDispute,
  useRaisedDisputes,
  type RaisedDispute,
} from "@/lib/reports/session";

export const Route = createFileRoute("/reports/supplier-earned-vs-received")({
  head: () => ({
    meta: [
      { title: "Supplier rebate earned vs received · Rebate Ninja" },
      {
        name: "description",
        content:
          "Supplier rebate earned, claimed and received per period, with the variance and dispute status.",
      },
    ],
  }),
  component: SupplierEarnedVsReceivedPage,
});

type Status = "Open" | "Under investigation" | "Disputed" | "Resolved";
const STATUS_TONE: Record<Status, Tone> = {
  Open: "warning",
  "Under investigation": "info",
  Disputed: "danger",
  Resolved: "success",
};
/** Shortfalls above this share of the claim are flagged for follow-up. */
const THRESHOLD_PCT = 1;

type Row = {
  programId: string;
  period: string;
  /** Period order for chronological sort, e.g. "2026-Q1". */
  periodKey: string;
  earned: number;
  claimed: number;
  claimedDate: string;
  received: number | null;
  receivedDate: string | null;
  status: Status;
  /** Set once a dispute is raised from this report (the variance record it created). */
  dispute?: { id: string; raised: string; category: string };
};

const VARIANCE_CATEGORIES = [
  "Rate dispute",
  "Missing transaction",
  "Partial payment",
  "Clerical error",
];

const SEED: Row[] = [
  {
    programId: "PRG-2026-00215",
    period: "Q1 2026",
    periodKey: "2026-Q1",
    earned: 10000,
    claimed: 10000,
    claimedDate: "2026-04-15",
    received: 9700,
    receivedDate: "2026-05-20",
    status: "Open",
  },
  {
    programId: "PRG-2026-00215",
    period: "Q2 2026",
    periodKey: "2026-Q2",
    earned: 22500,
    claimed: 22500,
    claimedDate: "2026-07-01",
    received: 22500,
    receivedDate: "2026-07-20",
    status: "Resolved",
  },
  {
    programId: "PRG-2026-00215",
    period: "Q3 2026",
    periodKey: "2026-Q3",
    earned: 26800,
    claimed: 26800,
    claimedDate: "2026-10-05",
    received: null,
    receivedDate: null,
    status: "Open",
  },
  {
    programId: "PRG-2026-00278",
    period: "H1 2026",
    periodKey: "2026-Q2",
    earned: 4400,
    claimed: 4400,
    claimedDate: "2026-07-03",
    received: 4400,
    receivedDate: "2026-08-01",
    status: "Resolved",
  },
  {
    programId: "PRG-2026-00244",
    period: "Q1 2026",
    periodKey: "2026-Q1",
    earned: 15200,
    claimed: 15200,
    claimedDate: "2026-04-10",
    received: 15050,
    receivedDate: "2026-05-12",
    status: "Resolved",
  },
  {
    programId: "PRG-2026-00244",
    period: "Q2 2026",
    periodKey: "2026-Q2",
    earned: 16800,
    claimed: 16800,
    claimedDate: "2026-07-08",
    received: 15960,
    receivedDate: "2026-08-14",
    status: "Disputed",
  },
  {
    programId: "PRG-2026-00244",
    period: "Q3 2026",
    periodKey: "2026-Q3",
    earned: 17300,
    claimed: 17300,
    claimedDate: "2026-10-08",
    received: null,
    receivedDate: null,
    status: "Open",
  },
  {
    programId: "PRG-2026-00258",
    period: "Q2 2026",
    periodKey: "2026-Q2",
    earned: 6400,
    claimed: 6400,
    claimedDate: "2026-07-06",
    received: 6400,
    receivedDate: "2026-07-31",
    status: "Resolved",
  },
  {
    programId: "PRG-2026-00258",
    period: "Q3 2026",
    periodKey: "2026-Q3",
    earned: 6900,
    claimed: 6750,
    claimedDate: "2026-10-06",
    received: 6750,
    receivedDate: "2026-10-27",
    status: "Resolved",
  },
  {
    programId: "PRG-2026-00265",
    period: "Q1 2026",
    periodKey: "2026-Q1",
    earned: 3600,
    claimed: 3600,
    claimedDate: "2026-04-14",
    received: 3420,
    receivedDate: "2026-06-02",
    status: "Under investigation",
  },
  {
    programId: "PRG-2026-00265",
    period: "Q2 2026",
    periodKey: "2026-Q2",
    earned: 3900,
    claimed: 3900,
    claimedDate: "2026-07-09",
    received: 3900,
    receivedDate: "2026-08-20",
    status: "Resolved",
  },
  {
    programId: "PRG-2025-00840",
    period: "Q2 2026",
    periodKey: "2026-Q2",
    earned: 4300,
    claimed: 4300,
    claimedDate: "2026-07-07",
    received: 4150,
    receivedDate: "2026-09-01",
    status: "Open",
  },
];

const supplierOf = (r: Row) => programById(r.programId)?.counterparty ?? "Unknown supplier";
/** Received minus claimed (negative = shortfall); null until a payment arrives. */
const variance = (r: Row) => (r.received === null ? null : r.received - r.claimed);
/** Shortfall or excess as a share of the claim. */
const variancePct = (r: Row) =>
  r.received === null || r.claimed === 0
    ? null
    : (Math.abs(r.received - r.claimed) / r.claimed) * 100;
const flagged = (r: Row) => (variancePct(r) ?? 0) > THRESHOLD_PCT;
const keyOf = (r: Row) => `${r.programId}|${r.period}`;

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "supplier",
    label: "Supplier name",
    get: supplierOf,
    all: "All suppliers",
  },
  {
    kind: "select",
    key: "status",
    label: "Status",
    get: (r) => r.status,
    all: "All statuses",
    options: ["Open", "Under investigation", "Disputed", "Resolved"],
  },
  { kind: "range", key: "variance", label: "Variance", unit: "%", get: variancePct },
  {
    kind: "text",
    key: "program",
    label: "Program ID",
    get: (r) => r.programId,
    placeholder: "e.g. PRG-2026-00215",
  },
  { kind: "dateRange", key: "claimed", label: "Claimed date", get: (r) => r.claimedDate },
  { kind: "dateRange", key: "received", label: "Received date", get: (r) => r.receivedDate },
];

function SupplierEarnedVsReceivedPage() {
  // Disputes live in the session store so they also appear in Variance analysis and survive navigation.
  const raised = useRaisedDisputes();
  const rows = useMemo<Row[]>(
    () =>
      SEED.map((r) => {
        const d = raised.find((x) => x.sourceKey === keyOf(r));
        return d
          ? {
              ...r,
              status: "Disputed",
              dispute: { id: d.id, raised: d.raised, category: d.category },
            }
          : r;
      }),
    [raised],
  );
  const [disputing, setDisputing] = useState<Row | null>(null);
  const [category, setCategory] = useState(VARIANCE_CATEGORIES[0]);

  const openDispute = (r: Row) => {
    setCategory(VARIANCE_CATEGORIES[0]);
    setDisputing(r);
  };

  const raiseDispute = () => {
    if (!disputing) return;
    const rec = addDispute({
      sourceKey: keyOf(disputing),
      programId: disputing.programId,
      counterparty: supplierOf(disputing),
      period: disputing.period,
      claimed: disputing.claimed,
      received: disputing.received ?? 0,
      category: category as RaisedDispute["category"],
      raised: TODAY,
      investigator: ME,
    });
    notifyUndo(
      `Dispute ${rec.id} raised`,
      () => removeDispute(rec.id),
      `${programName(disputing.programId)} · ${disputing.period} · ${category}. It now appears in Variance analysis.`,
    );
    setDisputing(null);
  };

  /** Related fields share a column so every field fits the card without sideways scrolling. */
  const STACK: Record<string, string[]> = {
    name: ["program"],
    supplier: ["period"],
    received: ["receivedDate"],
    variance: ["variancePct"],
    earned: ["claimed", "claimedDate"],
  };
  const columns: ReportColumn<Row>[] = [
    {
      key: "supplier",
      header: "Supplier name",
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
      key: "name",
      header: "Program name",
      className: "min-w-28 font-medium",
      sort: (r) => programName(r.programId),
      csv: (r) => programName(r.programId),
      cell: (r) => programName(r.programId),
    },
    {
      key: "period",
      header: "Financial period",
      className: "whitespace-nowrap",
      sort: (r) => r.periodKey,
      csv: (r) => r.period,
      cell: (r) => r.period,
    },
    {
      key: "earned",
      header: "Earned",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.earned,
      csv: (r) => r.earned,
      cell: (r) => gbp(r.earned),
    },
    {
      key: "claimed",
      header: "Claimed",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.claimed,
      csv: (r) => r.claimed,
      stackLabel: "Claimed",
      cell: (r) => gbp(r.claimed),
    },
    {
      key: "claimedDate",
      header: "Claimed date",
      className: "whitespace-nowrap",
      sort: (r) => r.claimedDate,
      csv: (r) => r.claimedDate,
      stackLabel: "on",
      cell: (r) => fmtDate(r.claimedDate),
    },
    {
      key: "received",
      header: "Received",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.received,
      csv: (r) => r.received,
      cell: (r) =>
        r.received === null ? (
          <span className="text-muted-foreground">Awaiting payment</span>
        ) : (
          gbp(r.received)
        ),
    },
    {
      key: "receivedDate",
      header: "Received date",
      className: "whitespace-nowrap",
      sort: (r) => r.receivedDate,
      csv: (r) => r.receivedDate,
      stackLabel: "Received",
      cell: (r) => (r.receivedDate ? fmtDate(r.receivedDate) : null),
    },
    {
      key: "variance",
      header: "Variance",
      align: "right",
      sort: variance,
      csv: variance,
      cell: (r) => {
        const v = variance(r);
        return (
          <span
            className={`tabular-nums font-semibold ${v === null || v === 0 ? "text-muted-foreground" : v < 0 ? "text-destructive" : "text-success"}`}
          >
            {v === null ? "Pending" : gbp(v)}
          </span>
        );
      },
    },
    {
      key: "variancePct",
      header: "Variance %",
      align: "right",
      sort: variancePct,
      csv: (r) => (variancePct(r) === null ? null : Number(variancePct(r)!.toFixed(2))),
      cell: (r) => {
        const p = variancePct(r);
        if (p === null) return null;
        return flagged(r) ? (
          <Flag tone="warning">{p.toFixed(2)}%</Flag>
        ) : (
          <span className="tabular-nums">{p.toFixed(2)}%</span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sort: (r) => r.status,
      csv: (r) => (r.dispute ? `${r.status} (${r.dispute.id})` : r.status),
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={r.status} tone={STATUS_TONE[r.status]} />
          {r.dispute && (
            <Link
              to="/reports/variance-analysis"
              className="text-xs text-brand-strong hover:underline"
            >
              {r.dispute.id} · raised {fmtDate(r.dispute.raised)}
            </Link>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      cell: (r) =>
        flagged(r) && (r.status === "Open" || r.status === "Under investigation") ? (
          <Btn
            variant="outline"
            size="sm"
            icon={Gavel}
            onClick={() => openDispute(r)}
            aria-label={`Raise dispute for ${programName(r.programId)}, ${r.period}`}
          >
            Raise dispute
          </Btn>
        ) : null,
    },
  ];

  return (
    <SpecReport
      title="Supplier rebate earned vs received"
      subtitle={`What each supplier owes us (earned, claimed and received), with shortfalls above ${THRESHOLD_PCT}% flagged.`}
      rows={rows}
      rowKey={keyOf}
      noun="claims"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "variancePct", dir: "desc" }}
      csvName="supplier-earned-vs-received"
      kpis={(shown) => {
        const earned = shown.reduce((n, r) => n + r.earned, 0);
        const received = shown.reduce((n, r) => n + (r.received ?? 0), 0);
        const shortfall = shown.reduce((n, r) => n + Math.min(0, variance(r) ?? 0), 0);
        const over = shown.filter(flagged).length;
        return [
          { label: "Earned", value: gbp(earned) },
          { label: "Received", value: gbp(received), tone: "success" },
          {
            label: "Shortfall on received claims",
            value: gbp(shortfall),
            tone: shortfall < 0 ? "danger" : "success",
          },
          {
            label: `Above ${THRESHOLD_PCT}% threshold`,
            value: `${over}`,
            tone: over > 0 ? "warning" : "success",
            hint: `${shown.filter((r) => r.status === "Disputed").length} disputed`,
          },
        ];
      }}
      footer={(shown, span) => {
        const sum = (f: (r: Row) => number) => shown.reduce((n, r) => n + f(r), 0);
        return (
          <FootTotals
            label={`Total (${shown.length} ${shown.length === 1 ? "claim" : "claims"})`}
            span={span}
            stack={STACK}
            totals={[
              { key: "earned", value: gbp(sum((r) => r.earned)) },
              { key: "claimed", value: gbp(sum((r) => r.claimed)), stackLabel: "Claimed" },
              { key: "received", value: gbp(sum((r) => r.received ?? 0)) },
              { key: "variance", value: gbp(sum((r) => variance(r) ?? 0)) },
            ]}
          />
        );
      }}
      below={
        <ConfirmDialog
          open={!!disputing}
          title="Raise dispute?"
          confirmLabel="Raise dispute"
          onConfirm={raiseDispute}
          onCancel={() => setDisputing(null)}
          description={
            disputing && (
              <>
                {supplierOf(disputing)} paid {gbp(disputing.received)} against a claim of{" "}
                {gbp(disputing.claimed)} for {programName(disputing.programId)} ({disputing.period}
                ). A dispute record is created for the {gbp(
                  Math.abs(variance(disputing) ?? 0),
                )}{" "}
                difference.
              </>
            )
          }
        >
          <div className="mt-4">
            <Field label="Variance category">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {VARIANCE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
        </ConfirmDialog>
      }
    />
  );
}
