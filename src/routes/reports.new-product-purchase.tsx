import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileDown, Play, RotateCcw, SearchX, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { ReportShell, FilterBar, Field, fmtDate, inputCls } from "@/components/ReportShell";
import { gbp } from "@/lib/reports/data";
import { MultiSelect } from "@/components/reports/MultiSelect";
import { FootCell, FootLabel } from "@/components/reports/SpecReport";
import {
  sortRows,
  sortableHeaders,
  type SortSpec,
  type SortableColumn,
} from "@/components/reports/sortable";
import {
  Btn,
  Card,
  DataTable,
  EmptyState,
  SearchInput,
  Skeleton,
  Tag,
  notifySuccess,
} from "@/components/pricing/kit";
import { TODAY, downloadCsv } from "@/lib/pricing/csv";
import { printReport } from "@/lib/reports/print";

/** Report money: GBP with pence, matching the other rebate reports. */
const money2 = (n: number) => gbp(n, 2);

export const Route = createFileRoute("/reports/new-product-purchase")({
  head: () => ({
    meta: [
      { title: "New product purchases · Rebate Ninja" },
      {
        name: "description",
        content:
          "Products an account bought in the selected period that it had not bought in the lookback window before it.",
      },
    ],
  }),
  // Saved views open this report already generated, e.g. ?from=2026-01-01&to=2026-06-30.
  validateSearch: (s: Record<string, unknown>): { from?: string; to?: string } => {
    const iso = (v: unknown) =>
      typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
    return { from: iso(s.from), to: iso(s.to) };
  },
  component: NewProductPurchasePage,
});

/* ------------------------------------------------------------------ */
/* Demo data: accounts (with child accounts), products, invoice lines   */
/* ------------------------------------------------------------------ */

type Account = { id: string; name: string; parent?: string; region: string; channel: string };
const ACCOUNTS: Account[] = [
  {
    id: "ACC-ARROW",
    name: "Arrow Electronics India Group",
    region: "West",
    channel: "Distributor",
  },
  {
    id: "ACC-ARROW-SUR",
    name: "Arrow Electronics Surat ROC",
    parent: "ACC-ARROW",
    region: "West",
    channel: "Distributor",
  },
  {
    id: "ACC-ARROW-BLR",
    name: "Arrow Bengaluru, Bommanahalli Depot",
    parent: "ACC-ARROW",
    region: "South",
    channel: "Distributor",
  },
  {
    id: "ACC-ARROW-NOI",
    name: "Arrow Noida, Sector 80 Warehouse",
    parent: "ACC-ARROW",
    region: "North",
    channel: "Distributor",
  },
  { id: "ACC-AQUA", name: "Aquaserv Energy Services LLC", region: "East", channel: "Direct" },
  {
    id: "ACC-AQUA-NC",
    name: "Aquaserv Energy Services LLC (Candler, NC)",
    parent: "ACC-AQUA",
    region: "East",
    channel: "Direct",
  },
  {
    id: "ACC-AQUA-MI",
    name: "Aquaserv Energy Services LLC (Detroit, MI)",
    parent: "ACC-AQUA",
    region: "North",
    channel: "Direct",
  },
  { id: "ACC-BRIGHT", name: "Bright Home Traders", region: "East", channel: "Online" },
  { id: "ACC-CLEVE", name: "Cleveland Clinic", region: "North", channel: "Direct" },
  { id: "ACC-EMART", name: "ElectroMart India", region: "West", channel: "Online" },
  { id: "ACC-HCA", name: "HCA Healthcare", region: "South", channel: "Direct" },
];

type Product = {
  sku: string;
  name: string;
  category: string;
  department: string;
  price: number;
  launched: string;
};
const PRODUCTS: Product[] = [
  {
    sku: "MCU-SAMD21",
    name: "ATSAMD21 Cortex-M0 MCU",
    category: "Microcontrollers",
    department: "Semiconductors",
    price: 5.2,
    launched: "2024-01",
  },
  {
    sku: "MCU-SAMV71",
    name: "ATSAMV71 Cortex-M7 MCU",
    category: "Microcontrollers",
    department: "Semiconductors",
    price: 22,
    launched: "2024-01",
  },
  {
    sku: "MCU-PIC32",
    name: "PIC32MX795 MCU",
    category: "Microcontrollers",
    department: "Semiconductors",
    price: 8.9,
    launched: "2024-01",
  },
  {
    sku: "MCU-RA6M5",
    name: "RA6M5 Cortex-M33 MCU",
    category: "Microcontrollers",
    department: "Semiconductors",
    price: 11.4,
    launched: "2026-05",
  },
  {
    sku: "PWR-LTC3780",
    name: "LTC3780 Buck-Boost Controller",
    category: "Power management",
    department: "Semiconductors",
    price: 8.5,
    launched: "2024-01",
  },
  {
    sku: "PWR-TPS6521",
    name: "TPS65219 PMIC",
    category: "Power management",
    department: "Semiconductors",
    price: 3.75,
    launched: "2026-02",
  },
  {
    sku: "SNS-BME688",
    name: "BME688 Gas Sensor",
    category: "Sensors",
    department: "Semiconductors",
    price: 9.6,
    launched: "2024-01",
  },
  {
    sku: "SNS-VL53L8",
    name: "VL53L8 ToF Sensor",
    category: "Sensors",
    department: "Semiconductors",
    price: 7.1,
    launched: "2026-07",
  },
  {
    sku: "CON-M12-8P",
    name: "M12 8-Pin Circular Connector",
    category: "Connectors",
    department: "Electromechanical",
    price: 14.3,
    launched: "2024-01",
  },
  {
    sku: "CON-USB-C",
    name: "USB-C Receptacle, 24-Pin",
    category: "Connectors",
    department: "Electromechanical",
    price: 0.85,
    launched: "2024-01",
  },
  {
    sku: "PAS-MLCC-10U",
    name: "MLCC 10µF 25V X7R",
    category: "Capacitors",
    department: "Passives",
    price: 0.12,
    launched: "2024-01",
  },
];

const PROGRAMS: { id: string; name: string; categories: string[] }[] = [
  {
    id: "PRG-NPI-26",
    name: "New Product Introduction Incentive 2026",
    categories: ["Microcontrollers", "Sensors"],
  },
  { id: "PRG-PWR-26", name: "Power Growth Rebate 2026", categories: ["Power management"] },
  { id: "PRG-CON-26", name: "Connector Volume Rebate 2026", categories: ["Connectors"] },
  { id: "PRG-PAS-26", name: "Passives Range Builder 2026", categories: ["Capacitors"] },
];

const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, "en-GB"));
const REGIONS = uniq(ACCOUNTS.map((a) => a.region));
const CHANNELS = uniq(ACCOUNTS.map((a) => a.channel));
const DEPARTMENTS = uniq(PRODUCTS.map((p) => p.department));
const CATEGORIES = uniq(PRODUCTS.map((p) => p.category));

type Line = {
  account: Account;
  product: Product;
  invoice: string;
  date: string;
  qty: number;
  total: number;
};

const pad = (n: number) => String(n).padStart(2, "0");
const hash = (a: number, b: number, c: number) => {
  let x = Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul(c + 1, 83492791);
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return (x ^ (x >>> 16)) >>> 0;
};

const LINES: Line[] = (() => {
  const out: Line[] = [];
  const [ty, tm, td] = TODAY.split("-").map(Number);
  for (let i = 2024 * 12; i <= ty * 12 + tm - 1; i++) {
    const y = Math.floor(i / 12);
    const m = (i % 12) + 1;
    const month = `${y}-${pad(m)}`;
    ACCOUNTS.forEach((a, ai) =>
      PRODUCTS.forEach((p, pi) => {
        if (month < p.launched) return;
        const hv = hash(ai, pi, i);
        const core = (ai + pi) % 3 === 0;
        if (!(core ? hv % 3 !== 0 : hv % 13 === 0)) return;
        const day = Math.min(1 + (hv % 27), y === ty && m === tm ? td : 28);
        const qty = core ? 50 + (hv % 550) : 1 + (hv % 60);
        out.push({
          account: a,
          product: p,
          invoice: `INV-${y}${pad(m)}${pad(day)}-${pad(ai + 1)}`,
          date: `${month}-${pad(day)}`,
          qty,
          total: Math.round(qty * p.price * 100) / 100,
        });
      }),
    );
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
})();

/* ------------------------------------------------------------------ */
/* Criteria and the "new purchase" rule                                 */
/* ------------------------------------------------------------------ */

const LOOKBACKS = [3, 6, 12, 18, 24] as const;
type Criteria = {
  from: string;
  to: string;
  lookback: number;
  departments: string[];
  channels: string[];
  regions: string[];
  accounts: string[];
  categories: string[];
  programs: string[];
};

const [TY, TM] = TODAY.split("-").map(Number);
const DEFAULT_CRITERIA: Criteria = {
  from: `${TM === 1 ? TY - 1 : TY}-${pad(TM === 1 ? 12 : TM - 1)}-01`,
  to: TODAY,
  lookback: 12,
  departments: [],
  channels: [],
  regions: [],
  accounts: [],
  categories: [],
  programs: [],
};

function minusMonths(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const i = y * 12 + (m - 1) - n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}-${pad(d)}`;
}
const monthsBetween = (a: string, b: string) => {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return by * 12 + bm - (ay * 12 + am);
};

type Row = {
  key: string;
  accountId: string;
  account: string;
  parent?: string;
  region: string;
  channel: string;
  product: string;
  sku: string;
  category: string;
  invoice: string;
  date: string;
  type: "First purchase" | "Returning";
  gapMonths?: number;
  qty: number;
  price: number;
  total: number;
};

function buildRows(c: Criteria): Row[] {
  // Picking a parent account includes its child accounts.
  const accountSet = c.accounts.length
    ? new Set(
        ACCOUNTS.filter(
          (a) => c.accounts.includes(a.id) || (a.parent && c.accounts.includes(a.parent)),
        ).map((a) => a.id),
      )
    : null;
  const programCats = c.programs.length
    ? new Set(PROGRAMS.filter((p) => c.programs.includes(p.id)).flatMap((p) => p.categories))
    : null;
  const windowStart = minusMonths(c.from, c.lookback);
  const seen = new Set<string>();
  const rows: Row[] = [];
  for (const l of LINES) {
    if (l.date < c.from || l.date > c.to) continue;
    const { account: a, product: p } = l;
    if (accountSet && !accountSet.has(a.id)) continue;
    if (c.regions.length && !c.regions.includes(a.region)) continue;
    if (c.channels.length && !c.channels.includes(a.channel)) continue;
    if (c.departments.length && !c.departments.includes(p.department)) continue;
    if (c.categories.length && !c.categories.includes(p.category)) continue;
    if (programCats && !programCats.has(p.category)) continue;
    const pair = `${a.id}|${p.sku}`;
    if (seen.has(pair)) continue; // only the first purchase in the period
    seen.add(pair);
    let last: string | undefined;
    for (const h of LINES) {
      if (h.date >= c.from) break;
      if (h.account.id === a.id && h.product.sku === p.sku) last = h.date;
    }
    if (last && last >= windowStart) continue; // bought within the lookback window: not new
    rows.push({
      key: `${pair}|${l.invoice}`,
      accountId: a.id,
      account: a.name,
      parent: a.parent ? ACCOUNTS.find((x) => x.id === a.parent)?.name : undefined,
      region: a.region,
      channel: a.channel,
      product: p.name,
      sku: p.sku,
      category: p.category,
      invoice: l.invoice,
      date: l.date,
      type: last ? "Returning" : "First purchase",
      gapMonths: last ? monthsBetween(last, l.date) : undefined,
      qty: l.qty,
      price: p.price,
      total: l.total,
    });
  }
  return rows;
}

const typeLabel = (r: Row) =>
  r.type === "Returning" ? `Returning after ${r.gapMonths} months` : "First purchase";

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

function NewProductPurchasePage() {
  const search = Route.useSearch();
  const fromView = !!(search.from && search.to && search.from <= search.to);
  const [draft, setDraft] = useState<Criteria>(() =>
    fromView ? { ...DEFAULT_CRITERIA, from: search.from!, to: search.to! } : DEFAULT_CRITERIA,
  );
  // A saved view opens with its results already generated.
  const [applied, setApplied] = useState<Criteria | null>(() => (fromView ? draft : null));
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState<Date | null>(null);
  useEffect(() => {
    if (fromView) setRanAt(new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [touched, setTouched] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortSpec | null>({ key: "date", dir: "desc" });
  const resultsRef = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof Criteria>(k: K, v: Criteria[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));
  const fromError = !draft.from ? "Enter a start date" : undefined;
  const toError = !draft.to
    ? "Enter an end date"
    : draft.from && draft.to < draft.from
      ? "End date must be on or after the start date"
      : undefined;
  const invalid = !!(fromError || toError);
  const dirty = applied !== null && JSON.stringify(applied) !== JSON.stringify(draft);
  const isDefault = JSON.stringify(draft) === JSON.stringify(DEFAULT_CRITERIA);

  const rows = useMemo(() => (applied ? buildRows(applied) : []), [applied]);
  const ql = q.trim().toLowerCase();
  const searched = useMemo(
    () =>
      ql
        ? rows.filter((r) =>
            [r.account, r.product, r.sku, r.invoice, r.category, r.region].some((v) =>
              v.toLowerCase().includes(ql),
            ),
          )
        : rows,
    [rows, ql],
  );

  const generate = () => {
    setTouched(true);
    if (invalid || running) return;
    setRunning(true);
    window.setTimeout(() => {
      setApplied(draft);
      setRanAt(new Date());
      setQ("");
      setRunning(false);
      window.requestAnimationFrame(() => resultsRef.current?.focus());
    }, 600);
  };
  const reset = () => {
    setDraft(DEFAULT_CRITERIA);
    setTouched(false);
  };

  const columns: SortableColumn<Row>[] = [
    {
      key: "account",
      label: "Account",
      header: "Account",
      className: "min-w-48",
      sort: (r) => r.account,
      cell: (r) => (
        <div>
          <div className="font-medium">{r.account}</div>
          {r.parent && (
            <div className="text-xs text-muted-foreground mt-1">Child of {r.parent}</div>
          )}
        </div>
      ),
    },
    {
      key: "region",
      label: "Region",
      header: "Region",
      sort: (r) => r.region,
      cell: (r) => r.region,
    },
    {
      key: "product",
      label: "Product",
      header: "Product",
      className: "min-w-48",
      sort: (r) => r.product,
      cell: (r) => (
        <div>
          <div className="font-medium">{r.product}</div>
          <div className="text-xs text-muted-foreground">
            <span className="font-mono">{r.sku}</span> · {r.category}
          </div>
        </div>
      ),
    },
    {
      key: "invoice",
      label: "Invoice number",
      header: "Invoice number",
      className: "font-mono text-sm whitespace-nowrap",
      sort: (r) => r.invoice,
      cell: (r) => r.invoice,
    },
    {
      key: "date",
      label: "Invoice date",
      header: "Invoice date",
      className: "whitespace-nowrap",
      sort: (r) => r.date,
      cell: (r) => fmtDate(r.date),
    },
    {
      key: "type",
      label: "Purchase type",
      header: "Purchase type",
      className: "whitespace-nowrap",
      sort: (r) => (r.type === "First purchase" ? -1 : (r.gapMonths ?? 0)),
      cell: (r) => (
        <Tag tone={r.type === "First purchase" ? "success" : "info"}>{typeLabel(r)}</Tag>
      ),
    },
    {
      key: "qty",
      label: "Qty",
      header: "Qty",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.qty,
      cell: (r) => r.qty.toLocaleString("en-GB"),
    },
    {
      key: "price",
      label: "Unit list price",
      header: "Unit list price",
      align: "right",
      className: "tabular-nums",
      sort: (r) => r.price,
      cell: (r) => money2(r.price),
    },
    {
      key: "total",
      label: "Total amount",
      header: "Total amount",
      align: "right",
      className: "tabular-nums font-semibold",
      sort: (r) => r.total,
      cell: (r) => money2(r.total),
    },
  ];
  const sorted = useMemo(() => sortRows(searched, columns, sort), [searched, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = searched.reduce((n, r) => n + r.total, 0);
  const firstCount = searched.filter((r) => r.type === "First purchase").length;
  const byAccount = Object.entries(
    searched.reduce<Record<string, number>>(
      (m, r) => ((m[r.account] = (m[r.account] ?? 0) + r.total), m),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  const byCategory = Object.entries(
    searched.reduce<Record<string, number>>(
      (m, r) => ((m[r.category] = (m[r.category] ?? 0) + r.total), m),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  const lineWord = (n: number) =>
    `${n.toLocaleString("en-GB")} new product ${n === 1 ? "purchase" : "purchases"}`;

  const csvRow = (r: Row) => ({
    "Account ID": r.accountId,
    "Account name": r.account,
    "Parent account": r.parent ?? "",
    Region: r.region,
    Channel: r.channel,
    SKU: r.sku,
    Product: r.product,
    Category: r.category,
    "Invoice number": r.invoice,
    "Invoice date": r.date,
    "Purchase type": typeLabel(r),
    Qty: r.qty,
    "Unit list price": r.price.toFixed(2),
    "Total amount": r.total.toFixed(2),
  });
  const nothing = () => {
    toast.error("Nothing to export", {
      description: "No purchases match. Change the criteria or search, then try again.",
    });
  };
  const exportCsv = () => {
    if (!sorted.length) return nothing();
    downloadCsv(`new-product-purchases-${TODAY}.csv`, sorted.map(csvRow));
    notifySuccess("CSV exported", `${lineWord(sorted.length)} downloaded`);
  };
  const exportPdf = () => {
    if (!sorted.length || !applied) return nothing();
    printReport({
      title: "New product purchases",
      subtitle: `${fmtDate(applied.from)} to ${fmtDate(applied.to)} · not bought in the previous ${applied.lookback} months`,
      fileName: `new-product-purchases-${TODAY}`,
      columns: [
        { label: "Account" },
        { label: "Region" },
        { label: "Product" },
        { label: "Invoice number" },
        { label: "Invoice date" },
        { label: "Purchase type" },
        { label: "Qty", right: true },
        { label: "Unit list price", right: true },
        { label: "Total amount", right: true },
      ],
      rows: sorted.map((r) => [
        r.account,
        r.region,
        `${r.product} (${r.sku})`,
        r.invoice,
        fmtDate(r.date),
        typeLabel(r),
        r.qty.toLocaleString("en-GB"),
        money2(r.price),
        money2(r.total),
      ]),
      foot: { label: `Total (${lineWord(sorted.length)})`, span: 8, cells: [money2(total)] },
    });
  };

  const accountOptions = ACCOUNTS.map((a) => {
    const children = ACCOUNTS.filter((x) => x.parent === a.id).length;
    return {
      value: a.id,
      label: a.name,
      meta: children ? `+${children} child accounts` : a.region,
    };
  });

  return (
    <ReportShell
      title="New product purchases"
      subtitle="Products an account bought in the selected period that it had not bought in the lookback window before it."
      asOf={ranAt ?? false}
    >
      <FilterBar onSubmit={generate}>
        <fieldset className="rf-field sm:col-span-2 flex flex-col gap-1.5 min-w-0">
          <legend className="text-sm font-medium text-foreground mb-1.5">
            Purchase period
            <span className="text-destructive ml-0.5" aria-hidden>
              *
            </span>
          </legend>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
            <input
              type="date"
              required
              aria-label="Purchase period from"
              value={draft.from}
              max={draft.to || undefined}
              onChange={(e) => set("from", e.target.value)}
              aria-invalid={touched && !!fromError}
              aria-describedby={touched && fromError ? "np-from-err" : undefined}
              className={inputCls}
            />
            <span
              className="text-sm text-muted-foreground h-10 grid place-items-center"
              aria-hidden
            >
              to
            </span>
            <input
              type="date"
              required
              aria-label="Purchase period to"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => set("to", e.target.value)}
              aria-invalid={touched && !!toError}
              aria-describedby={touched && toError ? "np-to-err" : undefined}
              className={inputCls}
            />
          </div>
          {touched && fromError && (
            <p id="np-from-err" className="text-xs text-destructive">
              {fromError}
            </p>
          )}
          {touched && toError && (
            <p id="np-to-err" className="text-xs text-destructive">
              {toError}
            </p>
          )}
        </fieldset>
        <Field
          label="Lookback window"
          required
          hint={
            draft.from
              ? `Not bought since ${fmtDate(minusMonths(draft.from, draft.lookback))}`
              : undefined
          }
        >
          <select
            value={draft.lookback}
            onChange={(e) => set("lookback", Number(e.target.value))}
            className={inputCls}
          >
            {LOOKBACKS.map((n) => (
              <option key={n} value={n}>
                {n} months
              </option>
            ))}
          </select>
        </Field>
        <Field label="Department">
          <MultiSelect
            noun="departments"
            selected={draft.departments}
            onChange={(v) => set("departments", v)}
            options={DEPARTMENTS.map((d) => ({ value: d, label: d }))}
          />
        </Field>
        <Field label="Channel">
          <MultiSelect
            noun="channels"
            selected={draft.channels}
            onChange={(v) => set("channels", v)}
            options={CHANNELS.map((d) => ({ value: d, label: d }))}
          />
        </Field>
        <Field label="Region">
          <MultiSelect
            noun="regions"
            selected={draft.regions}
            onChange={(v) => set("regions", v)}
            options={REGIONS.map((d) => ({ value: d, label: d }))}
          />
        </Field>
        <Field label="Account" hint="Includes child accounts">
          <MultiSelect
            noun="accounts"
            selected={draft.accounts}
            onChange={(v) => set("accounts", v)}
            options={accountOptions}
          />
        </Field>
        <Field label="Product category">
          <MultiSelect
            noun="categories"
            selected={draft.categories}
            onChange={(v) => set("categories", v)}
            options={CATEGORIES.map((d) => ({ value: d, label: d }))}
          />
        </Field>
        <Field label="Rebate program">
          <MultiSelect
            noun="programs"
            selected={draft.programs}
            onChange={(v) => set("programs", v)}
            options={PROGRAMS.map((p) => ({ value: p.id, label: p.name, meta: p.id }))}
          />
        </Field>

        {/* Actions take the last column of the final fields row (rf-field keeps them a grid cell). */}
        <div className="rf-field self-end flex flex-wrap items-center justify-end gap-3 col-span-full sm:[grid-column:-3/-1]">
          {!isDefault && (
            <Btn variant="ghost" icon={RotateCcw} onClick={reset}>
              Reset
            </Btn>
          )}
          <Btn type="submit" icon={Play} loading={running}>
            {running ? "Generating…" : "Generate report"}
          </Btn>
        </div>
        {dirty && !running && (
          <p role="status" className="text-sm text-warning-foreground">
            Criteria changed. Generate again to update the results.
          </p>
        )}
      </FilterBar>

      {running ? (
        <section aria-busy className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <p role="status" className="text-sm text-muted-foreground mb-4">
            Checking purchases against the lookback window…
          </p>
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </section>
      ) : applied ? (
        <section aria-labelledby="np-results">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div className="min-w-0">
              <h2
                id="np-results"
                ref={resultsRef}
                tabIndex={-1}
                className="text-xl lg:text-2xl leading-[1.2] font-bold focus:outline-none"
              >
                Results
              </h2>
              <p role="status" className="text-sm text-muted-foreground mt-1 tabular-nums">
                {rows.length === 0
                  ? "No new product purchases for these criteria."
                  : `${ql ? `Showing ${searched.length.toLocaleString("en-GB")} of ${lineWord(rows.length)}` : lineWord(rows.length)} · ${firstCount.toLocaleString("en-GB")} first-time · ${money2(total)}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={q}
                onChange={setQ}
                placeholder="Search account, product or invoice"
                label="Search results"
                className="w-full sm:w-72"
              />
              <Btn
                variant="outline"
                icon={FileDown}
                onClick={exportCsv}
                disabled={sorted.length === 0}
              >
                Export CSV
              </Btn>
              <Btn
                variant="subtle"
                icon={FileDown}
                onClick={exportPdf}
                disabled={sorted.length === 0}
              >
                Export PDF
              </Btn>
            </div>
          </div>

          {searched.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-2 mb-6 [&>*]:min-w-0">
              <BarCard title="Top accounts by new purchase value" items={byAccount.slice(0, 5)} />
              <BarCard title="New purchase value by category" items={byCategory} />
            </div>
          )}

          <DataTable
            caption="New product purchases"
            columns={sortableHeaders(columns, sort, setSort)}
            rows={sorted}
            rowKey={(r) => r.key}
            numbered={false}
            pageSize={10}
            empty={
              <EmptyState
                icon={SearchX}
                title={ql ? `No purchases match "${q.trim()}"` : "No new product purchases"}
                action={
                  ql ? (
                    <Btn variant="subtle" icon={X} onClick={() => setQ("")}>
                      Clear search
                    </Btn>
                  ) : undefined
                }
              >
                {ql
                  ? "Try another account, product or invoice number."
                  : "Every product bought in this period was also bought in the lookback window. Try a shorter lookback or a different period."}
              </EmptyState>
            }
            footer={
              sorted.length > 0 ? (
                <tr>
                  <FootLabel colSpan={columns.length - 1}>
                    Total ({lineWord(sorted.length)})
                  </FootLabel>
                  <FootCell>{money2(total)}</FootCell>
                </tr>
              ) : undefined
            }
          />
        </section>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card">
          <EmptyState icon={Sparkles} title="No results yet">
            Choose a purchase period and lookback window above, then select <b>Generate report</b>.
          </EmptyState>
        </div>
      )}
    </ReportShell>
  );
}

function BarCard({ title, items }: { title: string; items: [string, number][] }) {
  const max = Math.max(...items.map(([, v]) => v), 1);
  return (
    <Card title={title}>
      <ul className="flex flex-col gap-4">
        {items.map(([name, v]) => (
          <li key={name}>
            <div className="flex justify-between gap-3 text-sm mb-1.5">
              <span className="min-w-0 truncate" title={name}>
                {name}
              </span>
              <span className="tabular-nums font-semibold whitespace-nowrap">{money2(v)}</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
              <div
                className="h-full bg-brand rounded-full"
                style={{ width: `${(v / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
