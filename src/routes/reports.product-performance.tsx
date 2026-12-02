import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileBarChart, FileDown, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { MultiSelect } from "@/components/reports/MultiSelect";
import { Btn, DataTable, Drawer, EmptyState, Skeleton, Tag } from "@/components/pricing/kit";
import { FilterBar, Field, fmtDate, inputCls } from "@/components/ReportShell";
import { ProgramLink } from "@/components/reports/ProgramLink";
import {
  FootCell,
  FootLabel,
  SpecReport,
  type ReportColumn,
  type ReportFilter,
} from "@/components/reports/SpecReport";
import { printReport } from "@/lib/reports/print";
import { daysBetween } from "@/lib/pricing/csv";
import { TODAY, programById, gbp } from "@/lib/reports/data";
import { pc } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/product-performance")({
  head: () => ({
    meta: [
      { title: "Product performance · Rebate Ninja" },
      {
        name: "description",
        content: "Revenue, COGS, rebate and margin after rebate for each product SKU.",
      },
    ],
  }),
  // Saved views open this report already generated, e.g. ?category=Electronics&gmMax=15.
  validateSearch: (s: Record<string, unknown>): Search => ({
    category: typeof s.category === "string" ? s.category : undefined,
    gmMin: typeof s.gmMin === "string" || typeof s.gmMin === "number" ? String(s.gmMin) : undefined,
    gmMax: typeof s.gmMax === "string" || typeof s.gmMax === "number" ? String(s.gmMax) : undefined,
  }),
  component: ProductPerformancePage,
});

type Search = { category?: string; gmMin?: string; gmMax?: string };

/** Year-to-date 2026 figures per SKU, with the programs the rebate is paid through. */
type Sku = {
  sku: string;
  description: string;
  category: string;
  revenue: number;
  cogs: number;
  byProgram: Array<{ programId: string; rebate: number }>;
  yoy: number;
};
const SKUS: Sku[] = [
  {
    sku: "SKU-ELEC-4455",
    description: 'Professional Monitor 27"',
    category: "Electronics",
    revenue: 420000,
    cogs: 369600,
    yoy: 10,
    byProgram: [
      { programId: "PRG-2026-00418", rebate: 8200 },
      { programId: "PRG-2026-00611", rebate: 6400 },
      { programId: "PRG-2026-00799", rebate: 4300 },
    ],
  },
  {
    sku: "SKU-ELEC-3301",
    description: "4K Action Camera",
    category: "Electronics",
    revenue: 264000,
    cogs: 224400,
    yoy: 24,
    byProgram: [
      { programId: "PRG-2026-00412", rebate: 9020 },
      { programId: "PRG-2026-00799", rebate: 5500 },
    ],
  },
  {
    sku: "SKU-ELEC-2210",
    description: "Wireless Keyboard & Mouse Set",
    category: "Electronics",
    revenue: 186000,
    cogs: 150660,
    yoy: 7,
    byProgram: [
      { programId: "PRG-2026-00611", rebate: 3900 },
      { programId: "PRG-2026-00412", rebate: 2610 },
    ],
  },
  {
    sku: "SKU-ELEC-1180",
    description: "USB-C Docking Station",
    category: "Electronics",
    revenue: 152000,
    cogs: 118560,
    yoy: -3,
    byProgram: [
      { programId: "PRG-2026-00799", rebate: 2460 },
      { programId: "PRG-2026-00418", rebate: 2100 },
    ],
  },
  {
    sku: "SKU-OFFC-3307",
    description: "Ergonomic Office Chair",
    category: "Office Supplies",
    revenue: 248000,
    cogs: 203360,
    yoy: -6,
    byProgram: [
      { programId: "PRG-2026-00799", rebate: 7400 },
      { programId: "PRG-2026-00412", rebate: 5000 },
    ],
  },
  {
    sku: "SKU-OFFC-3390",
    description: "A4 Copier Paper (5 reams)",
    category: "Office Supplies",
    revenue: 91000,
    cogs: 79170,
    yoy: 1,
    byProgram: [{ programId: "PRG-2026-00799", rebate: 4095 }],
  },
  {
    sku: "SKU-HOME-5520",
    description: "Cordless Hedge Trimmer",
    category: "Home & Garden",
    revenue: 211000,
    cogs: 160360,
    yoy: 15,
    byProgram: [
      { programId: "PRG-2026-00611", rebate: 5385 },
      { programId: "PRG-2026-00412", rebate: 2000 },
    ],
  },
  {
    sku: "SKU-HOME-5604",
    description: "Ceramic Planter Set",
    category: "Home & Garden",
    revenue: 76000,
    cogs: 53200,
    yoy: 2,
    byProgram: [{ programId: "PRG-2026-00611", rebate: 2280 }],
  },
  {
    sku: "SKU-GROC-0930",
    description: "Cold-Pressed Olive Oil 500ml",
    category: "Grocery",
    revenue: 143000,
    cogs: 123000,
    yoy: 12,
    byProgram: [
      { programId: "PRG-2025-00877", rebate: 3720 },
      { programId: "PRG-2026-00412", rebate: 2000 },
    ],
  },
  {
    sku: "SKU-GROC-0712",
    description: "Organic Rolled Oats 1kg",
    category: "Grocery",
    revenue: 98000,
    cogs: 86240,
    yoy: 5,
    byProgram: [{ programId: "PRG-2025-00877", rebate: 2940 }],
  },
  {
    sku: "SKU-HLTH-8012",
    description: "Electric Toothbrush Pro",
    category: "Health & Beauty",
    revenue: 132000,
    cogs: 92400,
    yoy: 9,
    byProgram: [{ programId: "PRG-2026-00412", rebate: 3960 }],
  },
  {
    sku: "SKU-AUTO-7720",
    description: "Dash Camera HD",
    category: "Automotive",
    revenue: 64000,
    cogs: 56320,
    yoy: 14,
    byProgram: [{ programId: "PRG-2026-00799", rebate: 2880 }],
  },
];
const CATEGORIES = Array.from(new Set(SKUS.map((s) => s.category))).sort();

/** Share of year-to-date activity in each quarter of 2026 (Q4 runs to today). */
const QUARTERS = [
  { from: "2026-01-01", to: "2026-03-31", share: 0.27 },
  { from: "2026-04-01", to: "2026-06-30", share: 0.3 },
  { from: "2026-07-01", to: "2026-09-30", share: 0.33 },
  { from: "2026-10-01", to: TODAY, share: 0.1 },
];
const YEAR_START = "2026-01-01";

/** Fraction of the year-to-date figures that falls inside [from, to], pro rata by day within each quarter. */
function rangeShare(from: string, to: string) {
  return QUARTERS.reduce((n, q) => {
    const s = from > q.from ? from : q.from;
    const e = to < q.to ? to : q.to;
    if (s > e) return n;
    return n + q.share * ((daysBetween(s, e) + 1) / (daysBetween(q.from, q.to) + 1));
  }, 0);
}

type Row = {
  sku: string;
  description: string;
  category: string;
  revenue: number;
  cogs: number;
  rebate: number;
  rebatePct: number;
  grossMargin: number;
  netMargin: number;
  byProgram: Array<{ programId: string; rebate: number }>;
  topCustomer: string;
  yoy: number;
};

function derive(s: Sku, share: number): Row {
  const revenue = Math.round(s.revenue * share);
  const cogs = Math.round(s.cogs * share);
  const byProgram = s.byProgram
    .map((d) => ({ ...d, rebate: Math.round(d.rebate * share) }))
    .sort((a, b) => b.rebate - a.rebate);
  const rebate = byProgram.reduce((n, d) => n + d.rebate, 0);
  return {
    sku: s.sku,
    description: s.description,
    category: s.category,
    revenue,
    cogs,
    rebate,
    rebatePct: revenue ? (rebate / revenue) * 100 : 0,
    grossMargin: revenue ? ((revenue - cogs) / revenue) * 100 : 0,
    netMargin: revenue ? ((revenue - cogs - rebate) / revenue) * 100 : 0,
    byProgram,
    topCustomer: programById(byProgram[0].programId)?.counterparty ?? "Unknown customer",
    yoy: s.yoy,
  };
}

/** Net margin below this after rebate is flagged for review at renewal. */
const LOW_MARGIN = 10;

type Criteria = { products: string[]; category: string; from: string; to: string };
const DEFAULT_CRITERIA: Criteria = { products: [], category: "all", from: YEAR_START, to: TODAY };
const TITLE = "Product performance";

const RESULT_FILTERS: ReportFilter<Row>[] = [
  { kind: "range", key: "revenue", label: "Revenue", unit: "£", get: (r) => r.revenue },
  { kind: "range", key: "gm", label: "Gross margin", unit: "%", get: (r) => r.grossMargin },
  { kind: "range", key: "rate", label: "Rebate rate", unit: "%", get: (r) => r.rebatePct },
];

function ProductPerformancePage() {
  const search = Route.useSearch();
  const fromView = !!(search.category || search.gmMin || search.gmMax);
  const [draft, setDraft] = useState<Criteria>(() => ({
    ...DEFAULT_CRITERIA,
    category: search.category && CATEGORIES.includes(search.category) ? search.category : "all",
  }));
  // A saved view opens with its results already generated.
  const [criteria, setCriteria] = useState<Criteria | null>(() => (fromView ? draft : null));
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState<Date | null>(null);
  useEffect(() => {
    if (fromView) setRanAt(new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    return SKUS.filter(
      (s) =>
        (criteria.category === "all" || s.category === criteria.category) &&
        (criteria.products.length === 0 || criteria.products.includes(s.sku)),
    ).map((s) => derive(s, share));
  }, [criteria]);

  // YoY compares the same dates one year earlier.
  const lastYear = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;

  // Spec (report 17): SKU, category and dates are set before generating; revenue, gross margin and
  // rebate rate ranges refine the generated report.
  const criteriaForm = (
    <>
      <FilterBar onSubmit={generate}>
        <div>
          <h2 className="text-xl lg:text-2xl leading-[1.2] font-semibold">Report criteria</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Choose the period and products, then generate the report.
          </p>
        </div>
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
          <select
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value, products: [] })}
            className={inputCls}
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Product SKU">
          <MultiSelect
            noun="products"
            selected={draft.products}
            onChange={(products) => setDraft({ ...draft, products })}
            options={SKUS.filter(
              (s) => draft.category === "all" || s.category === draft.category,
            ).map((s) => ({ value: s.sku, label: s.description, meta: s.sku }))}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border">
          <p
            role="status"
            className={`text-sm ${dirty && !running ? "text-warning-foreground" : "text-muted-foreground"}`}
          >
            {dirty && !running
              ? "Criteria changed. Generate again to update the results."
              : valid
                ? `YoY compares with ${fmtDate(lastYear(draft.from))} to ${fmtDate(lastYear(draft.to))}.`
                : null}
          </p>
          <div className="flex items-center gap-3 ml-auto">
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
        Calculating revenue, margin and rebate by product…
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
        Choose the dates and products above, then select <b>Generate report</b>.
      </EmptyState>
    </div>
  ) : undefined;

  const sum = (shown: Row[], f: (r: Row) => number) => shown.reduce((n, r) => n + f(r), 0);
  const totals = (shown: Row[]) => {
    const revenue = sum(shown, (r) => r.revenue);
    const cogs = sum(shown, (r) => r.cogs);
    const rebate = sum(shown, (r) => r.rebate);
    const ratio = (n: number) => (revenue ? (n / revenue) * 100 : 0);
    return {
      revenue,
      cogs,
      rebate,
      gm: ratio(revenue - cogs),
      rate: ratio(rebate),
      nm: ratio(revenue - cogs - rebate),
    };
  };
  const plural = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

  // Merged first when space runs out: most natural pairs first.
  const STACK: Record<string, string[]> = {
    description: ["sku", "category"],
    rebate: ["rebatePct"],
    revenue: ["cogs", "gm"],
    programs: ["top"],
  };

  const columns: ReportColumn<Row>[] = [
    {
      key: "sku",
      header: "SKU",
      sort: (r) => r.sku,
      csv: (r) => r.sku,
      cell: (r) => (
        <button
          type="button"
          onClick={() => setOpen(r)}
          className="hit font-mono text-brand-strong font-semibold hover:underline whitespace-nowrap"
          aria-label={`Open rebate breakdown for ${r.sku}`}
        >
          {r.sku}
        </button>
      ),
    },
    {
      key: "description",
      header: "Product",
      className: "min-w-28 font-medium",
      sort: (r) => r.description,
      csv: (r) => r.description,
      cell: (r) => r.description,
    },
    {
      key: "category",
      header: "Category",
      className: "whitespace-nowrap",
      sort: (r) => r.category,
      csv: (r) => r.category,
      cell: (r) => r.category,
    },
    {
      key: "revenue",
      header: "Revenue",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.revenue,
      csv: (r) => r.revenue,
      cell: (r) => gbp(r.revenue),
    },
    {
      key: "cogs",
      header: "COGS",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.cogs,
      csv: (r) => r.cogs,
      stackLabel: "COGS",
      cell: (r) => gbp(r.cogs),
    },
    {
      key: "gm",
      header: "Gross margin %",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.grossMargin,
      csv: (r) => Number(r.grossMargin.toFixed(2)),
      stackLabel: "Gross margin",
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
      stackLabel: "Rebate rate",
      cell: (r) => pc(r.rebatePct),
    },
    {
      key: "nm",
      header: "Net margin after rebate",
      align: "right",
      sort: (r) => r.netMargin,
      csv: (r) => Number(r.netMargin.toFixed(2)),
      cell: (r) => (
        <span className="inline-flex flex-col items-end gap-1 whitespace-nowrap">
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
      sort: (r) => r.byProgram.length,
      csv: (r) => r.byProgram.length,
      cell: (r) => r.byProgram.length,
    },
    {
      key: "top",
      header: "Top customer by rebate",
      sort: (r) => r.topCustomer,
      csv: (r) => r.topCustomer,
      stackLabel: "Top:",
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
        description: "No products match the current filters. Clear filters and try again.",
      });
      return;
    }
    const t = totals(shown);
    printReport({
      title: TITLE,
      subtitle: `${fmtDate(criteria.from)} to ${fmtDate(criteria.to)} · ${criteria.category === "all" ? "All categories" : criteria.category}`,
      fileName: `product-performance-${TODAY}`,
      columns: [
        { label: "SKU" },
        { label: "Product" },
        { label: "Category" },
        { label: "Revenue", right: true },
        { label: "COGS", right: true },
        { label: "Gross margin %", right: true },
        { label: "Rebate accrued", right: true },
        { label: "Rebate % of revenue", right: true },
        { label: "Net margin after rebate", right: true },
      ],
      rows: shown.map((r) => [
        r.sku,
        r.description,
        r.category,
        gbp(r.revenue),
        gbp(r.cogs),
        pc(r.grossMargin),
        gbp(r.rebate),
        pc(r.rebatePct),
        pc(r.netMargin),
      ]),
      foot: {
        label: `Totals (${plural(shown.length)})`,
        span: 3,
        cells: [gbp(t.revenue), gbp(t.cogs), pc(t.gm), gbp(t.rebate), pc(t.rate), pc(t.nm)],
      },
    });
  };

  return (
    <SpecReport
      title={TITLE}
      subtitle="Revenue, COGS, rebate and margin after rebate for each product SKU."
      criteria={criteriaForm}
      idle={idle}
      asOf={ranAt ?? false}
      resultsRef={resultsRef}
      rows={rows}
      rowKey={(r) => r.sku}
      noun="products"
      columns={columns}
      stack={STACK}
      filters={RESULT_FILTERS}
      initialFilters={
        search.gmMin || search.gmMax ? { gm: [search.gmMin ?? "", search.gmMax ?? ""] } : undefined
      }
      defaultSort={{ key: "rebate", dir: "desc" }}
      csvName="product-performance"
      selectedKey={open?.sku ?? null}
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
        const low = shown.filter((r) => r.netMargin < LOW_MARGIN).length;
        return [
          { label: "Total products", value: `${shown.length}` },
          { label: "Total revenue", value: gbp(t.revenue), tone: "success" },
          {
            label: "Total rebate",
            value: gbp(t.rebate),
            hint: `${pc(t.rate)} of revenue`,
            tone: "navy",
          },
          {
            label: "Net margin after rebate",
            value: pc(t.nm),
            hint: low
              ? `${plural(low)} below ${LOW_MARGIN}%`
              : `All products at or above ${LOW_MARGIN}%`,
            tone: low ? "warning" : "success",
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
        };
        // Follows the table's current stacking: a merged field's total sits under its parent's.
        const all = span("");
        const visible = columns
          .map((c) => c.key)
          .filter((k) => span(k) < all)
          .sort((a, b) => span(a) - span(b));
        const first = span("revenue");
        const stackLabelOf = (k: string) => columns.find((c) => c.key === k)?.stackLabel ?? "";
        return (
          <tr>
            <FootLabel colSpan={first}>Totals ({plural(shown.length)})</FootLabel>
            {visible.slice(first).map((k) => (
              <FootCell key={k}>
                {values[k]}
                {(STACK[k] ?? [])
                  .filter((c) => span(c) === all && values[c])
                  .map((c) => (
                    <div key={c} className="text-xs font-normal mt-1 whitespace-nowrap">
                      {stackLabelOf(c)} {values[c]}
                    </div>
                  ))}
              </FootCell>
            ))}
          </tr>
        );
      }}
      below={
        <Drawer
          open={!!open}
          onClose={() => setOpen(null)}
          title={open ? `${open.sku} · ${open.description}` : ""}
          subtitle="Rebate by program for the selected period"
          size="md"
        >
          {open && (
            <DataTable
              caption={`Rebate by program for ${open.sku}`}
              dense
              numbered={false}
              rows={open.byProgram}
              rowKey={(d) => d.programId}
              columns={[
                {
                  key: "program",
                  header: "Program",
                  cell: (d) => (
                    <ProgramLink id={d.programId}>{programById(d.programId)?.name}</ProgramLink>
                  ),
                },
                {
                  key: "cp",
                  header: "Counterparty",
                  cell: (d) => programById(d.programId)?.counterparty ?? "Unknown customer",
                },
                {
                  key: "rebate",
                  header: "Rebate",
                  align: "right",
                  className: "tabular-nums font-semibold",
                  cell: (d) => gbp(d.rebate),
                },
                {
                  key: "share",
                  header: "Share",
                  align: "right",
                  className: "tabular-nums",
                  cell: (d) => (open.rebate ? pc((d.rebate / open.rebate) * 100, 0) : "N/A"),
                },
              ]}
            />
          )}
        </Drawer>
      }
    />
  );
}
