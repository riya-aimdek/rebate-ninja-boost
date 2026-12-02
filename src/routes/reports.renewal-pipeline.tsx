import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Check } from "lucide-react";
import { useMemo, useState } from "react";
import { useRenewalDrafts } from "@/lib/reports/session";
import { Btn, Flag, StatusPill, notifySuccess, type Tone } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import { SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { programById, daysSince, daysUntil } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/renewal-pipeline")({
  head: () => ({
    meta: [
      { title: "Program renewal pipeline · Rebate Ninja" },
      {
        name: "description",
        content:
          "Every program up for renewal, with renewal status, days to expiry and lapse risk.",
      },
    ],
  }),
  component: RenewalPipelinePage,
});

type RenewalStatus = "Not started" | "Draft" | "Submitted" | "Approved";
type Risk = "High" | "Medium" | "Low";

type Row = {
  originalId: string;
  name: string;
  counterparty: string;
  expiry: string;
  renewalId: string | null;
  renewalStatus: RenewalStatus;
  owner: string;
  lastUpdate: string;
};

const SEED: Array<Pick<Row, "originalId" | "renewalId" | "renewalStatus" | "lastUpdate">> = [
  {
    originalId: "PRG-2025-00991",
    renewalId: "PRG-2026-01402",
    renewalStatus: "Draft",
    lastUpdate: "2026-10-12",
  },
  {
    originalId: "PRG-2026-00412",
    renewalId: "PRG-2026-00788",
    renewalStatus: "Approved",
    lastUpdate: "2026-10-22",
  },
  {
    originalId: "PRG-2025-00877",
    renewalId: "PRG-2026-00731",
    renewalStatus: "Submitted",
    lastUpdate: "2026-10-24",
  },
  {
    originalId: "PRG-2026-00507",
    renewalId: "PRG-2026-00799",
    renewalStatus: "Approved",
    lastUpdate: "2026-09-29",
  },
  {
    originalId: "PRG-2026-00265",
    renewalId: null,
    renewalStatus: "Not started",
    lastUpdate: "2026-07-08",
  },
  {
    originalId: "PRG-2025-00840",
    renewalId: null,
    renewalStatus: "Not started",
    lastUpdate: "2026-08-02",
  },
  {
    originalId: "PRG-2026-00215",
    renewalId: "PRG-2026-00791",
    renewalStatus: "Submitted",
    lastUpdate: "2026-10-19",
  },
  {
    originalId: "PRG-2026-00244",
    renewalId: "PRG-2026-00795",
    renewalStatus: "Draft",
    lastUpdate: "2026-10-05",
  },
  {
    originalId: "PRG-2026-00418",
    renewalId: "PRG-2026-00802",
    renewalStatus: "Draft",
    lastUpdate: "2026-10-26",
  },
  {
    originalId: "PRG-2026-00330",
    renewalId: null,
    renewalStatus: "Not started",
    lastUpdate: "2026-10-15",
  },
  {
    originalId: "PRG-2026-00611",
    renewalId: null,
    renewalStatus: "Not started",
    lastUpdate: "2026-08-14",
  },
];

const ROWS: Row[] = SEED.map((s) => {
  const d = programById(s.originalId)!;
  return { ...s, name: d.name, counterparty: d.counterparty, expiry: d.expiry, owner: d.owner };
});

/** Lapse risk: approved renewals are safe; otherwise the closer the expiry and the earlier the renewal stage, the higher the risk. */
function lapseRisk(r: Row): Risk {
  if (r.renewalStatus === "Approved") return "Low";
  const days = daysUntil(r.expiry);
  if (days < 0) return "High";
  if (r.renewalStatus === "Submitted") return days <= 30 ? "Medium" : "Low";
  if (days <= 30) return "High";
  return days <= 90 ? "Medium" : "Low";
}
const RISK_TONE: Record<Risk, Tone> = { High: "danger", Medium: "warning", Low: "success" };
const RISK_ORDER: Record<Risk, number> = { High: 1, Medium: 2, Low: 3 };
const STATUS_ORDER: Record<RenewalStatus, number> = {
  "Not started": 0,
  Draft: 1,
  Submitted: 2,
  Approved: 3,
};
const STATUS_TONE: Record<RenewalStatus, Tone> = {
  "Not started": "neutral",
  Draft: "neutral",
  Submitted: "warning",
  Approved: "success",
};

/** "−2 days (expired)" / "45 days", with a true minus sign. */
function daysLabel(n: number) {
  return n < 0 ? `−${Math.abs(n)} days (expired)` : `${n} days`;
}

const FILTERS: ReportFilter<Row>[] = [
  { kind: "text", key: "name", label: "Program name", get: (r) => r.name },
  { kind: "dateRange", key: "expiry", label: "Expiry date", get: (r) => r.expiry },
  {
    kind: "select",
    key: "status",
    label: "Renewal status",
    get: (r) => r.renewalStatus,
    all: "All statuses",
    options: ["Not started", "Draft", "Submitted", "Approved"],
  },
  { kind: "select", key: "owner", label: "Program owner", get: (r) => r.owner, all: "All owners" },
  {
    kind: "range",
    key: "days",
    label: "Days to expiry",
    get: (r) => daysUntil(r.expiry),
    unit: "days",
  },
];

function RenewalPipelinePage() {
  const [reminded, setReminded] = useState<Set<string>>(new Set());
  // Renewal drafts started from the Expired programs report join the pipeline as Draft.
  const drafts = useRenewalDrafts();
  const rows = useMemo<Row[]>(() => {
    const draftFor = (id: string) => drafts.find((p) => p.renewalOf === id);
    const merged = ROWS.map((r) => {
      const p = draftFor(r.originalId);
      return p
        ? {
            ...r,
            renewalId: p.id,
            renewalStatus: "Draft" as const,
            lastUpdate: p.modified.slice(0, 10),
          }
        : r;
    });
    const extra = drafts
      .filter((p) => !ROWS.some((r) => r.originalId === p.renewalOf))
      .flatMap((p) => {
        const o = programById(p.renewalOf);
        return o
          ? [
              {
                originalId: o.id,
                name: o.name,
                counterparty: o.counterparty,
                expiry: o.expiry,
                owner: o.owner,
                renewalId: p.id,
                renewalStatus: "Draft" as const,
                lastUpdate: p.modified.slice(0, 10),
              },
            ]
          : [];
      });
    return [...merged, ...extra];
  }, [drafts]);

  const remind = (r: Row) => {
    setReminded((cur) => new Set(cur).add(r.originalId));
    notifySuccess(
      `Reminder sent to ${r.owner}`,
      `${r.name}: renewal ${r.renewalStatus.toLowerCase()}, last updated ${daysSince(r.lastUpdate)} days ago`,
    );
  };

  /** Related fields share a column so every field fits the card without sideways scrolling. */
  const STACK: Record<string, string[]> = {
    name: ["originalId", "counterparty"],
    status: ["renewalId"],
    days: ["expiry"],
    owner: ["lastUpdate"],
  };
  const columns: ReportColumn<Row>[] = [
    {
      key: "originalId",
      header: "Original program ID",
      sort: (r) => r.originalId,
      csv: (r) => r.originalId,
      cell: (r) => <ProgramLink id={r.originalId} />,
    },
    {
      key: "name",
      header: "Original program name",
      className: "min-w-28 font-medium",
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
      header: "Original expiry",
      className: "whitespace-nowrap",
      sort: (r) => r.expiry,
      csv: (r) => r.expiry,
      stackLabel: "Expiry",
      cell: (r) => fmtDate(r.expiry),
    },
    {
      key: "renewalId",
      header: "Renewal program ID",
      sort: (r) => r.renewalId ?? "",
      csv: (r) => r.renewalId ?? "",
      cell: (r) =>
        r.renewalId ? (
          <ProgramLink id={r.renewalId} />
        ) : (
          <span className="text-muted-foreground">No renewal yet</span>
        ),
    },
    {
      key: "status",
      header: "Renewal status",
      sort: (r) => STATUS_ORDER[r.renewalStatus],
      csv: (r) => r.renewalStatus,
      cell: (r) => (
        <StatusPill
          status={r.renewalStatus}
          tone={STATUS_TONE[r.renewalStatus]}
          label={r.renewalStatus}
        />
      ),
    },
    {
      key: "days",
      header: "Days to expiry",
      align: "right",
      sort: (r) => daysUntil(r.expiry),
      csv: (r) => daysUntil(r.expiry),
      cell: (r) => (
        <span
          className={`tabular-nums ${daysUntil(r.expiry) < 0 ? "font-semibold text-destructive" : ""}`}
        >
          {daysLabel(daysUntil(r.expiry))}
        </span>
      ),
    },
    {
      key: "risk",
      header: "Lapse risk",
      sort: (r) => RISK_ORDER[lapseRisk(r)],
      csv: lapseRisk,
      cell: (r) => <Flag tone={RISK_TONE[lapseRisk(r)]}>{lapseRisk(r)}</Flag>,
    },
    {
      key: "owner",
      header: "Program owner",
      sort: (r) => r.owner,
      csv: (r) => r.owner,
      cell: (r) => r.owner,
    },
    {
      key: "lastUpdate",
      header: "Last update",
      className: "whitespace-nowrap",
      sort: (r) => r.lastUpdate,
      csv: (r) => r.lastUpdate,
      stackLabel: "Updated",
      cell: (r) => fmtDate(r.lastUpdate),
    },
    {
      key: "action",
      header: <span className="sr-only">Actions</span>,
      label: "Actions",
      cell: (r) =>
        r.renewalStatus === "Approved" ? null : reminded.has(r.originalId) ? (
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
            aria-label={`Send reminder to ${r.owner} about ${r.name}`}
          >
            Send reminder
          </Btn>
        ),
    },
  ];

  return (
    <SpecReport
      title="Program renewal pipeline"
      subtitle="Every program up for renewal (on track, stuck or gone quiet), so you can focus on the ones most likely to lapse."
      rows={rows}
      rowKey={(r) => r.originalId}
      noun="renewals"
      columns={columns}
      stack={STACK}
      filters={FILTERS}
      defaultSort={{ key: "days", dir: "asc" }}
      csvName="program-renewal-pipeline"
      kpis={(rows) => [
        { label: "Renewals tracked", value: `${rows.length}` },
        {
          label: "High lapse risk",
          value: `${rows.filter((r) => lapseRisk(r) === "High").length}`,
          tone: "danger",
        },
        {
          label: "Expired, not yet renewed",
          value: `${rows.filter((r) => daysUntil(r.expiry) < 0 && r.renewalStatus !== "Approved").length}`,
          tone: "warning",
        },
        {
          label: "Renewals approved",
          value: `${rows.filter((r) => r.renewalStatus === "Approved").length}`,
          tone: "success",
        },
      ]}
    />
  );
}
