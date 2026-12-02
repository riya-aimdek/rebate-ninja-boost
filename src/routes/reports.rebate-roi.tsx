import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Btn, Card, DetailGrid, notifySuccess } from "@/components/pricing/kit";
import { FilterBar, Field, ReportShell, inputCls } from "@/components/ReportShell";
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
  rebatePct: number;
  growth: number;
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
    rebatePct: (rebate / revenue) * 100,
    growth: ((revenue - priorRevenue) / priorRevenue) * 100,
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
const signed = (n: number, digits = 1) => `${n > 0 ? "+" : ""}${pc(n, digits)}`;

function summaryText(m: Metrics, scope: string) {
  const up = m.roi >= m.priorRoi;
  return [
    `${scope}: we spent ${compact(m.rebate)} on rebates year to date, ${pc(m.rebatePct, 1)} of ${compact(m.revenue)} revenue.`,
    `Every £1 of rebate generated ${roiText(m.roi)} of revenue, ${up ? "up" : "down"} from ${roiText(m.priorRoi)} last year, so the rebate program is ${up ? "getting more" : "becoming less"} efficient.`,
    `Revenue is ${m.growth >= 0 ? "up" : "down"} ${pc(Math.abs(m.growth), 1)} year on year.`,
    `Rebates take average gross profit from ${pc(m.gpWithout, 1)} to ${pc(m.gpWith, 1)}.`,
  ].join(" ");
}

function RebateRoiPage() {
  const [cp, setCp] = useState("all");
  const m = useMemo(
    () => metrics(cp === "all" ? FIN : FIN.filter((r) => r.counterparty === cp)),
    [cp],
  );
  const scope = cp === "all" ? "Across all customers" : `For ${cp}`;
  const summary = summaryText(m, scope);
  const roiUp = m.roi >= m.priorRoi;

  const rows: Array<[string, string, string | number]> = [
    ["Total rebates paid YTD", gbp(m.rebate), m.rebate],
    ["Total revenue YTD", gbp(m.revenue), m.revenue],
    ["Rebate as % of revenue", pc(m.rebatePct), Number(m.rebatePct.toFixed(2))],
    ["Revenue growth YoY", signed(m.growth), Number(m.growth.toFixed(2))],
    ["Rebate ROI (revenue per £1 of rebate)", roiText(m.roi), Number(m.roi.toFixed(2))],
    ["Prior year ROI", roiText(m.priorRoi), Number(m.priorRoi.toFixed(2))],
    ["Average gross profit (with rebate)", pc(m.gpWith), Number(m.gpWith.toFixed(2))],
    ["Average gross profit (without rebate)", pc(m.gpWithout), Number(m.gpWithout.toFixed(2))],
  ];

  const exportCsv = () => {
    downloadCsv(
      `rebate-roi-${cp === "all" ? "all" : cp.toLowerCase().replace(/\W+/g, "-")}-${TODAY}.csv`,
      rows.map(([metric, , value]) => ({
        Counterparty: cp === "all" ? "All customers" : cp,
        Metric: metric,
        Value: value,
      })),
    );
    notifySuccess("CSV exported", `${rows.length} metrics downloaded`);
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
      exportCount={rows.length}
      kpis={[
        { label: "Total rebates paid YTD", value: compact(m.rebate), hint: gbp(m.rebate) },
        {
          label: "Total revenue YTD",
          value: compact(m.revenue),
          hint: `${signed(m.growth)} year on year`,
        },
        { label: "Rebate as % of revenue", value: pc(m.rebatePct), tone: "navy" },
        {
          label: "Rebate ROI",
          value: roiText(m.roi),
          hint: `Per £1 of rebate · prior year ${roiText(m.priorRoi)} (${m.roi - m.priorRoi >= 0 ? "+" : "−"}${roiText(Math.abs(m.roi - m.priorRoi))})`,
          tone: roiUp ? "success" : "warning",
        },
      ]}
    >
      <FilterBar>
        <Field label="Counterparty">
          <select value={cp} onChange={(e) => setCp(e.target.value)} className={inputCls}>
            <option value="all">All counterparties</option>
            {FIN.map((r) => r.counterparty)
              .sort()
              .map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
          </select>
        </Field>
      </FilterBar>

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <Card title="Financial impact">
          <DetailGrid
            columns={2}
            items={rows.map(([label, value]) => ({
              label,
              value: <span className="tabular-nums">{value}</span>,
            }))}
          />
        </Card>
        <Card
          title="Plain-English summary"
          actions={
            <Btn variant="outline" icon={Copy} onClick={copySummary}>
              Copy summary
            </Btn>
          }
        >
          <p className="text-base">{summary}</p>
        </Card>
      </div>
    </ReportShell>
  );
}
