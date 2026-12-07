import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { Copy, X } from "lucide-react";
import { toast } from "sonner";
import {
  Btn,
  Card,
  DataTable,
  KpiTile,
  notifySuccess,
  type Column,
} from "@/components/pricing/kit";
import { ReportShell, inputCls } from "@/components/ReportShell";
import {
  sortRows,
  sortableHeaders,
  type SortSpec,
  type SortableColumn,
} from "@/components/reports/sortable";
import { TODAY, downloadCsv } from "@/lib/pricing/csv";
import { gbp } from "@/lib/reports/data";
import { pc } from "@/lib/reports/tiers";

export const Route = createFileRoute("/reports/rebate-roi")({
  head: () => ({
    meta: [
      { title: "Rebate ROI & financial impact · Rebate Ninja" },
      {
        name: "description",
        content:
          "Executive summary of revenue generated for every pound spent on rebates, against last year.",
      },
    ],
  }),
  component: RebateRoiPage,
});

/** Year-to-date 2026 and the same period of 2025, per customer. */
type Fin = {
  counterparty: string;
  revenue: number;
  cogs: number;
  rebate: number;
  priorRevenue: number;
  priorRebate: number;
};
const FIN: Fin[] = [
  {
    counterparty: "ANU",
    revenue: 9200000,
    cogs: 7176000,
    rebate: 410000,
    priorRevenue: 7950000,
    priorRebate: 440000,
  },
  {
    counterparty: "Brightside Stores",
    revenue: 5600000,
    cogs: 4424000,
    rebate: 236000,
    priorRevenue: 4900000,
    priorRebate: 252000,
  },
  {
    counterparty: "CEF",
    revenue: 4100000,
    cogs: 3198000,
    rebate: 198000,
    priorRevenue: 3700000,
    priorRebate: 205000,
  },
  {
    counterparty: "Northwind Retail",
    revenue: 3900000,
    cogs: 3042000,
    rebate: 172000,
    priorRevenue: 3500000,
    priorRebate: 180000,
  },
  {
    counterparty: "Harbour Foods",
    revenue: 2700000,
    cogs: 2133000,
    rebate: 128000,
    priorRevenue: 2300000,
    priorRebate: 120000,
  },
  {
    counterparty: "AWEB",
    revenue: 2500000,
    cogs: 1923000,
    rebate: 96000,
    priorRevenue: 2168389,
    priorRebate: 66835,
  },
];

type Metrics = {
  rebate: number;
  revenue: number;
  priorRebate: number;
  priorRevenue: number;
  rebatePct: number;
  priorRebatePct: number;
  growth: number;
  rebateGrowth: number;
  roi: number;
  priorRoi: number;
  gpWith: number;
  gpWithout: number;
};

function metrics(rows: Fin[]): Metrics {
  const sum = (k: keyof Omit<Fin, "counterparty">) => rows.reduce((n, r) => n + r[k], 0);
  const revenue = sum("revenue");
  const cogs = sum("cogs");
  const rebate = sum("rebate");
  const priorRevenue = sum("priorRevenue");
  const priorRebate = sum("priorRebate");
  return {
    rebate,
    revenue,
    priorRebate,
    priorRevenue,
    rebatePct: (rebate / revenue) * 100,
    priorRebatePct: (priorRebate / priorRevenue) * 100,
    growth: ((revenue - priorRevenue) / priorRevenue) * 100,
    rebateGrowth: ((rebate - priorRebate) / priorRebate) * 100,
    roi: revenue / rebate,
    priorRoi: priorRevenue / priorRebate,
    gpWith: ((revenue - cogs - rebate) / revenue) * 100,
    gpWithout: ((revenue - cogs) / revenue) * 100,
  };
}

/** £1.24M / £28.0M / £410K: board-pack style amounts. */
function compact(n: number) {
  if (Math.abs(n) >= 1_000_000) return `£${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (Math.abs(n) >= 1_000) return `£${Math.round(n / 1_000)}K`;
  return gbp(n);
}
const roiText = (n: number) => gbp(n, 2);
const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
const signed = (n: number, digits = 1) => `${sign(n)}${pc(Math.abs(n), digits)}`;
const signedGbp = (n: number, digits = 0) => `${sign(n)}${gbp(Math.abs(n), digits)}`;
const points = (n: number) => `${sign(n)}${Math.abs(n).toFixed(1)} pts`;

function summaryText(m: Metrics, scope: string) {
  const up = m.roi >= m.priorRoi;
  return [
    `${scope}: we spent ${compact(m.rebate)} on rebates year to date, ${pc(m.rebatePct, 1)} of ${compact(m.revenue)} revenue.`,
    `Every £1 of rebate generated ${roiText(m.roi)} of revenue, ${up ? "up" : "down"} from ${roiText(m.priorRoi)} last year, so the rebate program is ${up ? "getting more" : "becoming less"} efficient.`,
    `Revenue is ${m.growth >= 0 ? "up" : "down"} ${pc(Math.abs(m.growth), 1)} year on year.`,
    `Rebates take average gross profit from ${pc(m.gpWithout, 1)} to ${pc(m.gpWith, 1)}.`,
  ].join(" ");
}

/** Change cell: green when the move is good for the business, red when it is not. */
function Change({ text, good }: { text: string; good: boolean }) {
  return (
    <span className={`tabular-nums font-semibold ${good ? "text-success" : "text-destructive"}`}>
      {text}
    </span>
  );
}

type CompareRow = { metric: string; now: string; prior: string; change: ReactNode };
type CustomerRow = Fin & { m: Metrics };

const COMPARE_COLUMNS: Column<CompareRow>[] = [
  { key: "metric", header: "Metric", className: "font-medium", cell: (r) => r.metric },
  { key: "now", header: "2026 YTD", className: "tabular-nums font-semibold", cell: (r) => r.now },
  {
    key: "prior",
    header: "2025 same period",
    className: "tabular-nums text-muted-foreground",
    cell: (r) => r.prior,
  },
  { key: "change", header: "Change", cell: (r) => r.change },
];

const CUSTOMER_COLUMNS: SortableColumn<CustomerRow>[] = [
  {
    key: "counterparty",
    label: "Customer",
    header: "Customer",
    className: "font-medium",
    sort: (r) => r.counterparty,
    cell: (r) => r.counterparty,
  },
  {
    key: "revenue",
    label: "Revenue YTD",
    header: "Revenue YTD",
    className: "tabular-nums",
    sort: (r) => r.revenue,
    cell: (r) => gbp(r.revenue),
  },
  {
    key: "rebate",
    label: "Rebates YTD",
    header: "Rebates YTD",
    className: "tabular-nums",
    sort: (r) => r.rebate,
    cell: (r) => gbp(r.rebate),
  },
  {
    key: "pct",
    label: "Rebate % of revenue",
    header: "Rebate % of revenue",
    className: "tabular-nums",
    sort: (r) => r.m.rebatePct,
    cell: (r) => pc(r.m.rebatePct),
  },
  {
    key: "roi",
    label: "ROI",
    header: "ROI",
    className: "tabular-nums font-semibold",
    sort: (r) => r.m.roi,
    cell: (r) => roiText(r.m.roi),
  },
  {
    key: "prior",
    label: "Prior year ROI",
    header: "Prior year ROI",
    className: "tabular-nums text-muted-foreground",
    sort: (r) => r.m.priorRoi,
    cell: (r) => roiText(r.m.priorRoi),
  },
  {
    key: "change",
    label: "Change",
    header: "Change",
    sort: (r) => r.m.roi - r.m.priorRoi,
    cell: (r) => (
      <Change text={signedGbp(r.m.roi - r.m.priorRoi, 2)} good={r.m.roi >= r.m.priorRoi} />
    ),
  },
];

const CUSTOMERS: CustomerRow[] = FIN.map((r) => ({ ...r, m: metrics([r]) }));
const CUSTOMER_NAMES = FIN.map((r) => r.counterparty).sort();

function RebateRoiPage() {
  const [cp, setCp] = useState("all");
  const [sort, setSort] = useState<SortSpec | null>({ key: "roi", dir: "desc" });
  const m = useMemo(
    () => metrics(cp === "all" ? FIN : FIN.filter((r) => r.counterparty === cp)),
    [cp],
  );
  const scope = cp === "all" ? "Across all customers" : `For ${cp}`;
  const summary = summaryText(m, scope);
  const roiUp = m.roi >= m.priorRoi;
  const marginCost = m.gpWithout - m.gpWith;

  const compare: CompareRow[] = [
    {
      metric: "Revenue",
      now: gbp(m.revenue),
      prior: gbp(m.priorRevenue),
      change: <Change text={signed(m.growth)} good={m.growth >= 0} />,
    },
    {
      metric: "Rebates paid",
      now: gbp(m.rebate),
      prior: gbp(m.priorRebate),
      // Rebates growing slower than revenue is the good direction.
      change: <Change text={signed(m.rebateGrowth)} good={m.rebateGrowth <= m.growth} />,
    },
    {
      metric: "Rebate as % of revenue",
      now: pc(m.rebatePct),
      prior: pc(m.priorRebatePct),
      change: (
        <Change
          text={points(m.rebatePct - m.priorRebatePct)}
          good={m.rebatePct <= m.priorRebatePct}
        />
      ),
    },
    {
      metric: "Revenue per £1 of rebate (ROI)",
      now: roiText(m.roi),
      prior: roiText(m.priorRoi),
      change: <Change text={signedGbp(m.roi - m.priorRoi, 2)} good={roiUp} />,
    },
  ];

  const sortedCustomers = sortRows(CUSTOMERS, CUSTOMER_COLUMNS, sort);

  const exportCsv = () => {
    const rows = cp === "all" ? CUSTOMERS : CUSTOMERS.filter((r) => r.counterparty === cp);
    downloadCsv(
      `rebate-roi-${cp === "all" ? "all" : cp.toLowerCase().replace(/\W+/g, "-")}-${TODAY}.csv`,
      rows.map((r) => ({
        Customer: r.counterparty,
        "Revenue YTD": r.revenue,
        "Rebates YTD": r.rebate,
        "Rebate % of revenue": Number(r.m.rebatePct.toFixed(2)),
        "ROI (revenue per £1 of rebate)": Number(r.m.roi.toFixed(2)),
        "Prior year revenue": r.priorRevenue,
        "Prior year rebates": r.priorRebate,
        "Prior year ROI": Number(r.m.priorRoi.toFixed(2)),
        "Gross profit with rebate %": Number(r.m.gpWith.toFixed(2)),
        "Gross profit without rebate %": Number(r.m.gpWithout.toFixed(2)),
      })),
    );
    notifySuccess(
      "CSV exported",
      `${rows.length} ${rows.length === 1 ? "customer" : "customers"} downloaded`,
    );
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      notifySuccess("Summary copied", "Paste it into your board pack");
    } catch {
      toast.error("Couldn't copy the summary", {
        description: "Your browser blocked clipboard access. Select the text and copy it manually.",
      });
    }
  };

  return (
    <ReportShell
      title="Rebate ROI & financial impact"
      subtitle="How much revenue each pound of rebate generates, and how that compares with last year."
      onExport={exportCsv}
      exportCount={CUSTOMERS.length}
    >
      {/* The filter drives every figure below, so it comes first, as one compact row. */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <label htmlFor="roi-customer" className="text-sm font-semibold">
          Customer
        </label>
        <select
          id="roi-customer"
          value={cp}
          onChange={(e) => setCp(e.target.value)}
          className={`${inputCls} max-w-64`}
        >
          <option value="all">All customers</option>
          {CUSTOMER_NAMES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {cp !== "all" && (
          <Btn variant="ghost" icon={X} onClick={() => setCp("all")}>
            Show all customers
          </Btn>
        )}
      </div>

      <section
        aria-label="Key figures"
        className="grid gap-3 sm:gap-4 grid-cols-2 xl:grid-cols-4 mb-6"
      >
        <KpiTile label="Total rebates paid YTD" value={compact(m.rebate)} hint={gbp(m.rebate)} />
        <KpiTile
          label="Total revenue YTD"
          value={compact(m.revenue)}
          hint={`${signed(m.growth)} year on year`}
        />
        <KpiTile label="Rebate as % of revenue" value={pc(m.rebatePct)} tone="navy" />
        <KpiTile
          label="Rebate ROI"
          value={roiText(m.roi)}
          hint={`Revenue per £1 of rebate, ${signedGbp(m.roi - m.priorRoi, 2)} on last year`}
          tone={roiUp ? "success" : "warning"}
        />
      </section>

      {/* The one paragraph a director reads, so it sits above the detail. */}
      <section
        aria-labelledby="roi-summary"
        className="mb-6 rounded-xl border border-brand/30 bg-brand-soft px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="min-w-0">
          <h2 id="roi-summary" className="text-xl lg:text-2xl leading-[1.2] font-semibold mb-2">
            In plain English
          </h2>
          <p className="text-base">{summary}</p>
        </div>
        <Btn variant="outline" icon={Copy} onClick={copySummary} className="shrink-0 self-start">
          Copy summary
        </Btn>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] mb-6">
        <Card
          title="This year vs last year"
          className="overflow-hidden"
          subtitle="Year to date against the same period of 2025"
          padded={false}
        >
          <DataTable
            caption="This year vs last year"
            columns={COMPARE_COLUMNS}
            rows={compare}
            rowKey={(r) => r.metric}
            numbered={false}
            flush
          />
        </Card>

        <Card title="Margin impact" subtitle="Average gross profit before and after rebates">
          <dl className="flex flex-col gap-4">
            {[
              { label: "Without rebates", value: m.gpWithout, bar: "bg-navy" },
              { label: "With rebates", value: m.gpWith, bar: "bg-brand" },
            ].map((b) => (
              <div key={b.label}>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <dt className="text-sm text-muted-foreground">{b.label}</dt>
                  <dd className="text-xl font-bold tabular-nums">{pc(b.value, 1)}</dd>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden" aria-hidden>
                  <div
                    className={`h-full rounded-full ${b.bar}`}
                    style={{
                      width: `${Math.min(100, (b.value / Math.max(m.gpWithout, 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground mt-4 pt-4 border-t border-border">
            Rebates cost{" "}
            <span className="font-semibold text-foreground">{marginCost.toFixed(1)} points</span> of
            gross margin, {gbp(m.rebate)} year to date.
          </p>
        </Card>
      </div>

      <Card
        title="ROI by customer"
        className="overflow-hidden"
        subtitle="Select a customer to focus the figures above on them; select again to show all."
        padded={false}
      >
        <DataTable
          caption="ROI by customer"
          columns={sortableHeaders(CUSTOMER_COLUMNS, sort, setSort)}
          rows={sortedCustomers}
          rowKey={(r) => r.counterparty}
          numbered={false}
          flush
          onRowClick={(r) => setCp(r.counterparty === cp ? "all" : r.counterparty)}
          selectedKey={cp === "all" ? null : cp}
        />
      </Card>
    </ReportShell>
  );
}
