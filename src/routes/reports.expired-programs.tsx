import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, RefreshCw } from "lucide-react";
import {
  Btn,
  ConfirmDialog,
  Drawer,
  StatusPill,
  notifySuccess,
  type Tone,
} from "@/components/pricing/kit";
import { Field, fmtDate, inputCls } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import {
  OUR_COMPANY,
  PROGRAMS,
  TODAY,
  programById,
  daysSince,
  daysUntil,
  gbp,
  type ProgramType,
} from "@/lib/reports/data";
import {
  addRenewalDraft,
  closeProgram,
  useClosedPrograms,
  useRenewalDrafts,
} from "@/lib/reports/session";

export const Route = createFileRoute("/reports/expired-programs")({
  head: () => ({
    meta: [
      { title: "Expired programs · Rebate Ninja" },
      {
        name: "description",
        content:
          "Programs past their expiry date: which were renewed, which were closed and which still need action.",
      },
    ],
  }),
  component: ExpiredProgramsPage,
});

type ExpiredStatus = "Awaiting closure" | "Renewed" | "Closed";

type Row = {
  id: string;
  name: string;
  counterparty: string;
  type: ProgramType;
  expiry: string;
  renewalId: string | null;
  finalAccrual: number;
  finalAccrualDate: string;
  status: ExpiredStatus;
  owner: string;
};

/** Expired programs from the register, plus older programmes already archived out of it. */
const FROM_REGISTER: Array<
  Pick<Row, "id" | "renewalId" | "finalAccrualDate"> & { closed?: boolean }
> = [
  { id: "PRG-2025-00991", renewalId: "PRG-2026-01402", finalAccrualDate: "2026-09-01" },
  { id: "PRG-2026-00507", renewalId: "PRG-2026-00799", finalAccrualDate: "2026-10-01" },
  { id: "PRG-2025-00877", renewalId: "PRG-2026-00731", finalAccrualDate: "2026-10-01" },
  { id: "PRG-2025-00840", renewalId: null, finalAccrualDate: "2026-08-01" },
  { id: "PRG-2025-00812", renewalId: null, finalAccrualDate: "2026-01-01", closed: true },
];

const ARCHIVED: Row[] = [
  {
    id: "PRG-2025-00905",
    name: "Brightside Targeted Q2 2026",
    counterparty: "Brightside Stores",
    type: "Targeted",
    expiry: "2026-06-30",
    renewalId: null,
    finalAccrual: 9800,
    finalAccrualDate: "2026-07-01",
    status: "Awaiting closure",
    owner: "Marcus Lee",
  },
  {
    id: "PRG-2026-00466",
    name: "CEF Targeted Summer 2026",
    counterparty: "CEF",
    type: "Targeted",
    expiry: "2026-08-31",
    renewalId: null,
    finalAccrual: 6450,
    finalAccrualDate: "2026-09-01",
    status: "Awaiting closure",
    owner: "Priya Shah",
  },
  {
    id: "PRG-2025-00968",
    name: "Delta Components Q1 Rebate",
    counterparty: "Delta Components",
    type: "Fixed",
    expiry: "2026-03-31",
    renewalId: "PRG-2026-00258",
    finalAccrual: 7200,
    finalAccrualDate: "2026-04-01",
    status: "Renewed",
    owner: "Priya Shah",
  },
  {
    id: "PRG-2025-00950",
    name: "Kestrel Packaging Fixed 2025",
    counterparty: "Kestrel Packaging",
    type: "Fixed",
    expiry: "2026-03-31",
    renewalId: null,
    finalAccrual: 12100,
    finalAccrualDate: "2026-04-01",
    status: "Closed",
    owner: "Priya Shah",
  },
];

const ROWS: Row[] = [
  ...FROM_REGISTER.map(({ id, renewalId, finalAccrualDate, closed }) => {
    const d = programById(id)!;
    const status: ExpiredStatus = closed ? "Closed" : renewalId ? "Renewed" : "Awaiting closure";
    return {
      id,
      name: d.name,
      counterparty: d.counterparty,
      type: d.type,
      expiry: d.expiry,
      renewalId,
      finalAccrual: d.accrued,
      finalAccrualDate,
      status,
      owner: d.owner,
    };
  }),
  ...ARCHIVED,
];

const STATUS_TONE: Record<ExpiredStatus, Tone> = {
  "Awaiting closure": "warning",
  Renewed: "success",
  Closed: "neutral",
};

const FILTERS: ReportFilter<Row>[] = [
  { kind: "dateRange", key: "expiry", label: "Expiry date", get: (r) => r.expiry },
  {
    kind: "select",
    key: "renewal",
    label: "Renewal initiated",
    get: (r) => (r.renewalId ? "Yes" : "No"),
    options: ["Yes", "No"],
  },
  {
    kind: "select",
    key: "counterparty",
    label: "Counterparty",
    get: (r) => r.counterparty,
    all: "All counterparties",
  },
  {
    kind: "range",
    key: "days",
    label: "Days since expiry",
    get: (r) => daysSince(r.expiry),
    unit: "days",
  },
  {
    kind: "select",
    key: "type",
    label: "Program type",
    get: (r) => r.type,
    all: "All types",
    options: ["Fixed", "Growth", "Tiered", "Targeted", "MDF"],
  },
];

const EXPIRING_SOON_DAYS = 30;
const TYPES: ProgramType[] = ["Fixed", "Growth", "Tiered", "Targeted", "MDF"];

/** ISO date shifted by whole days (string maths in UTC so server and client agree). */
function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const addYears = (iso: string, n: number) =>
  addDays(`${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`, 0);

type RenewalDraft = {
  name: string;
  start: string;
  expiry: string;
  type: ProgramType;
  owner: string;
};

/** Last year's terms rolled forward one year: the starting point for the renewal. */
function renewalTerms(r: Row): RenewalDraft {
  const start = addDays(r.expiry, 1);
  const years = r.name.match(/\b(20\d\d)\b/g);
  const name = years
    ? r.name.replace(years[years.length - 1], String(Number(years[years.length - 1]) + 1))
    : `${r.name} (renewal)`;
  return { name, start, expiry: addDays(addYears(start, 1), -1), type: r.type, owner: r.owner };
}

function ExpiredProgramsPage() {
  const expiringSoon = PROGRAMS.filter(
    (d) =>
      d.status === "Active" &&
      daysUntil(d.expiry) >= 0 &&
      daysUntil(d.expiry) <= EXPIRING_SOON_DAYS,
  );
  // Renewals and closures are kept in the session store, so they survive navigating away and the
  // new renewal opens in the program quick view like any other program.
  const renewals = useRenewalDrafts();
  const closedIds = useClosedPrograms();
  const rows = useMemo<Row[]>(
    () =>
      ROWS.map((r) => {
        const renewal = renewals.find((p) => p.renewalOf === r.id);
        if (renewal) return { ...r, renewalId: renewal.id, status: "Renewed" };
        if (closedIds.includes(r.id)) return { ...r, status: "Closed" };
        return r;
      }),
    [renewals, closedIds],
  );
  const [renewing, setRenewing] = useState<Row | null>(null);
  const [draft, setDraft] = useState<RenewalDraft | null>(null);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState<Row | null>(null);

  const owners = Array.from(new Set(PROGRAMS.map((d) => d.owner))).sort();
  const nameError = draft && !draft.name.trim() ? "Enter a program name" : undefined;
  const dateError =
    draft && (!draft.start || !draft.expiry)
      ? "Enter both dates"
      : draft && draft.expiry <= draft.start
        ? "Expiry must be after the start date"
        : undefined;

  const openRenewal = (r: Row) => {
    setRenewing(r);
    setDraft(renewalTerms(r));
    setTried(false);
  };
  const closeRenewal = () => {
    if (saving) return;
    setRenewing(null);
    setDraft(null);
  };
  const createRenewal = () => {
    setTried(true);
    if (!renewing || !draft || nameError || dateError) return;
    setSaving(true);
    window.setTimeout(() => {
      const base = programById(renewing.id);
      const now = `${TODAY}T09:00`;
      const created = addRenewalDraft({
        renewalOf: renewing.id,
        name: draft.name.trim(),
        type: draft.type,
        direction: base?.direction ?? "Customer",
        counterparty: renewing.counterparty,
        buyer: base?.buyer ?? renewing.counterparty,
        seller: base?.seller ?? OUR_COMPANY,
        status: "Draft",
        start: draft.start,
        expiry: draft.expiry,
        autoRenew: base?.autoRenew ?? false,
        period: base?.period ?? "Annual",
        currency: "GBP",
        accrued: 0,
        owner: draft.owner,
        approval: "Pending",
        created: now,
        modified: now,
        members: 0,
        revenue: 0,
        claimed: 0,
        paid: 0,
      });
      notifySuccess(
        "Renewal draft created",
        `${created.id} · ${created.name} is in Draft, ready to submit for approval`,
      );
      setSaving(false);
      setRenewing(null);
      setDraft(null);
    }, 400);
  };
  const confirmClose = () => {
    if (!closing) return;
    closeProgram(closing.id);
    notifySuccess(
      "Program closed",
      `${closing.name}: final accrual of ${gbp(closing.finalAccrual)} is now locked`,
    );
    setClosing(null);
  };

  /** Related fields share a column so every field fits the card without sideways scrolling. */
  // Merged in this order (most natural first) only while the table is wider than its card.
  const STACK: Record<string, string[]> = {
    name: ["id"],
    counterparty: ["owner"],
    expiry: ["days"],
    renewal: ["renewalId"],
    accrual: ["accrualDate"],
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "id",
      header: "Program ID",
      sort: (r) => r.id,
      csv: (r) => r.id,
      cell: (r) => <ProgramLink id={r.id} />,
    },
    {
      key: "name",
      header: "Program name",
      className: "min-w-28",
      sort: (r) => r.name,
      csv: (r) => r.name,
      cell: (r) => r.name,
    },
    {
      key: "counterparty",
      header: "Counterparty",
      sort: (r) => r.counterparty,
      csv: (r) => r.counterparty,
      cell: (r) => r.counterparty,
    },
    {
      key: "expiry",
      header: "Expiry date",
      className: "whitespace-nowrap",
      sort: (r) => r.expiry,
      csv: (r) => r.expiry,
      cell: (r) => fmtDate(r.expiry),
    },
    {
      key: "days",
      header: "Days since expiry",
      align: "right",
      className: "tabular-nums",
      sort: (r) => daysSince(r.expiry),
      csv: (r) => daysSince(r.expiry),
      stackLabel: "Expired",
      cell: (r) => `${daysSince(r.expiry)} ${daysSince(r.expiry) === 1 ? "day" : "days"} ago`,
    },
    {
      key: "renewal",
      header: "Renewal initiated",
      sort: (r) => (r.renewalId ? 1 : 0),
      csv: (r) => (r.renewalId ? "Yes" : "No"),
      cell: (r) => (r.renewalId ? "Yes" : "No"),
    },
    {
      key: "renewalId",
      header: "Renewal program ID",
      sort: (r) => r.renewalId,
      csv: (r) => r.renewalId ?? "",
      cell: (r) => (r.renewalId ? <ProgramLink id={r.renewalId} /> : null),
    },
    {
      key: "accrual",
      header: "Final accrual value",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.finalAccrual,
      csv: (r) => r.finalAccrual,
      cell: (r) => gbp(r.finalAccrual),
    },
    {
      key: "accrualDate",
      header: "Final accrual date",
      className: "whitespace-nowrap",
      sort: (r) => r.finalAccrualDate,
      csv: (r) => r.finalAccrualDate,
      stackLabel: "Accrued",
      cell: (r) => fmtDate(r.finalAccrualDate),
    },
    {
      key: "status",
      header: "Status",
      sort: (r) => r.status,
      csv: (r) => r.status,
      cell: (r) => <StatusPill status={r.status} label={r.status} tone={STATUS_TONE[r.status]} />,
    },
    {
      key: "owner",
      header: "Program owner",
      sort: (r) => r.owner,
      csv: (r) => r.owner,
      stackLabel: "Owner:",
      cell: (r) => r.owner,
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.status === "Awaiting closure" ? (
          <div className="flex flex-col gap-2">
            <Btn
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => openRenewal(r)}
              aria-label={`Initiate renewal of ${r.name}`}
            >
              Initiate renewal
            </Btn>
            <Btn
              variant="subtle"
              size="sm"
              icon={Archive}
              onClick={() => setClosing(r)}
              aria-label={`Close ${r.name}`}
            >
              Close
            </Btn>
          </div>
        ) : null,
    },
  ];

  return (
    <SpecReport
      title="Expired programs"
      subtitle="Programs past their expiry date that were renewed, closed, or still need a renewal or close decision."
      rows={rows}
      below={
        <>
          <Drawer
            open={!!renewing}
            onClose={closeRenewal}
            title={renewing ? `Renew ${renewing.name}` : ""}
            subtitle="Pre-filled with last year's terms. Check them, then create the renewal as a draft."
            size="md"
            footer={
              <div className="flex justify-end gap-3">
                <Btn variant="subtle" onClick={closeRenewal} disabled={saving}>
                  Cancel
                </Btn>
                <Btn icon={RefreshCw} onClick={createRenewal} loading={saving}>
                  Create renewal draft
                </Btn>
              </div>
            }
          >
            {renewing && draft && (
              <form
                noValidate
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  createRenewal();
                }}
              >
                <p className="text-base text-muted-foreground">
                  Counterparty:{" "}
                  <span className="font-semibold text-foreground">{renewing.counterparty}</span>
                </p>
                <Field label="Program name" required error={tried ? nameError : undefined}>
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className={inputCls}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Effective start" required>
                    <input
                      type="date"
                      value={draft.start}
                      onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Expiry date" required error={tried ? dateError : undefined}>
                    <input
                      type="date"
                      value={draft.expiry}
                      min={draft.start || undefined}
                      onChange={(e) => setDraft({ ...draft, expiry: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Program type">
                    <select
                      value={draft.type}
                      onChange={(e) => setDraft({ ...draft, type: e.target.value as ProgramType })}
                      className={inputCls}
                    >
                      {TYPES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Program owner">
                    <select
                      value={draft.owner}
                      onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                      className={inputCls}
                    >
                      {owners.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <button type="submit" className="sr-only">
                  Create renewal draft
                </button>
              </form>
            )}
          </Drawer>
          <ConfirmDialog
            open={!!closing}
            title={closing ? `Close ${closing.name}?` : ""}
            description={
              closing
                ? `No renewal will be created. The final accrual of ${gbp(closing.finalAccrual)} is locked and the program can't be reopened.`
                : undefined
            }
            confirmLabel="Close program"
            tone="danger"
            onConfirm={confirmClose}
            onCancel={() => setClosing(null)}
          />
        </>
      }
      rowKey={(r) => r.id}
      noun="programs"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "days", dir: "desc" }}
      csvName="expired-programs"
      kpis={(rows) => [
        { label: "Expired programs", value: `${rows.length}` },
        {
          label: "Awaiting closure",
          value: `${rows.filter((r) => r.status === "Awaiting closure").length}`,
          hint: "No renewal or close action yet",
          tone: "warning",
        },
        {
          label: "Final accrual value",
          value: gbp(rows.reduce((n, r) => n + r.finalAccrual, 0)),
          tone: "navy",
        },
        {
          label: `Expiring in next ${EXPIRING_SOON_DAYS} days`,
          value: `${expiringSoon.length}`,
          hint: expiringSoon.length
            ? expiringSoon.map((d) => d.counterparty).join(", ")
            : "None due",
          tone: expiringSoon.length ? "danger" : "success",
          to: "/reports/renewal-pipeline",
          linkLabel: "Renewals",
        },
      ]}
    />
  );
}
