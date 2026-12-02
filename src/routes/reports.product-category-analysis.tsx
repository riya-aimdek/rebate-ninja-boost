import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Tag } from "@/components/pricing/kit";
import { inputCls } from "@/components/ReportShell";
import { FootCell, FootLabel, SpecReport, type ReportColumn, type ReportFilter } from "@/components/reports/SpecReport";
import { gbp } from "@/lib/reports/data";
import { pc } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/product-category-analysis")({
  head: () => ({
    meta: [
      { title: "Product category rebate analysis · Rebate Ninja" },
      { name: "description", content: "Rebate performance by product category: revenue, rebate cost and margin after rebate." },
    ],
  }),
  component: ProductCategoryPage,
});

/** Year-to-date figures per category (2026). Periods below are slices of these. */
type Base = { category: string; revenue: number; cogs: number; rebate: number; programs: number; topCustomer: string; yoy: number };
const BASE: Base[] = [
  { category: "Electronics", revenue: 8500000, cogs: 7225000, rebate: 340000, programs: 12, topCustomer: "ANU", yoy: 18 },
  { category: "Grocery", revenue: 6200000, cogs: 5425000, rebate: 186000, programs: 9, topCustomer: "Harbour Foods", yoy: 6 },
  { category: "Home & Garden", revenue: 4100000, cogs: 3157000, rebate: 143500, programs: 7, topCustomer: "Brightside Stores", yoy: 11 },
  { category: "Health & Beauty", revenue: 3300000, cogs: 2310000, rebate: 99000, programs: 6, topCustomer: "CEF", yoy: 9 },
  { category: "Office Supplies", revenue: 2450000, cogs: 2009000, rebate: 122500, programs: 5, topCustomer: "Northwind Retail", yoy: -4 },
  { category: "Sports & Outdoor", revenue: 1800000, cogs: 1332000, rebate: 45000, programs: 4, topCustomer: "AWEB", yoy: 22 },
  { category: "Toys & Games", revenue: 1250000, cogs: 1000000, rebate: 62500, programs: 4, topCustomer: "Brightside Stores", yoy: 3 },
  { category: "Clothing", revenue: 980000, cogs: 627200, rebate: 24500, programs: 3, topCustomer: "CEF", yoy: -2 },
  { category: "Automotive", revenue: 720000, cogs: 633600, rebate: 32400, programs: 2, topCustomer: "Northwind Retail", yoy: 14 },
];

/** Share of the year-to-date figures falling in each quarter (Q4 runs to today). */
const PERIODS = [
  { key: "ytd", label: "Year to date 2026", share: 1 },
  { key: "q1", label: "Q1 2026 (Jan–Mar)", share: 0.27 },
  { key: "q2", label: "Q2 2026 (Apr–Jun)", share: 0.3 },
  { key: "q3", label: "Q3 2026 (Jul–Sep)", share: 0.33 },
  { key: "q4", label: "Q4 2026 to date", share: 0.1 },
] as const;
type PeriodKey = (typeof PERIODS)[number]["key"];

type Row = Base & { rebatePct: number; grossMargin: number; netMargin: number };

const derive = (b: Base, share: number): Row => {
  const revenue = Math.round(b.revenue * share);
  const cogs = Math.round(b.cogs * share);
  const rebate = Math.round(b.rebate * share);
  return {
    ...b,
    revenue,
    cogs,
    rebate,
    rebatePct: (rebate / revenue) * 100,
    grossMargin: ((revenue - cogs) / revenue) * 100,
    netMargin: ((revenue - cogs - rebate) / revenue) * 100,
  };
};

/** Net margin below this after rebate is flagged for a rate review. */
const LOW_MARGIN = 10;

const FILTERS: ReportFilter<Row>[] = [
  { kind: "select", key: "category", label: "Product category", get: (r) => r.category, all: "All categories" },
  { kind: "range", key: "revenue", label: "Revenue", unit: "£", get: (r) => r.revenue },
  { kind: "range", key: "gm", label: "Gross margin", unit: "%", get: (r) => r.grossMargin },
  { kind: "range", key: "rate", label: "Rebate rate", unit: "%", get: (r) => r.rebatePct },
];

function ProductCategoryPage() {
  const [period, setPeriod] = useState<PeriodKey>("ytd");
  const share = PERIODS.find((p) => p.key === period)!.share;
  const rows = useMemo(() => BASE.map((b) => derive(b, share)), [share]);

  const columns: ReportColumn<Row>[] = [
    { key: "category", header: "Product category", className: "font-semibold", csv: (r) => r.category, cell: (r) => r.category },
    { key: "revenue", header: "Total revenue", align: "right", className: "tabular-nums", sort: (r) => r.revenue, csv: (r) => r.revenue, cell: (r) => gbp(r.revenue) },
    { key: "cogs", header: "Total COGS", align: "right", className: "tabular-nums", csv: (r) => r.cogs, cell: (r) => gbp(r.cogs) },
    { key: "rebate", header: "Rebate accrued", align: "right", className: "tabular-nums font-semibold", sort: (r) => r.rebate, csv: (r) => r.rebate, cell: (r) => gbp(r.rebate) },
    { key: "rebatePct", header: "Rebate % of revenue", align: "right", className: "tabular-nums", csv: (r) => Number(r.rebatePct.toFixed(2)), cell: (r) => pc(r.rebatePct) },
    { key: "gm", header: "Gross margin %", align: "right", className: "tabular-nums", sort: (r) => r.grossMargin, csv: (r) => Number(r.grossMargin.toFixed(2)), cell: (r) => pc(r.grossMargin) },
    {
      key: "nm",
      header: "Net margin after rebate",
      align: "right",
      sort: (r) => r.netMargin,
      csv: (r) => Number(r.netMargin.toFixed(2)),
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          {r.netMargin < LOW_MARGIN && <Tag tone="warning">Low margin</Tag>}
          <span className={`tabular-nums ${r.netMargin < LOW_MARGIN ? "font-semibold text-warning-foreground" : ""}`}>{pc(r.netMargin)}</span>
        </span>
      ),
    },
    { key: "programs", header: "Active programs", align: "right", className: "tabular-nums", csv: (r) => r.programs, cell: (r) => r.programs },
    { key: "top", header: "Top customer by rebate", csv: (r) => r.topCustomer, cell: (r) => r.topCustomer },
    {
      key: "yoy",
      header: "YoY growth in rebate",
      align: "right",
      csv: (r) => r.yoy,
      cell: (r) => <span className="tabular-nums">{`${r.yoy > 0 ? "+" : ""}${pc(r.yoy, 0)}`}</span>,
    },
  ];

  const totals = (shown: Row[]) => {
    const revenue = shown.reduce((n, r) => n + r.revenue, 0);
    const cogs = shown.reduce((n, r) => n + r.cogs, 0);
    const rebate = shown.reduce((n, r) => n + r.rebate, 0);
    return { revenue, cogs, rebate, rebatePct: revenue ? (rebate / revenue) * 100 : 0, gm: revenue ? ((revenue - cogs) / revenue) * 100 : 0, nm: revenue ? ((revenue - cogs - rebate) / revenue) * 100 : 0 };
  };

  return (
    <SpecReport
      title="Product category rebate analysis"
      subtitle="Which product lines drive rebate liability, and whether rebates are eating into low-margin categories."
      rows={rows}
      rowKey={(r) => r.category}
      noun="categories"
      columns={columns}
      filters={FILTERS}
      defaultSort={{ key: "rebate", dir: "desc" }}
      csvName={`product-category-rebates-${period}`}
      actions={
        <label className="flex items-center gap-2 text-sm font-medium">
          Period
          <select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className={inputCls.replace("w-full", "w-auto")}>
            {PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      }
      kpis={(shown) => {
        const t = totals(shown);
        return [
          { label: "Total revenue", value: gbp(t.revenue) },
          { label: "Rebate accrued", value: gbp(t.rebate), hint: `${pc(t.rebatePct)} of revenue`, tone: "navy" },
          { label: "Net margin after rebate", value: pc(t.nm), hint: `Gross margin ${pc(t.gm)}` },
          { label: `Below ${LOW_MARGIN}% net margin`, value: `${shown.filter((r) => r.netMargin < LOW_MARGIN).length}`, tone: "warning" },
        ];
      }}
      footer={(shown) => {
        const t = totals(shown);
        return (
          <tr>
            <FootLabel colSpan={1} />
            <FootCell>{gbp(t.revenue)}</FootCell>
            <FootCell>{gbp(t.cogs)}</FootCell>
            <FootCell>{gbp(t.rebate)}</FootCell>
            <FootCell>{pc(t.rebatePct)}</FootCell>
            <FootCell>{pc(t.gm)}</FootCell>
            <FootCell>{pc(t.nm)}</FootCell>
            <FootCell>{shown.reduce((n, r) => n + r.programs, 0)}</FootCell>
            <FootCell colSpan={2} />
          </tr>
        );
      }}
    />
  );
}
