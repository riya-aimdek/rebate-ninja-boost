import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { FileBarChart, FileDown, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Btn, DataTable, Drawer, EmptyState, Skeleton, Tag } from "@/components/pricing/kit";
import { FilterBar, Field, fmtDate, inputCls } from "@/components/ReportShell";
import { MultiSelect } from "@/components/reports/MultiSelect";
import { ProgramLink } from "@/components/reports/ProgramLink";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import { daysBetween } from "@/lib/pricing/csv";
import { PROGRAMS, TODAY, gbp } from "@/lib/reports/data";
import { printReport } from "@/lib/reports/print";
import { pc } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/product-category-analysis")({
  head: () => ({
    meta: [
      { title: "Product category rebate analysis · Rebate Ninja" },
      {
        name: "description",
        content:
          "Rebate performance by product category: revenue, rebate cost and margin after rebate.",
      },
    ],
  }),
  component: ProductCategoryPage,
});

const TITLE = "Product category rebate analysis";

/** Year-to-date figures per category (2026). Date ranges are pro-rata slices of these. */
type Base = {
  category: string;
  revenue: number;
  cogs: number;
  rebate: number;
  programs: number;
  topCustomer: string;
  yoy: number;
};
const BASE: Base[] = [
  {
    category: "Electronics",
    revenue: 8500000,
    cogs: 7225000,
    rebate: 340000,
    programs: 12,
    topCustomer: "ANU",
    yoy: 18,
  },
  {
    category: "Grocery",
    revenue: 6200000,
    cogs: 5425000,
    rebate: 186000,
    programs: 9,
    topCustomer: "Harbour Foods",
    yoy: 6,
  },
  {
    category: "Home & Garden",
    revenue: 4100000,
    cogs: 3157000,
    rebate: 143500,
    programs: 7,
    topCustomer: "Brightside Stores",
    yoy: 11,
  },
  {
    category: "Health & Beauty",
    revenue: 3300000,
    cogs: 2310000,
    rebate: 99000,
    programs: 6,
    topCustomer: "CEF",
    yoy: 9,
  },
  {
    category: "Office Supplies",
    revenue: 2450000,
    cogs: 2009000,
    rebate: 122500,
    programs: 5,
    topCustomer: "Northwind Retail",
    yoy: -4,
  },
  {
    category: "Sports & Outdoor",
    revenue: 1800000,
    cogs: 1332000,
    rebate: 45000,
    programs: 4,
    topCustomer: "AWEB",
    yoy: 22,
  },
  {
    category: "Toys & Games",
    revenue: 1250000,
    cogs: 1000000,
    rebate: 62500,
    programs: 4,
    topCustomer: "Brightside Stores",
    yoy: 3,
  },
  {
    category: "Clothing",
    revenue: 980000,
    cogs: 627200,
    rebate: 24500,
    programs: 3,
    topCustomer: "CEF",
    yoy: -2,
  },
  {
    category: "Automotive",
    revenue: 720000,
    cogs: 633600,
    rebate: 32400,
    programs: 2,
    topCustomer: "Northwind Retail",
    yoy: 14,
  },
];
const CATEGORIES = BASE.map((b) => b.category);

/** Share of year-to-date activity in each quarter of 2026 (Q4 runs to today). */
const QUARTERS = [
  { from: "2026-01-01", to: "2026-03-31", share: 0.27 },
  { from: "2026-04-01", to: "2026-06-30", share: 0.3 },
  { from: "2026-07-01", to: "2026-09-30", share: 0.33 },
  { from: "2026-10-01", to: TODAY, share: 0.1 },
];
const YEAR_START = "2026-01-01";

/** Fraction of the year-to-date figures inside [from, to], pro rata by day within each quarter. */
function rangeShare(from: string, to: string) {
  return QUARTERS.reduce((n, q) => {
    const s = from > q.from ? from : q.from;
    const e = to < q.to ? to : q.to;
    if (s > e) return n;
    return n + q.share * ((daysBetween(s, e) + 1) / (daysBetween(q.from, q.to) + 1));
  }, 0);
}

type ProgramRate = { programId: string; rate: number; rebate: number };
type Row = Base & {
  rebatePct: number;
  grossMargin: number;
  netMargin: number;
  byProgram: ProgramRate[];
};

/** Active programs paying rebate in each category, with their effective rate (demo split of the category rebate). */
const ACTIVE = PROGRAMS.filter((d) => d.status === "Active" && d.direction === "Customer");
function programSplit(b: Base, index: number, rebate: number, revenue: number): ProgramRate[] {
  const n = Math.min(b.programs, ACTIVE.length);
  const avg = revenue ? (rebate / revenue) * 100 : 0;
  const picks = Array.from(
    { length: n },
    (_, i) => ACTIVE[(index * 5 + i * 3) % ACTIVE.length],
  ).filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i);
  const weights = picks.map((_, i) => 1 + ((index + i * 7) % 5));
  const totalW = weights.reduce((a, w) => a + w, 0);
  return picks
    .map((d, i) => ({
      programId: d.id,
      rate: Math.max(0.5, avg + (((index + i) % 5) - 2) * 0.6),
      rebate: Math.round((rebate * weights[i]) / totalW),
    }))
    .sort((a, b) => b.rate - a.rate);
}

function derive(b: Base, index: number, share: number): Row {
  const revenue = Math.round(b.revenue * share);
  const cogs = Math.round(b.cogs * share);
  const rebate = Math.round(b.rebate * share);
  const ratio = (n: number) => (revenue ? (n / revenue) * 100 : 0);
  const byProgram = programSplit(b, index, rebate, revenue);
  return {
    ...b,
    revenue,
    cogs,
    rebate,
    rebatePct: ratio(rebate),
    grossMargin: ratio(revenue - cogs),
    netMargin: ratio(revenue - cogs - rebate),
    // The count matches the programs listed in the category's drawer.
    programs: byProgram.length,
    byProgram,
  };
}

/** Net margin below this after rebate is flagged for a rate review. */
const LOW_MARGIN = 10;

type Criteria = { categories: string[]; from: string; to: string };
const DEFAULT_CRITERIA: Criteria = { categories: [], from: YEAR_START, to: TODAY };

/** Applied to the generated report (spec: revenue, gross margin and rebate rate ranges are set after generating). */
const RESULT_FILTERS: ReportFilter<Row>[] = [
  { kind: "range", key: "revenue", label: "Revenue", unit: "£", get: (r) => r.revenue },
  { kind: "range", key: "gm", label: "Gross margin", unit: "%", get: (r) => r.grossMargin },
  { kind: "range", key: "rate", label: "Rebate rate", unit: "%", get: (r) => r.rebatePct },
];

const lastYear = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;
const plural = (n: number) => `${n} ${n === 1 ? "category" : "categories"}`;

function ProductCategoryPage() {
  const [draft, setDraft] = useState<Criteria>(DEFAULT_CRITERIA);
  const [criteria, setCriteria] = useState<Criteria | null>(null);
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState<Date | null>(null);
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState<Row | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const fromError = !draft.from
    ? "Enter a start date"
    : draft.from < YEAR_START
      ? `Data starts on ${fmtDate(YEAR_START)}`
      : undefined;
  const toError = !draft.to
    ? "Enter an end date"
    : draft.to > TODAY
      ? "End date can't be in the future"
      : draft.from && draft.to < draft.from
        ? "End date must be on or after the start date"
        : undefined;
  const valid = !fromError && !toError;
  const isDefault = JSON.stringify(draft) === JSON.stringify(DEFAULT_CRITERIA);
  const dirty = criteria !== null && JSON.stringify(criteria) !== JSON.stringify(draft);

  const generate = () => {
    setTried(true);
    if (!valid || running) return;
    setRunning(true);
    window.setTimeout(() => {
      setCriteria(draft);
      setRanAt(new Date());
      setRunning(false);
      window.requestAnimationFrame(() => resultsRef.current?.focus());
    }, 500);
  };
  const reset = () => {
    setDraft(DEFAULT_CRITERIA);
    setTried(false);
  };

  const rows = useMemo(() => {
    if (!criteria) return [];
    const share = rangeShare(criteria.from, criteria.to);
    return BASE.map((b, i) => ({ b, i }))
      .filter(
        ({ b }) => criteria.categories.length === 0 || criteria.categories.includes(b.category),
      )
      .map(({ b, i }) => derive(b, i, share));
  }, [criteria]);

  const criteriaForm = (
    <>
      <FilterBar onSubmit={generate}>
        <div>
          <h2 className="text-xl lg:text-2xl leading-[1.2] font-semibold">Report criteria</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Choose the period and categories, then generate the report.
          </p>
        </div>
        {/* Fields fill the row; the actions sit at its end on the same line. */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid grow basis-full sm:basis-0 min-w-0 gap-4 items-start grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
            <Field label="From" required error={tried ? fromError : undefined}>
              <input
                type="date"
                value={draft.from}
                min={YEAR_START}
                max={draft.to || TODAY}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="To" required error={tried ? toError : undefined}>
              <input
                type="date"
                value={draft.to}
                min={draft.from || YEAR_START}
                max={TODAY}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Product category">
              <MultiSelect
                noun="categories"
                selected={draft.categories}
                onChange={(categories) => setDraft({ ...draft, categories })}
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isDefault && (
              <Btn variant="ghost" icon={RotateCcw} onClick={reset}>
                Reset
              </Btn>
            )}
            <Btn type="submit" icon={Play} loading={running}>
              {running ? "Generating…" : "Generate report"}
            </Btn>
          </div>
        </div>
        <p
          role="status"
          className={`-mt-1 text-sm ${dirty && !running ? "text-warning-foreground" : "text-muted-foreground"}`}
        >
          {dirty && !running
            ? "Criteria changed. Generate again to update the results."
            : valid
              ? `YoY compares with ${fmtDate(lastYear(draft.from))} to ${fmtDate(lastYear(draft.to))}.`
              : null}
        </p>
      </FilterBar>
      {criteria && !running && (
        <div className="mb-4">
          <h2 className="text-xl lg:text-2xl leading-[1.2] font-semibold">Refine results</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Narrow the generated report by revenue, gross margin and rebate rate. These filters
            apply instantly.
          </p>
        </div>
      )}
    </>
  );

  const idle = running ? (
    <section aria-busy className="bg-card border border-border rounded-xl p-5 shadow-sm">
      <p role="status" className="text-sm text-muted-foreground mb-4">
        Calculating revenue, margin and rebate by category…
      </p>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    </section>
  ) : !criteria ? (
    <div className="rounded-xl border border-dashed border-border bg-card">
      <EmptyState icon={FileBarChart} title="No results yet">
        Choose the dates and categories above, then select <b>Generate report</b>.
      </EmptyState>
    </div>
  ) : undefined;

  const totals = (shown: Row[]) => {
    const revenue = shown.reduce((n, r) => n + r.revenue, 0);
    const cogs = shown.reduce((n, r) => n + r.cogs, 0);
    const rebate = shown.reduce((n, r) => n + r.rebate, 0);
    const ratio = (n: number) => (revenue ? (n / revenue) * 100 : 0);
    return {
      revenue,
      cogs,
      rebate,
      rate: ratio(rebate),
      gm: ratio(revenue - cogs),
      nm: ratio(revenue - cogs - rebate),
    };
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "category",
      header: "Product category",
      sort: (r) => r.category,
      csv: (r) => r.category,
      cell: (r) => (
        <button
          type="button"
          onClick={() => setOpen(r)}
          className="hit font-semibold text-brand-strong hover:underline text-left whitespace-nowrap"
          aria-label={`Open programs for ${r.category}`}
        >
          {r.category}
        </button>
      ),
    },
    {
      key: "revenue",
      header: "Total revenue",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.revenue,
      csv: (r) => r.revenue,
      cell: (r) => gbp(r.revenue),
    },
    {
      key: "cogs",
      header: "Total COGS",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.cogs,
      csv: (r) => r.cogs,
      cell: (r) => gbp(r.cogs),
    },
    {
      key: "gm",
      header: "Gross margin %",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.grossMargin,
      csv: (r) => Number(r.grossMargin.toFixed(2)),
      cell: (r) => pc(r.grossMargin),
    },
    {
      key: "rebate",
      header: "Rebate accrued",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.rebate,
      csv: (r) => r.rebate,
      cell: (r) => gbp(r.rebate),
    },
    {
      key: "rebatePct",
      header: "Rebate % of revenue",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.rebatePct,
      csv: (r) => Number(r.rebatePct.toFixed(2)),
      cell: (r) => pc(r.rebatePct),
    },
    {
      key: "nm",
      header: "Net margin after rebate",
      align: "right",
      sort: (r) => r.netMargin,
      csv: (r) => Number(r.netMargin.toFixed(2)),
      cell: (r) => (
        <span className="inline-flex flex-col items-center gap-1 whitespace-nowrap">
          <span
            className={`tabular-nums ${r.netMargin < LOW_MARGIN ? "font-semibold text-warning-foreground" : ""}`}
          >
            {pc(r.netMargin)}
          </span>
          {r.netMargin < LOW_MARGIN && <Tag tone="warning">Low margin</Tag>}
        </span>
      ),
    },
    {
      key: "programs",
      header: "Active programs",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.programs,
      csv: (r) => r.programs,
      cell: (r) => r.programs,
    },
    {
      key: "top",
      header: "Top customer by rebate",
      sort: (r) => r.topCustomer,
      csv: (r) => r.topCustomer,
      cell: (r) => r.topCustomer,
    },
    {
      key: "yoy",
      header: "YoY growth in rebate",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.yoy,
      csv: (r) => r.yoy,
      cell: (r) => `${r.yoy > 0 ? "+" : ""}${pc(r.yoy, 0)}`,
    },
  ];

  const exportPdf = (shown: Row[]) => {
    if (!criteria || shown.length === 0) {
      toast.error("Nothing to export", {
        description: "No categories match the current filters. Clear filters and try again.",
      });
      return;
    }
    const t = totals(shown);
    printReport({
      title: TITLE,
      subtitle: `${fmtDate(criteria.from)} to ${fmtDate(criteria.to)} · ${criteria.categories.length ? plural(criteria.categories.length) : "All categories"}`,
      fileName: `product-category-rebates-${TODAY}`,
      columns: [
        { label: "Category" },
        { label: "Revenue", right: true },
        { label: "COGS", right: true },
        { label: "Gross margin %", right: true },
        { label: "Rebate accrued", right: true },
        { label: "Rebate % of revenue", right: true },
        { label: "Net margin after rebate", right: true },
        { label: "Active programs", right: true },
        { label: "Top customer by rebate" },
        { label: "YoY growth in rebate", right: true },
      ],
      rows: shown.map((r) => [
        r.category,
        gbp(r.revenue),
        gbp(r.cogs),
        pc(r.grossMargin),
        gbp(r.rebate),
        pc(r.rebatePct),
        pc(r.netMargin),
        String(r.programs),
        r.topCustomer,
        `${r.yoy > 0 ? "+" : ""}${pc(r.yoy, 0)}`,
      ]),
      foot: {
        label: `Totals (${plural(shown.length)})`,
        span: 1,
        cells: [
          gbp(t.revenue),
          gbp(t.cogs),
          pc(t.gm),
          gbp(t.rebate),
          pc(t.rate),
          pc(t.nm),
          String(shown.reduce((n, r) => n + r.programs, 0)),
          "",
          "",
        ],
      },
    });
  };

  const above = open ? open.rebatePct : 0;

  return (
    <SpecReport
      title={TITLE}
      subtitle="Which product lines drive rebate liability, and whether rebates are eating into low-margin categories."
      criteria={criteriaForm}
      idle={idle}
      asOf={ranAt ?? false}
      resultsRef={resultsRef}
      rows={rows}
      rowKey={(r) => r.category}
      noun="categories"
      columns={columns}
      filters={RESULT_FILTERS}
      defaultSort={{ key: "rebate", dir: "desc" }}
      csvName="product-category-rebates"
      selectedKey={open?.category ?? null}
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
      kpis={(shown) => {
        const t = totals(shown);
        return [
          { label: "Total revenue", value: gbp(t.revenue), tone: "success" },
          {
            label: "Rebate accrued",
            value: gbp(t.rebate),
            hint: `${pc(t.rate)} of revenue`,
            tone: "navy",
          },
          { label: "Net margin after rebate", value: pc(t.nm), hint: `Gross margin ${pc(t.gm)}` },
          {
            label: `Below ${LOW_MARGIN}% net margin`,
            value: `${shown.filter((r) => r.netMargin < LOW_MARGIN).length}`,
            hint: `of ${plural(shown.length)}`,
            tone: "warning",
          },
        ];
      }}
      footer={(shown, span) => {
        const t = totals(shown);
        const values: Record<string, string> = {
          revenue: gbp(t.revenue),
          cogs: gbp(t.cogs),
          gm: pc(t.gm),
          rebate: gbp(t.rebate),
          rebatePct: pc(t.rate),
          nm: pc(t.nm),
          programs: String(shown.reduce((n, r) => n + r.programs, 0)),
        };
        const all = span("");
        const visible = columns
          .map((c) => c.key)
          .filter((k) => span(k) < all)
          .sort((a, b) => span(a) - span(b));
        const first = span("revenue");
        return (
          <tr>
            <FootLabel colSpan={first}>Totals ({plural(shown.length)})</FootLabel>
            {visible.slice(first).map((k) => (
              <FootCell key={k}>{values[k]}</FootCell>
            ))}
          </tr>
        );
      }}
      below={
        <Drawer
          open={!!open}
          onClose={() => setOpen(null)}
          title={open ? `${open.category} programs` : ""}
          subtitle={
            open
              ? `Category average rebate rate ${pc(open.rebatePct)}. Programs above it are flagged for review at renewal.`
              : undefined
          }
          size="md"
        >
          {open && (
            <DataTable
              caption={`Programs paying rebate on ${open.category}`}
              dense
              numbered={false}
              rows={open.byProgram}
              rowKey={(d) => d.programId}
              columns={[
                {
                  key: "program",
                  header: "Program",
                  cell: (d) => (
                    <ProgramLink id={d.programId}>
                      {PROGRAMS.find((p) => p.id === d.programId)?.name ?? d.programId}
                    </ProgramLink>
                  ),
                },
                {
                  key: "rate",
                  header: "Rebate rate",
                  align: "right",
                  cell: (d) => (
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      {d.rate > above && <Tag tone="warning">Above average</Tag>}
                      <span className="tabular-nums">{pc(d.rate)}</span>
                    </span>
                  ),
                },
                {
                  key: "rebate",
                  header: "Rebate",
                  align: "right",
                  className: "tabular-nums font-semibold",
                  cell: (d) => gbp(d.rebate),
                },
              ]}
            />
          )}
        </Drawer>
      }
    />
  );
}
