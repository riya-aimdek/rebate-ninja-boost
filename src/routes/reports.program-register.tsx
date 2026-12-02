import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { Btn, StatusPill, Tag } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type FilterState,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import { PROGRAMS, TODAY, fmtDateTime, gbp, type Program } from "@/lib/reports/data";
import { printReport } from "@/lib/reports/print";

export const Route = createFileRoute("/reports/program-register")({
  head: () => ({
    meta: [
      { title: "Program register · Rebate Ninja" },
      {
        name: "description",
        content:
          "Every rebate program (active, draft and expired) with members, revenue and rebate from accrued to paid.",
      },
    ],
  }),
  component: ProgramRegisterPage,
});

const outstanding = (d: Program) => Math.round((d.claimed - d.paid) * 100) / 100;
const period = (d: Program) => `${fmtDate(d.start)} to ${fmtDate(d.expiry)}`;
const sum = (rows: Program[], f: (d: Program) => number) => rows.reduce((n, d) => n + f(d), 0);
const plural = (n: number) => `${n} ${n === 1 ? "program" : "programs"}`;

const FILTERS: ReportFilter<Program>[] = [
  {
    kind: "text",
    key: "q",
    label: "Program",
    get: (d) => `${d.name} ${d.id}`,
    placeholder: "Name or ID",
  },
  { kind: "select", key: "status", label: "Status", get: (d) => d.status, all: "All statuses" },
  {
    kind: "dateRange",
    key: "period",
    label: "Program period",
    get: (d) => d.start,
    span: (d) => [d.start, d.expiry],
  },
  {
    kind: "select",
    key: "frequency",
    label: "Frequency",
    get: (d) => d.period,
    all: "All frequencies",
    options: ["Monthly", "Quarterly", "Annual"],
  },
  {
    kind: "select",
    key: "type",
    label: "Program type",
    get: (d) => d.type,
    all: "All types",
    options: ["Fixed", "Growth", "Tiered", "Targeted", "MDF"],
  },
  { kind: "select", key: "owner", label: "Program owner", get: (d) => d.owner, all: "All owners" },
  { kind: "select", key: "buyer", label: "Buyer entity", get: (d) => d.buyer, all: "All buyers" },
  {
    kind: "select",
    key: "seller",
    label: "Seller entity",
    get: (d) => d.seller,
    all: "All sellers",
  },
  {
    kind: "select",
    key: "approval",
    label: "Approval status",
    get: (d) => d.approval,
    all: "All",
    options: ["Approved", "Pending", "Rejected"],
  },
  { kind: "dateRange", key: "expiry", label: "Expiry date", get: (d) => d.expiry },
];

const money = (
  key: string,
  header: string,
  get: (d: Program) => number,
  strong = false,
): ReportColumn<Program> => ({
  key,
  header,
  align: "right",
  className: `tabular-nums whitespace-nowrap ${strong ? "font-semibold" : ""}`,
  sort: get,
  csv: (d) => get(d).toFixed(2),
  cell: (d) => gbp(get(d), 2),
});

const COLUMNS: ReportColumn<Program>[] = [
  {
    key: "id",
    header: "Program ID",
    sort: (d) => d.id,
    csv: (d) => d.id,
    cell: (d) => <ProgramLink id={d.id} />,
  },
  {
    key: "name",
    header: "Program name",
    className: "min-w-56 font-medium",
    sort: (d) => d.name,
    csv: (d) => d.name,
    cell: (d) => d.name,
  },
  {
    key: "type",
    header: "Program type",
    sort: (d) => d.type,
    csv: (d) => d.type,
    cell: (d) => <Tag>{d.type}</Tag>,
  },
  {
    key: "frequency",
    header: "Frequency",
    sort: (d) => d.period,
    csv: (d) => d.period,
    cell: (d) => d.period,
  },
  {
    key: "buyer",
    header: "Buyer entity",
    className: "whitespace-nowrap",
    sort: (d) => d.buyer,
    csv: (d) => d.buyer,
    cell: (d) => d.buyer,
  },
  {
    key: "seller",
    header: "Seller entity",
    className: "whitespace-nowrap",
    sort: (d) => d.seller,
    csv: (d) => d.seller,
    cell: (d) => d.seller,
  },
  {
    key: "owner",
    header: "Program owner",
    className: "whitespace-nowrap",
    sort: (d) => d.owner,
    csv: (d) => d.owner,
    cell: (d) => d.owner,
  },
  {
    key: "status",
    header: "Status",
    sort: (d) => d.status,
    csv: (d) => d.status,
    cell: (d) => <StatusPill status={d.status} />,
  },
  {
    key: "approval",
    header: "Approval status",
    sort: (d) => d.approval,
    csv: (d) => d.approval,
    cell: (d) => <StatusPill status={d.approval} />,
  },
  {
    key: "start",
    header: "Effective start",
    className: "whitespace-nowrap",
    sort: (d) => d.start,
    csv: (d) => d.start,
    cell: (d) => fmtDate(d.start),
  },
  {
    key: "expiry",
    header: "Expiry date",
    className: "whitespace-nowrap",
    sort: (d) => d.expiry,
    csv: (d) => d.expiry,
    cell: (d) => fmtDate(d.expiry),
  },
  {
    key: "autoRenew",
    header: "Auto-renewal",
    sort: (d) => (d.autoRenew ? 1 : 0),
    csv: (d) => (d.autoRenew ? "Yes" : "No"),
    cell: (d) => (d.autoRenew ? "Yes" : "No"),
  },
  {
    key: "currency",
    header: "Currency",
    sort: (d) => d.currency,
    csv: (d) => d.currency,
    cell: (d) => d.currency,
  },
  {
    key: "created",
    header: "Created",
    className: "whitespace-nowrap text-muted-foreground",
    sort: (d) => d.created,
    csv: (d) => d.created,
    cell: (d) => fmtDateTime(d.created),
  },
  {
    key: "modified",
    header: "Last modified",
    className: "whitespace-nowrap text-muted-foreground",
    sort: (d) => d.modified,
    csv: (d) => d.modified,
    cell: (d) => fmtDateTime(d.modified),
  },
  {
    key: "members",
    header: "Members",
    align: "right",
    className: "tabular-nums",
    sort: (d) => d.members,
    csv: (d) => d.members,
    cell: (d) => d.members.toLocaleString("en-GB"),
  },
  money("revenue", "Total revenue", (d) => d.revenue),
  money("accrued", "Accrued rebate", (d) => d.accrued, true),
  money("claimed", "Claimed rebate", (d) => d.claimed),
  money("paid", "Paid rebate", (d) => d.paid),
  {
    ...money("outstanding", "Outstanding", outstanding),
    cell: (d) =>
      outstanding(d) > 0 ? (
        <span className="font-semibold text-warning-foreground">{gbp(outstanding(d), 2)}</span>
      ) : (
        gbp(0, 2)
      ),
  },
];
/** Columns before Members, spanned by the Totals label. */
const LABEL_SPAN = COLUMNS.findIndex((c) => c.key === "members");

function exportPdf(rows: Program[]) {
  if (rows.length === 0) {
    toast.error("Nothing to export", {
      description: "No programs match the current filters. Clear filters and try again.",
    });
    return;
  }
  printReport({
    title: "Program register",
    subtitle: `${plural(rows.length)} · exported ${fmtDate(TODAY)}`,
    fileName: `program-register-${TODAY}`,
    columns: [
      { label: "Program ID" },
      { label: "Program name" },
      { label: "Type" },
      { label: "Frequency" },
      { label: "Period" },
      { label: "Status" },
      { label: "Members", right: true },
      { label: "Total revenue", right: true },
      { label: "Accrued", right: true },
      { label: "Claimed", right: true },
      { label: "Paid", right: true },
      { label: "Outstanding", right: true },
    ],
    rows: rows.map((d) => [
      d.id,
      d.name,
      d.type,
      d.period,
      period(d),
      d.status,
      d.members.toLocaleString("en-GB"),
      gbp(d.revenue, 2),
      gbp(d.accrued, 2),
      gbp(d.claimed, 2),
      gbp(d.paid, 2),
      gbp(outstanding(d), 2),
    ]),
    foot: {
      label: `Totals (${plural(rows.length)})`,
      span: 6,
      cells: [
        sum(rows, (d) => d.members).toLocaleString("en-GB"),
        gbp(
          sum(rows, (d) => d.revenue),
          2,
        ),
        gbp(
          sum(rows, (d) => d.accrued),
          2,
        ),
        gbp(
          sum(rows, (d) => d.claimed),
          2,
        ),
        gbp(
          sum(rows, (d) => d.paid),
          2,
        ),
        gbp(sum(rows, outstanding), 2),
      ],
    },
  });
}

function ProgramRegisterPage() {
  const [filters, setFilters] = useState<FilterState>({});

  return (
    <SpecReport
      title="Program register"
      subtitle="Every rebate program (active, draft and expired) with its members, revenue and rebate from accrued to paid."
      rows={PROGRAMS}
      rowKey={(d) => d.id}
      noun="programs"
      columns={COLUMNS}
      filters={FILTERS}
      filterState={filters}
      onFilterState={setFilters}
      defaultSort={{ key: "revenue", dir: "desc" }}
      csvName="program-register"
      actions={(shown) => (
        <Btn
          variant="subtle"
          icon={FileDown}
          onClick={() => exportPdf(shown)}
          disabled={shown.length === 0}
        >
          Export PDF
        </Btn>
      )}
      kpis={(rows) => [
        { label: "Programs", value: `${rows.length}` },
        {
          label: "Active programs",
          value: `${rows.filter((d) => d.status === "Active").length}`,
          tone: "success",
        },
        { label: "Total accrued", value: gbp(sum(rows, (d) => d.accrued)), tone: "navy" },
        {
          label: "Outstanding",
          value: gbp(sum(rows, outstanding)),
          tone: "warning",
          hint: "Claimed but not yet paid",
        },
      ]}
      footer={(rows) => (
        <tr>
          <FootLabel colSpan={LABEL_SPAN}>Totals ({plural(rows.length)})</FootLabel>
          <FootCell>{sum(rows, (d) => d.members).toLocaleString("en-GB")}</FootCell>
          <FootCell>
            {gbp(
              sum(rows, (d) => d.revenue),
              2,
            )}
          </FootCell>
          <FootCell>
            {gbp(
              sum(rows, (d) => d.accrued),
              2,
            )}
          </FootCell>
          <FootCell>
            {gbp(
              sum(rows, (d) => d.claimed),
              2,
            )}
          </FootCell>
          <FootCell>
            {gbp(
              sum(rows, (d) => d.paid),
              2,
            )}
          </FootCell>
          <FootCell>{gbp(sum(rows, outstanding), 2)}</FootCell>
        </tr>
      )}
    />
  );
}
