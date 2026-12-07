import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileDown,
  Play,
  RotateCcw,
  SearchX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { printReport } from "@/lib/reports/print";
import { ReportShell, FilterBar, Field, fmtDate, inputCls } from "@/components/ReportShell";
import { gbp } from "@/lib/reports/data";
import { MultiSelect } from "@/components/reports/MultiSelect";
import {
  Btn,
  DataTable,
  EmptyState,
  Skeleton,
  notifySuccess,
  type Column,
} from "@/components/pricing/kit";
import { TODAY, downloadCsv } from "@/lib/pricing/csv";

/** Report money: GBP with pence, matching the other rebate reports. */
const money2 = (n: number) => gbp(n, 2);

export const Route = createFileRoute("/reports/custom")({
  head: () => ({
    meta: [
      { title: "Custom report · Rebate Ninja" },
      {
        name: "description",
        content:
          "Build an ad hoc rebate report: group by account or program, by period, with accrued or paid earnings.",
      },
    ],
  }),
  component: CustomReportPage,
});

/* ------------------------------------------------------------------ */
/* Demo data: monthly invoice totals per account and program           */
/* ------------------------------------------------------------------ */

const ACCOUNTS: { id: string; name: string }[] = [
  { id: "155833", name: "A. Webb Electrical Wholesalers Group Ltd" },
  { id: "155834", name: "Acme Retail Ltd" },
  { id: "193027", name: "Aquaserv Energy Services LLC" },
  { id: "193028", name: "Aquaserv Energy Services LLC (Candler, NC)" },
  { id: "193029", name: "Aquaserv Energy Services LLC (Cold Spring, MN)" },
  { id: "193030", name: "Aquaserv Energy Services LLC (Detroit, MI)" },
  { id: "155840", name: "Bright Home Traders" },
  { id: "155841", name: "Cleveland Clinic" },
  { id: "155842", name: "ElectroMart India" },
  { id: "155843", name: "HCA Healthcare" },
  { id: "155844", name: "Northwind Building Supplies" },
  { id: "155845", name: "Summit Industrial Distribution" },
];

const PROGRAMS: { id: string; name: string; rate: number; start: string; end: string }[] = [
  {
    id: "PRG-1001",
    name: "Clearwater Regional Incentive per ROC 2026",
    rate: 0.02,
    start: "2026-01-01",
    end: "2026-12-31",
  },
  {
    id: "PRG-1002",
    name: "Clearwater Hygiene Global Volume Rebate 2026",
    rate: 0.035,
    start: "2026-01-01",
    end: "2026-12-31",
  },
  {
    id: "PRG-1003",
    name: "Clearwater Hygiene Specialty Rebate H2 2025",
    rate: 0.04,
    start: "2025-07-01",
    end: "2025-12-31",
  },
  { id: "PRG-1004", name: "Edmund Program", rate: 0.015, start: "2025-01-01", end: "2026-12-31" },
  {
    id: "PRG-1005",
    name: "Harvest Valley Spring Season Volume 2026",
    rate: 0.03,
    start: "2026-03-01",
    end: "2026-06-30",
  },
  {
    id: "PRG-1006",
    name: "Hollister Materials Annual Revenue Rebate 2025",
    rate: 0.025,
    start: "2025-01-01",
    end: "2025-12-31",
  },
  {
    id: "PRG-1007",
    name: "Summit Growth Incentive 2026",
    rate: 0.05,
    start: "2026-01-01",
    end: "2026-12-31",
  },
];

/** Earnings are paid quarterly in arrears: everything up to this month has been settled. */
const PAID_THROUGH = "2026-06";

type Txn = {
  account: string;
  program: string;
  month: string;
  date: string;
  revenue: number;
  accrued: number;
  paid: number;
};

const TXNS: Txn[] = (() => {
  const out: Txn[] = [];
  const [ty, tm] = TODAY.split("-").map(Number);
  ACCOUNTS.forEach((a, ai) =>
    PROGRAMS.forEach((p, pi) => {
      if ((ai * 3 + pi) % 4 === 0) return; // not enrolled
      for (let i = 2025 * 12; i <= ty * 12 + tm - 1; i++) {
        const y = Math.floor(i / 12);
        const m = (i % 12) + 1;
        const month = `${y}-${String(m).padStart(2, "0")}`;
        if (month < p.start.slice(0, 7) || month > p.end.slice(0, 7)) continue;
        const seed = ((ai + 1) * 7919 + (pi + 1) * 104729 + (y * 12 + m) * 31337) % 10007;
        if (seed % 7 === 0) continue; // no purchases that month
        const revenue = Math.round((400 + seed * 1.7) * 100) / 100;
        const accrued = Math.round(revenue * p.rate * 100) / 100;
        out.push({
          account: a.id,
          program: p.id,
          month,
          date: `${month}-15`,
          revenue,
          accrued,
          paid: month <= PAID_THROUGH ? accrued : 0,
        });
      }
    }),
  );
  return out;
})();

const accountName = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id;
const programName = (id: string) => PROGRAMS.find((p) => p.id === id)?.name ?? id;

/* ------------------------------------------------------------------ */
/* Report settings                                                      */
/* ------------------------------------------------------------------ */

type GroupBy = "account" | "program" | "accountProgram";
type Frequency = "none" | "monthly" | "quarterly" | "yearly";
type Earnings = "accrual" | "paid" | "both";
type Preset = "MTD" | "QTD" | "YTD" | "L12M" | "ALL";

const GROUP_BY: Record<GroupBy, string> = {
  account: "Account",
  program: "Program",
  accountProgram: "Account and program",
};
const FREQUENCY: Record<Frequency, string> = {
  none: "None (total)",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};
const EARNINGS: Record<Earnings, string> = {
  accrual: "Accrual (estimated)",
  paid: "Paid",
  both: "Accrual and paid",
};
const PRESETS: { key: Preset; label: string; title: string }[] = [
  { key: "MTD", label: "MTD", title: "Month to date" },
  { key: "QTD", label: "QTD", title: "Quarter to date" },
  { key: "YTD", label: "YTD", title: "Year to date" },
  { key: "L12M", label: "Last 12M", title: "Last 12 months" },
  { key: "ALL", label: "All time", title: "All time" },
];

type Config = {
  groupBy: GroupBy;
  frequency: Frequency;
  earnings: Earnings;
  from: string;
  to: string;
  accounts: string[];
  programs: string[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function presetDates(p: Preset): { from: string; to: string } {
  const [y, m, d] = TODAY.split("-").map(Number);
  switch (p) {
    case "MTD":
      return { from: `${y}-${pad(m)}-01`, to: TODAY };
    case "QTD":
      return { from: `${y}-${pad(Math.floor((m - 1) / 3) * 3 + 1)}-01`, to: TODAY };
    case "YTD":
      return { from: `${y}-01-01`, to: TODAY };
    case "L12M":
      return { from: `${y - 1}-${pad(m)}-${pad(Math.min(d + 1, lastDay(y - 1, m)))}`, to: TODAY };
    case "ALL":
      return { from: "", to: TODAY };
  }
}
const presetOf = (c: Pick<Config, "from" | "to">) =>
  PRESETS.find(
    (p) => JSON.stringify(presetDates(p.key)) === JSON.stringify({ from: c.from, to: c.to }),
  )?.key;

const DEFAULT_CONFIG: Config = {
  groupBy: "account",
  frequency: "none",
  earnings: "accrual",
  ...presetDates("YTD"),
  accounts: [],
  programs: [],
};

/* ------------------------------------------------------------------ */
/* Building the result rows                                             */
/* ------------------------------------------------------------------ */

type ResultRow = {
  key: string;
  accountId?: string;
  accountName?: string;
  programId?: string;
  programName?: string;
  period?: string;
  periodSort: string;
  from: string;
  to: string;
  revenue: number;
  accrued: number;
  paid: number;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function bucket(
  month: string,
  f: Frequency,
): { key: string; label: string; start: string; end: string } | null {
  const [y, m] = month.split("-").map(Number);
  if (f === "monthly")
    return {
      key: month,
      label: `${MONTHS[m - 1]} ${y}`,
      start: `${month}-01`,
      end: `${month}-${pad(lastDay(y, m))}`,
    };
  if (f === "quarterly") {
    const q = Math.floor((m - 1) / 3) + 1;
    return {
      key: `${y}-Q${q}`,
      label: `Q${q} ${y}`,
      start: `${y}-${pad(q * 3 - 2)}-01`,
      end: `${y}-${pad(q * 3)}-${pad(lastDay(y, q * 3))}`,
    };
  }
  if (f === "yearly") return { key: `${y}`, label: `${y}`, start: `${y}-01-01`, end: `${y}-12-31` };
  return null;
}

function buildRows(c: Config): ResultRow[] {
  const txns = TXNS.filter(
    (t) =>
      (!c.from || t.date >= c.from) &&
      (!c.to || t.date <= c.to) &&
      (c.accounts.length === 0 || c.accounts.includes(t.account)) &&
      (c.programs.length === 0 || c.programs.includes(t.program)),
  );
  const earliest = txns.reduce((min, t) => (t.date < min ? t.date : min), c.to || TODAY);
  const map = new Map<string, ResultRow>();
  for (const t of txns) {
    const b = bucket(t.month, c.frequency);
    const acc = c.groupBy !== "program" ? t.account : "";
    const prg = c.groupBy !== "account" ? t.program : "";
    const key = `${acc}|${prg}|${b?.key ?? ""}`;
    let row = map.get(key);
    if (!row) {
      const from = c.from || (b ? b.start : earliest.slice(0, 8) + "01");
      row = {
        key,
        ...(acc && { accountId: acc, accountName: accountName(acc) }),
        ...(prg && { programId: prg, programName: programName(prg) }),
        period: b?.label,
        periodSort: b?.key ?? "",
        from: b && b.start > from ? b.start : from,
        to: b && c.to && b.end > c.to ? c.to : (b?.end ?? c.to),
        revenue: 0,
        accrued: 0,
        paid: 0,
      };
      map.set(key, row);
    }
    row.revenue += t.revenue;
    row.accrued += t.accrued;
    row.paid += t.paid;
  }
  return [...map.values()];
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

type Sort = { key: string; dir: "asc" | "desc" };
type SortCol = Column<ResultRow> & {
  label: string;
  sort: (r: ResultRow) => string | number;
  csv: (r: ResultRow) => string | number;
};

function CustomReportPage() {
  const [draft, setDraft] = useState<Config>(DEFAULT_CONFIG);
  const [applied, setApplied] = useState<Config | null>(null);
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState<Date | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof Config>(k: K, v: Config[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const preset = presetOf(draft);
  const dateError =
    draft.from && draft.to && draft.to < draft.from
      ? "End date must be on or after the start date"
      : undefined;
  const dirty = applied !== null && JSON.stringify(applied) !== JSON.stringify(draft);
  const isDefault = JSON.stringify(draft) === JSON.stringify(DEFAULT_CONFIG);

  const rows = useMemo(() => (applied ? buildRows(applied) : []), [applied]);

  const run = (config: Config = draft) => {
    if ((config === draft && dateError) || running) return;
    setRunning(true);
    window.setTimeout(() => {
      setApplied(config);
      setSort(null);
      setRanAt(new Date());
      setRunning(false);
      // Move focus to the results so keyboard and screen reader users land on them.
      window.requestAnimationFrame(() => resultsRef.current?.focus());
    }, 600);
  };

  /* ---- columns follow the settings the report was run with ---- */
  const cfg = applied ?? draft;
  const showAccrual = cfg.earnings !== "paid";
  const showPaid = cfg.earnings !== "accrual";
  const rateOf = (r: ResultRow) => (r.revenue ? (showAccrual ? r.accrued : r.paid) / r.revenue : 0);

  const columns: SortCol[] = [
    ...(cfg.groupBy !== "program"
      ? [
          {
            key: "accountId",
            label: "Account ID",
            header: "Account ID",
            className: "font-mono text-sm whitespace-nowrap",
            sort: (r: ResultRow) => r.accountId!,
            csv: (r: ResultRow) => r.accountId!,
            cell: (r: ResultRow) => r.accountId,
          },
          {
            key: "accountName",
            label: "Account name",
            header: "Account name",
            className: "font-medium min-w-44 whitespace-normal",
            sort: (r: ResultRow) => r.accountName!,
            csv: (r: ResultRow) => r.accountName!,
            cell: (r: ResultRow) => r.accountName,
          },
        ]
      : []),
    ...(cfg.groupBy !== "account"
      ? [
          ...(cfg.groupBy === "program"
            ? [
                {
                  key: "programId",
                  label: "Program ID",
                  header: "Program ID",
                  className: "font-mono text-sm whitespace-nowrap",
                  sort: (r: ResultRow) => r.programId!,
                  csv: (r: ResultRow) => r.programId!,
                  cell: (r: ResultRow) => r.programId,
                },
              ]
            : []),
          {
            key: "programName",
            label: "Program name",
            header: "Program name",
            className: "font-medium min-w-56",
            sort: (r: ResultRow) => r.programName!,
            csv: (r: ResultRow) => r.programName!,
            cell: (r: ResultRow) => r.programName,
          },
        ]
      : []),
    ...(cfg.frequency !== "none"
      ? [
          {
            key: "period",
            label: "Period",
            header: "Period",
            className: "whitespace-nowrap",
            sort: (r: ResultRow) => r.periodSort,
            csv: (r: ResultRow) => r.period!,
            cell: (r: ResultRow) => r.period,
          },
        ]
      : []),
    {
      key: "from",
      label: "Date from",
      header: "Date from",
      className: "whitespace-nowrap text-muted-foreground",
      sort: (r) => r.from,
      csv: (r) => r.from,
      cell: (r) => fmtDate(r.from),
    },
    {
      key: "to",
      label: "Date to",
      header: "Date to",
      className: "whitespace-nowrap text-muted-foreground",
      sort: (r) => r.to,
      csv: (r) => r.to,
      cell: (r) => fmtDate(r.to),
    },
    {
      key: "revenue",
      label: "Total revenue",
      header: "Total revenue",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.revenue,
      csv: (r) => r.revenue.toFixed(2),
      cell: (r) => money2(r.revenue),
    },
    ...(showAccrual
      ? [
          {
            key: "accrued",
            label: "Earnings (accrual)",
            header: "Earnings (accrual)",
            align: "right" as const,
            className: "tabular-nums font-semibold",
            sort: (r: ResultRow) => r.accrued,
            csv: (r: ResultRow) => r.accrued.toFixed(2),
            cell: (r: ResultRow) => money2(r.accrued),
          },
        ]
      : []),
    ...(showPaid
      ? [
          {
            key: "paid",
            label: "Earnings (paid)",
            header: "Earnings (paid)",
            align: "right" as const,
            className: "tabular-nums font-semibold",
            sort: (r: ResultRow) => r.paid,
            csv: (r: ResultRow) => r.paid.toFixed(2),
            cell: (r: ResultRow) => money2(r.paid),
          },
        ]
      : []),
    {
      key: "rate",
      label: "Effective rate",
      header: "Effective rate",
      align: "right",
      className: "tabular-nums text-muted-foreground",
      sort: rateOf,
      csv: (r) => (rateOf(r) * 100).toFixed(2),
      cell: (r) => `${(rateOf(r) * 100).toFixed(2)}%`,
    },
  ];

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    const base = [...rows].sort((a, b) =>
      `${a.accountName ?? ""}${a.programName ?? ""}${a.periodSort}`.localeCompare(
        `${b.accountName ?? ""}${b.programName ?? ""}${b.periodSort}`,
        "en-GB",
      ),
    );
    if (!col) return base;
    return base.sort((a, b) => {
      const x = col.sort(a);
      const y = col.sort(b);
      const c =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "en-GB", { numeric: true });
      return sort!.dir === "asc" ? c : -c;
    });
    // columns are rebuilt each render from `cfg`; `applied` and `sort` are what change the order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort, applied]);

  const totals = rows.reduce(
    (t, r) => ({
      revenue: t.revenue + r.revenue,
      accrued: t.accrued + r.accrued,
      paid: t.paid + r.paid,
    }),
    { revenue: 0, accrued: 0, paid: 0 },
  );
  const rowWord = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "row" : "rows"}`;

  const tableColumns: Column<ResultRow>[] = columns.map((c) => {
    const on = sort?.key === c.key ? sort.dir : null;
    const Icon = on === "asc" ? ArrowUp : on === "desc" ? ArrowDown : ArrowUpDown;
    return {
      ...c,
      ariaSort: on === "asc" ? "ascending" : on === "desc" ? "descending" : "none",
      header: (
        <button
          type="button"
          onClick={() => setSort({ key: c.key, dir: on === "asc" ? "desc" : "asc" })}
          className={`font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded ${c.align === "right" ? "text-right" : "text-left"}`}
          title={`Sort by ${c.label}`}
        >
          {/* Long headers wrap between words; the icon stays glued to the last word. */}
          {c.label.slice(0, c.label.lastIndexOf(" ") + 1)}
          <span className="whitespace-nowrap">
            {c.label.slice(c.label.lastIndexOf(" ") + 1)}
            <Icon
              className={`inline-block size-3.5 ml-1 -mt-0.5 align-middle ${on ? "" : "opacity-60"}`}
              aria-hidden
            />
          </span>
        </button>
      ),
    };
  });

  const summaryCols = columns.filter(
    (c) => !["revenue", "accrued", "paid", "rate"].includes(c.key),
  ).length;
  const totalRate = totals.revenue
    ? ((showAccrual ? totals.accrued : totals.paid) / totals.revenue) * 100
    : 0;

  const fileStem = `custom-report-${GROUP_BY[cfg.groupBy].toLowerCase().replace(/ /g, "-")}-${TODAY}`;

  const exportCsv = () => {
    if (sorted.length === 0) {
      toast.error("Nothing to export", {
        description: "No rows match these settings. Change them and preview again.",
      });
      return;
    }
    downloadCsv(
      `${fileStem}.csv`,
      sorted.map((r) => Object.fromEntries(columns.map((c) => [c.label, c.csv(r)]))),
    );
    notifySuccess("CSV exported", `${rowWord(sorted.length)} downloaded`);
  };

  const exportPdf = () => {
    if (sorted.length === 0) {
      toast.error("Nothing to export", {
        description: "No rows match these settings. Change them and preview again.",
      });
      return;
    }
    const fmtCell = (c: SortCol, r: ResultRow) => {
      const v = c.csv(r);
      if (c.key === "from" || c.key === "to") return fmtDate(String(v));
      if (c.key === "rate") return `${v}%`;
      if (["revenue", "accrued", "paid"].includes(c.key)) return money2(Number(v));
      return String(v);
    };
    printReport({
      title: "Custom report",
      subtitle: `Grouped by ${GROUP_BY[cfg.groupBy].toLowerCase()} · ${FREQUENCY[cfg.frequency]} · ${EARNINGS[cfg.earnings]} · ${
        cfg.from ? `${fmtDate(cfg.from)} to ${fmtDate(cfg.to)}` : `All time to ${fmtDate(cfg.to)}`
      }`,
      fileName: fileStem,
      columns: columns.map((c) => ({ label: c.label, right: c.align === "right" })),
      rows: sorted.map((r) => columns.map((c) => fmtCell(c, r))),
      foot: {
        label: `Total (${rowWord(sorted.length)})`,
        span: summaryCols,
        cells: [
          money2(totals.revenue),
          ...(showAccrual ? [money2(totals.accrued)] : []),
          ...(showPaid ? [money2(totals.paid)] : []),
          `${totalRate.toFixed(2)}%`,
        ],
      },
    });
  };

  const reset = () => setDraft(DEFAULT_CONFIG);

  return (
    <ReportShell
      title="Custom report"
      subtitle="Choose what to group by and which period to cover, then preview the report."
      asOf={ranAt ?? false}
    >
      <FilterBar onSubmit={run}>
        {/* Group by, Frequency, Earnings and Invoice date share the first row. */}
        <div className="flex flex-wrap items-start gap-4">
          <div className="w-full sm:w-48">
            <Field label="Group by">
              <select
                value={draft.groupBy}
                onChange={(e) => set("groupBy", e.target.value as GroupBy)}
                className={inputCls}
              >
                {(Object.keys(GROUP_BY) as GroupBy[]).map((k) => (
                  <option key={k} value={k}>
                    {GROUP_BY[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="w-full sm:w-48">
            <Field label="Frequency">
              <select
                value={draft.frequency}
                onChange={(e) => set("frequency", e.target.value as Frequency)}
                className={inputCls}
              >
                {(Object.keys(FREQUENCY) as Frequency[]).map((k) => (
                  <option key={k} value={k}>
                    {FREQUENCY[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="w-full sm:w-48">
            <Field label="Earnings">
              <select
                value={draft.earnings}
                onChange={(e) => set("earnings", e.target.value as Earnings)}
                className={inputCls}
              >
                {(Object.keys(EARNINGS) as Earnings[]).map((k) => (
                  <option key={k} value={k}>
                    {EARNINGS[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <fieldset
            className="flex flex-col gap-1.5 min-w-0 w-full sm:w-auto sm:flex-1 sm:min-w-[20rem]"
            aria-describedby={dateError ? "cr-date-err" : undefined}
          >
            <legend className="text-sm font-medium text-foreground mb-1.5">Invoice date</legend>
            {/* Dates and quick ranges share one line; the highlighted range shows which preset is in use. */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 w-full sm:w-auto sm:min-w-[20rem]">
                <input
                  type="date"
                  aria-label="Invoice date from"
                  value={draft.from}
                  max={draft.to || undefined}
                  onChange={(e) => set("from", e.target.value)}
                  aria-invalid={!!dateError}
                  className={inputCls}
                />
                <span className="text-sm text-muted-foreground" aria-hidden>
                  to
                </span>
                <input
                  type="date"
                  aria-label="Invoice date to"
                  value={draft.to}
                  min={draft.from || undefined}
                  onChange={(e) => set("to", e.target.value)}
                  aria-invalid={!!dateError}
                  className={inputCls}
                />
              </div>
              <div
                className="grid grid-cols-6 w-full sm:w-auto sm:inline-flex sm:flex-wrap rounded-lg border border-border bg-card p-1 gap-1"
                role="group"
                aria-label="Quick date ranges"
              >
                {PRESETS.map((p, i) => {
                  const on = preset === p.key;
                  // Phones: three short ranges on the first row, the two longer ones share the second.
                  const span = i < 3 ? "col-span-2" : "col-span-3";
                  return (
                    <button
                      key={p.key}
                      type="button"
                      aria-pressed={on}
                      title={p.title}
                      onClick={() => setDraft((d) => ({ ...d, ...presetDates(p.key) }))}
                      className={`${span} h-8 px-3 rounded-md text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
                        on
                          ? "bg-navy text-navy-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {dateError && (
              <p id="cr-date-err" className="text-xs text-destructive">
                {dateError}
              </p>
            )}
          </fieldset>
        </div>

        {/* Accounts, Programs and the actions share one row; the buttons sit at its end. */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid grow basis-full sm:basis-0 min-w-0 gap-4 items-start md:grid-cols-2">
            <Field label="Accounts">
              <MultiSelect
                noun="accounts"
                selected={draft.accounts}
                onChange={(v) => set("accounts", v)}
                options={ACCOUNTS.map((a) => ({ value: a.id, label: a.name, meta: a.id }))}
              />
            </Field>
            <Field label="Programs">
              <MultiSelect
                noun="programs"
                selected={draft.programs}
                onChange={(v) => set("programs", v)}
                options={PROGRAMS.map((p) => ({ value: p.id, label: p.name, meta: p.id }))}
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isDefault && (
              <Btn variant="ghost" icon={RotateCcw} onClick={reset}>
                Reset
              </Btn>
            )}
            <Btn
              type="submit"
              icon={Play}
              loading={running}
              disabled={!!dateError}
              title={dateError ? "Fix the date range to preview the report" : undefined}
            >
              {running ? "Running…" : "Preview report"}
            </Btn>
          </div>
        </div>
        {dirty && !running && (
          <p role="status" className="text-sm text-warning-foreground">
            Settings changed. Preview again to update the results.
          </p>
        )}
      </FilterBar>

      {running ? (
        <section aria-busy className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <p role="status" className="text-sm text-muted-foreground mb-4">
            Fetching report data…
          </p>
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </section>
      ) : applied ? (
        <section aria-labelledby="cr-results">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div className="min-w-0">
              <h2
                id="cr-results"
                ref={resultsRef}
                tabIndex={-1}
                className="text-xl lg:text-2xl leading-[1.2] font-bold focus:outline-none"
              >
                Results
              </h2>
              <p role="status" className="text-sm text-muted-foreground mt-1 tabular-nums">
                {rowWord(rows.length)} · {money2(totals.revenue)} revenue
                {showAccrual && ` · ${money2(totals.accrued)} accrued`}
                {showPaid && ` · ${money2(totals.paid)} paid`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn
                variant="outline"
                icon={FileDown}
                onClick={exportCsv}
                disabled={rows.length === 0}
              >
                Export CSV
              </Btn>
              <Btn
                variant="subtle"
                icon={FileDown}
                onClick={exportPdf}
                disabled={rows.length === 0}
              >
                Export PDF
              </Btn>
            </div>
          </div>
          <DataTable
            caption="Custom report results"
            columns={tableColumns}
            rows={sorted}
            rowKey={(r) => r.key}
            numbered={false}
            pageSize={10}
            empty={
              <EmptyState
                icon={SearchX}
                title="No activity for these settings"
                action={
                  <Btn
                    variant="subtle"
                    icon={RotateCcw}
                    onClick={() => {
                      reset();
                      run(DEFAULT_CONFIG);
                    }}
                  >
                    Reset and preview again
                  </Btn>
                }
              >
                Try a wider date range, or fewer accounts and programs.
              </EmptyState>
            }
            footer={
              rows.length > 0 ? (
                <tr>
                  <th scope="row" colSpan={summaryCols} className="px-4 py-3.5 text-left">
                    Total ({rowWord(rows.length)})
                  </th>
                  <td className="px-4 py-3.5 text-right tabular-nums">{money2(totals.revenue)}</td>
                  {showAccrual && (
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {money2(totals.accrued)}
                    </td>
                  )}
                  {showPaid && (
                    <td className="px-4 py-3.5 text-right tabular-nums">{money2(totals.paid)}</td>
                  )}
                  <td className="px-4 py-3.5 text-right tabular-nums">{totalRate.toFixed(2)}%</td>
                </tr>
              ) : undefined
            }
          />
        </section>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card">
          <EmptyState icon={Play} title="No results yet">
            Choose your settings above, then select <b>Preview report</b>.
          </EmptyState>
        </div>
      )}
    </ReportShell>
  );
}
