import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { LinkBtn, StatusPill, type Tone } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { PROGRAMS, programById, daysSince, daysUntil, gbp, type ProgramType } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/expired-programs")({
  head: () => ({
    meta: [
      { title: "Expired programs · Rebate Ninja" },
      { name: "description", content: "Programs past their expiry date: which were renewed, which were closed and which still need action." },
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
const FROM_REGISTER: Array<Pick<Row, "id" | "renewalId" | "finalAccrualDate"> & { closed?: boolean }> = [
  { id: "PRG-2025-00991", renewalId: "PRG-2026-01402", finalAccrualDate: "2026-09-01" },
  { id: "PRG-2026-00507", renewalId: "PRG-2026-00799", finalAccrualDate: "2026-10-01" },
  { id: "PRG-2025-00877", renewalId: "PRG-2026-00731", finalAccrualDate: "2026-10-01" },
  { id: "PRG-2025-00840", renewalId: null, finalAccrualDate: "2026-08-01" },
  { id: "PRG-2025-00812", renewalId: null, finalAccrualDate: "2026-01-01", closed: true },
];

const ARCHIVED: Row[] = [
  { id: "PRG-2025-00905", name: "Brightside Targeted Q2 2026", counterparty: "Brightside Stores", type: "Targeted", expiry: "2026-06-30", renewalId: null, finalAccrual: 9800, finalAccrualDate: "2026-07-01", status: "Awaiting closure", owner: "Marcus Lee" },
  { id: "PRG-2026-00466", name: "CEF Targeted Summer 2026", counterparty: "CEF", type: "Targeted", expiry: "2026-08-31", renewalId: null, finalAccrual: 6450, finalAccrualDate: "2026-09-01", status: "Awaiting closure", owner: "Priya Shah" },
  { id: "PRG-2025-00968", name: "Delta Components Q1 Rebate", counterparty: "Delta Components", type: "Fixed", expiry: "2026-03-31", renewalId: "PRG-2026-00258", finalAccrual: 7200, finalAccrualDate: "2026-04-01", status: "Renewed", owner: "Priya Shah" },
  { id: "PRG-2025-00950", name: "Kestrel Packaging Fixed 2025", counterparty: "Kestrel Packaging", type: "Fixed", expiry: "2026-03-31", renewalId: null, finalAccrual: 12100, finalAccrualDate: "2026-04-01", status: "Closed", owner: "Priya Shah" },
];

const ROWS: Row[] = [
  ...FROM_REGISTER.map(({ id, renewalId, finalAccrualDate, closed }) => {
    const d = programById(id)!;
    const status: ExpiredStatus = closed ? "Closed" : renewalId ? "Renewed" : "Awaiting closure";
    return { id, name: d.name, counterparty: d.counterparty, type: d.type, expiry: d.expiry, renewalId, finalAccrual: d.accrued, finalAccrualDate, status, owner: d.owner };
  }),
  ...ARCHIVED,
];

const STATUS_TONE: Record<ExpiredStatus, Tone> = {
  "Awaiting closure": "warning",
  "Renewed": "success",
  "Closed": "neutral",
};

const FILTERS: ReportFilter<Row>[] = [
  { kind: "dateRange", key: "expiry", label: "Expiry date", get: (r) => r.expiry },
  { kind: "select", key: "renewal", label: "Renewal initiated", get: (r) => (r.renewalId ? "Yes" : "No"), options: ["Yes", "No"] },
  { kind: "select", key: "counterparty", label: "Counterparty", get: (r) => r.counterparty, all: "All counterparties" },
  { kind: "range", key: "days", label: "Days since expiry", get: (r) => daysSince(r.expiry), unit: "days" },
  { kind: "select", key: "type", label: "Program type", get: (r) => r.type, all: "All types", options: ["Fixed", "Growth", "Tiered", "Targeted", "MDF"] },
];

const EXPIRING_SOON_DAYS = 30;

function ExpiredProgramsPage() {
  const expiringSoon = PROGRAMS.filter((d) => d.status === "Active" && daysUntil(d.expiry) >= 0 && daysUntil(d.expiry) <= EXPIRING_SOON_DAYS);

  const columns: ReportColumn<Row>[] = [
    { key: "id", header: "Program ID", sort: (r) => r.id, csv: (r) => r.id, cell: (r) => <ProgramLink id={r.id} /> },
    { key: "name", header: "Program name", className: "min-w-56", sort: (r) => r.name, csv: (r) => r.name, cell: (r) => r.name },
    { key: "counterparty", header: "Counterparty", sort: (r) => r.counterparty, csv: (r) => r.counterparty, cell: (r) => r.counterparty },
    { key: "expiry", header: "Expiry date", className: "whitespace-nowrap", sort: (r) => r.expiry, csv: (r) => r.expiry, cell: (r) => fmtDate(r.expiry) },
    {
      key: "days",
      header: "Days since expiry",
      align: "right",
      className: "tabular-nums",
      sort: (r) => daysSince(r.expiry),
      csv: (r) => daysSince(r.expiry),
      cell: (r) => `${daysSince(r.expiry)} days`,
    },
    { key: "renewal", header: "Renewal initiated", sort: (r) => (r.renewalId ? 1 : 0), csv: (r) => (r.renewalId ? "Yes" : "No"), cell: (r) => (r.renewalId ? "Yes" : "No") },
    { key: "renewalId", header: "Renewal program ID", sort: (r) => r.renewalId, csv: (r) => r.renewalId ?? "", cell: (r) => (r.renewalId ? <ProgramLink id={r.renewalId} /> : <span className="text-muted-foreground">—</span>) },
    { key: "accrual", header: "Final accrual value", align: "right", className: "tabular-nums font-semibold", sort: (r) => r.finalAccrual, csv: (r) => r.finalAccrual, cell: (r) => gbp(r.finalAccrual) },
    { key: "accrualDate", header: "Final accrual date", className: "whitespace-nowrap", sort: (r) => r.finalAccrualDate, csv: (r) => r.finalAccrualDate, cell: (r) => fmtDate(r.finalAccrualDate) },
    { key: "status", header: "Status", sort: (r) => r.status, csv: (r) => r.status, cell: (r) => <StatusPill status={r.status} label={r.status} tone={STATUS_TONE[r.status]} /> },
    { key: "owner", header: "Program owner", sort: (r) => r.owner, csv: (r) => r.owner, cell: (r) => r.owner },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.status === "Awaiting closure" ? (
          <LinkBtn to="/rebate-modeling" variant="outline" size="sm" icon={RefreshCw}>
            Initiate renewal
          </LinkBtn>
        ) : null,
    },
  ];

  return (
    <SpecReport
      title="Expired programs"
      subtitle="Programs past their expiry date that were renewed, closed, or still need a renewal or close decision."
      rows={ROWS}
      rowKey={(r) => r.id}
      noun="programs"
      columns={columns}
      filters={FILTERS}
      defaultSort={{ key: "days", dir: "desc" }}
      csvName="expired-programs"
      kpis={(rows) => [
        { label: "Expired programs", value: `${rows.length}` },
        { label: "Awaiting closure", value: `${rows.filter((r) => r.status === "Awaiting closure").length}`, hint: "No renewal or close action yet", tone: "warning" },
        { label: "Final accrual value", value: gbp(rows.reduce((n, r) => n + r.finalAccrual, 0)), tone: "navy" },
        {
          label: `Expiring in next ${EXPIRING_SOON_DAYS} days`,
          value: `${expiringSoon.length}`,
          hint: expiringSoon.length ? expiringSoon.map((d) => d.counterparty).join(", ") : "None due",
          tone: expiringSoon.length ? "danger" : "success",
          to: "/reports/renewal-pipeline",
          linkLabel: "Renewals",
        },
      ]}
    />
  );
}
