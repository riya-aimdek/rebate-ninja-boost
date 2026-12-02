import { createFileRoute } from "@tanstack/react-router";
import { StatusPill, Tag, type Tone } from "@/components/pricing/kit";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { programName, fmtDateTime } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/program-version-history")({
  head: () => ({
    meta: [
      { title: "Program version history · Rebate Ninja" },
      {
        name: "description",
        content:
          "Every saved change to every program (who changed what, when and why) for audits and disputes.",
      },
    ],
  }),
  component: ProgramVersionHistoryPage,
});

type ChangeType = "Create" | "Amend" | "Approve" | "Reject" | "Activate" | "Deactivate";
type VersionStatus = "Draft" | "Submitted" | "Approved" | "Superseded" | "Expired" | "Closed";

type Row = {
  programId: string;
  version: number;
  /** UTC timestamp. */
  at: string;
  by: string;
  change: ChangeType;
  field: string | null;
  previous: string | null;
  next: string | null;
  reason: string;
  status: VersionStatus;
};

const ROWS: Row[] = [
  {
    programId: "PRG-2026-00418",
    version: 1,
    at: "2026-01-04T09:15",
    by: "Sarah Jones",
    change: "Create",
    field: null,
    previous: null,
    next: null,
    reason: "New growth program",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00418",
    version: 2,
    at: "2026-01-06T11:02",
    by: "James Smith",
    change: "Approve",
    field: "Status",
    previous: "Submitted",
    next: "Approved",
    reason: "Within authority limit",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00418",
    version: 3,
    at: "2026-06-05T14:22",
    by: "Sarah Jones",
    change: "Amend",
    field: "Rate",
    previous: "3.00%",
    next: "3.50%",
    reason: "Annual rate review",
    status: "Approved",
  },
  {
    programId: "PRG-2026-00412",
    version: 1,
    at: "2026-01-01T10:00",
    by: "Sarah Jones",
    change: "Create",
    field: null,
    previous: null,
    next: null,
    reason: "New fixed program",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00412",
    version: 2,
    at: "2026-01-02T09:40",
    by: "James Smith",
    change: "Approve",
    field: "Status",
    previous: "Submitted",
    next: "Approved",
    reason: "Standard terms",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00412",
    version: 3,
    at: "2026-06-05T11:30",
    by: "Sarah Jones",
    change: "Amend",
    field: "Auto-renewal",
    previous: "No",
    next: "Yes",
    reason: "Customer request",
    status: "Approved",
  },
  {
    programId: "PRG-2026-00611",
    version: 1,
    at: "2026-01-22T09:40",
    by: "Marcus Lee",
    change: "Create",
    field: null,
    previous: null,
    next: null,
    reason: "New tiered volume program",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00611",
    version: 2,
    at: "2026-02-01T08:00",
    by: "System",
    change: "Activate",
    field: "Status",
    previous: "Approved",
    next: "Active",
    reason: "Effective start date reached",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00611",
    version: 3,
    at: "2026-08-14T12:00",
    by: "Marcus Lee",
    change: "Amend",
    field: "Tier 2 threshold",
    previous: "£100,000",
    next: "£90,000",
    reason: "Mid-year commercial review",
    status: "Approved",
  },
  {
    programId: "PRG-2026-00611",
    version: 4,
    at: "2026-10-26T15:05",
    by: "James Smith",
    change: "Reject",
    field: "Rate",
    previous: "3.00%",
    next: "4.00%",
    reason: "Rate exceeds authority limit",
    status: "Draft",
  },
  {
    programId: "PRG-2025-00991",
    version: 1,
    at: "2025-06-02T13:30",
    by: "Sarah Jones",
    change: "Create",
    field: null,
    previous: null,
    next: null,
    reason: "New growth program",
    status: "Superseded",
  },
  {
    programId: "PRG-2025-00991",
    version: 2,
    at: "2025-06-10T10:20",
    by: "James Smith",
    change: "Approve",
    field: "Status",
    previous: "Submitted",
    next: "Approved",
    reason: "Standard terms",
    status: "Superseded",
  },
  {
    programId: "PRG-2025-00991",
    version: 3,
    at: "2026-09-19T00:00",
    by: "System",
    change: "Deactivate",
    field: "Status",
    previous: "Active",
    next: "Expired",
    reason: "Expiry date reached",
    status: "Expired",
  },
  {
    programId: "PRG-2026-00752",
    version: 1,
    at: "2026-10-01T09:00",
    by: "James Smith",
    change: "Create",
    field: null,
    previous: null,
    next: null,
    reason: "New MDF for 2027",
    status: "Superseded",
  },
  {
    programId: "PRG-2026-00752",
    version: 2,
    at: "2026-10-21T17:10",
    by: "Anita Rao",
    change: "Reject",
    field: "Status",
    previous: "Submitted",
    next: "Rejected",
    reason: "MDF budget exceeds annual cap",
    status: "Draft",
  },
];

const CHANGE_TONE: Record<ChangeType, Tone> = {
  Create: "info",
  Amend: "brand",
  Approve: "success",
  Reject: "danger",
  Activate: "success",
  Deactivate: "neutral",
};

const FILTERS: ReportFilter<Row>[] = [
  {
    kind: "select",
    key: "program",
    label: "Program name",
    get: (r) => programName(r.programId),
    all: "All programs",
  },
  { kind: "dateRange", key: "at", label: "Changed date", get: (r) => r.at },
  { kind: "select", key: "by", label: "Changed by", get: (r) => r.by, all: "All users" },
  {
    kind: "select",
    key: "change",
    label: "Change type",
    get: (r) => r.change,
    all: "All types",
    options: ["Create", "Amend", "Approve", "Reject", "Activate", "Deactivate"],
  },
  {
    kind: "select",
    key: "field",
    label: "Field changed",
    get: (r) => r.field ?? "",
    all: "All fields",
  },
  {
    kind: "select",
    key: "status",
    label: "Version status",
    get: (r) => r.status,
    all: "All statuses",
    options: ["Draft", "Submitted", "Approved", "Superseded", "Expired", "Closed"],
  },
];

const blank = <span className="text-muted-foreground">None</span>;

/** Related fields share a column so every field fits the card without sideways scrolling. */
const STACK: Record<string, string[]> = {
  name: ["programId"],
  version: ["status"],
  at: ["by"],
  change: ["field"],
};

function ProgramVersionHistoryPage() {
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
      className: "min-w-28 font-medium",
      sort: (r) => programName(r.programId),
      csv: (r) => programName(r.programId),
      cell: (r) => programName(r.programId),
    },
    {
      key: "version",
      header: "Version",
      className: "tabular-nums font-semibold",
      sort: (r) => r.version,
      csv: (r) => r.version,
      cell: (r) => `v${r.version}`,
    },
    {
      key: "at",
      header: "Version timestamp",
      className: "whitespace-nowrap",
      sort: (r) => r.at,
      csv: (r) => `${r.at} UTC`,
      cell: (r) => `${fmtDateTime(r.at)} UTC`,
    },
    {
      key: "by",
      header: "Modified by",
      sort: (r) => r.by,
      csv: (r) => r.by,
      stackLabel: "By",
      cell: (r) => r.by,
    },
    {
      key: "change",
      header: "Change type",
      sort: (r) => r.change,
      csv: (r) => r.change,
      cell: (r) => <Tag tone={CHANGE_TONE[r.change]}>{r.change}</Tag>,
    },
    {
      key: "field",
      header: "Field changed",
      sort: (r) => r.field ?? "",
      csv: (r) => r.field ?? "",
      stackLabel: "Field:",
      cell: (r) => r.field,
    },
    {
      key: "previous",
      header: "Previous value",
      className: "tabular-nums",
      sort: (r) => r.previous ?? "",
      csv: (r) => r.previous ?? "",
      cell: (r) => r.previous ?? blank,
    },
    {
      key: "next",
      header: "New value",
      className: "tabular-nums font-semibold",
      sort: (r) => r.next ?? "",
      csv: (r) => r.next ?? "",
      cell: (r) => r.next ?? blank,
    },
    {
      key: "reason",
      header: "Change reason",
      className: "min-w-40",
      sort: (r) => r.reason,
      csv: (r) => r.reason,
      cell: (r) => r.reason,
    },
    {
      key: "status",
      header: "Version status",
      sort: (r) => r.status,
      csv: (r) => r.status,
      cell: (r) => <StatusPill status={r.status} />,
    },
  ];

  return (
    <SpecReport
      title="Program version history"
      subtitle="Every saved change to a program: who made it, when, the old and new values, and why. Use it to prove what was agreed at any point."
      rows={ROWS}
      rowKey={(r) => `${r.programId}|${r.version}`}
      noun="changes"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "at", dir: "desc" }}
      csvName="program-version-history"
      kpis={(rows) => [
        { label: "Changes", value: `${rows.length}` },
        {
          label: "Programs affected",
          value: `${new Set(rows.map((r) => r.programId)).size}`,
          tone: "navy",
        },
        {
          label: "Amendments",
          value: `${rows.filter((r) => r.change === "Amend").length}`,
          tone: "brand",
        },
        {
          label: "Rejections",
          value: `${rows.filter((r) => r.change === "Reject").length}`,
          tone: "danger",
        },
      ]}
    />
  );
}
