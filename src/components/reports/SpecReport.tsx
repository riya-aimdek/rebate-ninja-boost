import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronUp,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useState, type ReactNode, type Ref } from "react";
import { toast } from "sonner";
import {
  FilterBar,
  Field,
  ReportShell,
  fmtDate,
  inputCls,
  type ReportKpi,
} from "@/components/ReportShell";
import { Btn, DataTable, EmptyState, notifySuccess, type Column } from "@/components/pricing/kit";
import { TODAY, downloadCsv } from "@/lib/pricing/csv";

/* ------------------------------------------------------------------ */
/* Config-driven report page: filters, sortable columns, CSV export    */
/* ------------------------------------------------------------------ */

export type SortDir = "asc" | "desc";

export type ReportColumn<T> = Column<T> & {
  /** Plain-text header for CSV and sort labels (defaults to `header` when it is a string). */
  label?: string;
  /** Value used to sort; omit for a non-sortable column. */
  sort?: (r: T) => string | number | null;
  /** Value written to CSV; omit to leave the column out of the export (e.g. action buttons). */
  csv?: (r: T) => string | number | null;
};

export type ReportFilter<T> =
  | {
      kind: "select";
      key: string;
      label: string;
      get: (r: T) => string;
      options?: string[];
      all?: string;
    }
  | { kind: "text"; key: string; label: string; get: (r: T) => string; placeholder?: string }
  | {
      kind: "range";
      key: string;
      label: string;
      get: (r: T) => number | null;
      unit?: "£" | "%" | "days";
    }
  | {
      kind: "dateRange";
      key: string;
      label: string;
      get: (r: T) => string | null;
      /** Match rows whose own [start, end] period overlaps the chosen range (instead of testing `get`). */
      span?: (r: T) => [string, string];
    };

type FilterValue = string | [string, string];
export type FilterState = Record<string, FilterValue>;

const isActive = (v: FilterValue | undefined) =>
  Array.isArray(v) ? v[0] !== "" || v[1] !== "" : !!v && v !== "all";

/** Short, readable value for an applied-filter chip. */
function describe<T>(f: ReportFilter<T>, v: FilterValue): string {
  if (!Array.isArray(v)) return f.kind === "text" ? `"${v.trim()}"` : v;
  const fmt =
    f.kind === "dateRange"
      ? fmtDate
      : (n: string) =>
          f.kind === "range" && f.unit === "£"
            ? `£${Number(n).toLocaleString("en-GB")}`
            : f.kind === "range" && f.unit
              ? `${n}${f.unit === "%" ? "%" : ` ${f.unit}`}`
              : n;
  const [lo, hi] = v;
  if (lo && hi) return `${fmt(lo)} to ${fmt(hi)}`;
  return lo ? `from ${fmt(lo)}` : `up to ${fmt(hi)}`;
}

function matches<T>(f: ReportFilter<T>, v: FilterValue | undefined, r: T) {
  if (!isActive(v)) return true;
  switch (f.kind) {
    case "select":
      return f.get(r) === v;
    case "text":
      return f
        .get(r)
        .toLowerCase()
        .includes((v as string).trim().toLowerCase());
    case "range": {
      const [lo, hi] = v as [string, string];
      const n = f.get(r);
      if (n === null) return false;
      if (lo !== "" && n < Number(lo)) return false;
      if (hi !== "" && n > Number(hi)) return false;
      return true;
    }
    case "dateRange": {
      const [from, to] = v as [string, string];
      if (f.span) {
        const [s, e] = f.span(r);
        return (!from || e.slice(0, 10) >= from) && (!to || s.slice(0, 10) <= to);
      }
      const d = f.get(r);
      if (!d) return false;
      const day = d.slice(0, 10);
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    }
  }
}

/**
 * Filter slots shown before "More filters" (progressive disclosure). A date range takes two
 * slots, so the visible filters plus the "More filters" toggle always fit on one row.
 */
const VISIBLE_SLOTS = 4;
const slotsOf = (f: { kind: string }) => (f.kind === "dateRange" ? 2 : 1);
function visibleCount(filters: { kind: string }[]) {
  let used = 0;
  let n = 0;
  for (const f of filters) {
    if (used + slotsOf(f) > VISIBLE_SLOTS) break;
    used += slotsOf(f);
    n++;
  }
  // When everything fits, no "More filters" toggle is needed, so one more slot is free.
  return n === filters.length - 1 && used + slotsOf(filters[n]) <= VISIBLE_SLOTS + 1 ? n + 1 : n;
}

export function SpecReport<T>({
  title,
  subtitle,
  rows,
  rowKey,
  noun,
  columns,
  csvColumns,
  filters = [],
  initialFilters,
  defaultSort,
  kpis,
  csvName,
  actions,
  rowClassName,
  above,
  below,
  footer,
  onRowClick,
  selectedKey,
  filterState,
  onFilterState,
  pageSize = 10,
  criteria,
  idle,
  asOf,
  resultsRef,
}: {
  title: string;
  subtitle: ReactNode;
  rows: T[];
  rowKey: (r: T) => string;
  /** Plural noun for counts, e.g. "programs". */
  noun: string;
  columns: ReportColumn<T>[];
  /** CSV export columns, when they should differ from the table columns. */
  csvColumns?: { label: string; value: (r: T) => string | number | null }[];
  filters?: ReportFilter<T>[];
  initialFilters?: FilterState;
  defaultSort?: { key: string; dir: SortDir };
  /** KPI tiles computed from the filtered rows. */
  kpis?: (shown: T[]) => ReportKpi[];
  /** File name stem for CSV export, e.g. "program-register". */
  csvName: string;
  /** Header actions; pass a function to act on the rows currently shown (e.g. Export PDF). */
  actions?: ReactNode | ((shown: T[]) => ReactNode);
  rowClassName?: (r: T) => string;
  /** Content between the filters and the table (e.g. a checklist or banner). */
  above?: (shown: T[]) => ReactNode;
  /** Content after the table (e.g. drawers, dialogs). */
  below?: ReactNode;
  /** Totals row; `span(key)` is the number of visible columns before that column. */
  footer?: (shown: T[], span: (key: string) => number) => ReactNode;
  onRowClick?: (r: T) => void;
  selectedKey?: string | null;
  /** Controlled filters, so cells can filter the report (e.g. click a counterparty). */
  filterState?: FilterState;
  onFilterState?: (next: FilterState) => void;
  pageSize?: number;
  /** Run-style reports: the criteria form, shown above the result filters and kept visible after running. */
  criteria?: ReactNode;
  /** Shown instead of KPIs, filters and table while there are no results yet (not run, or running). */
  idle?: ReactNode;
  /** Data freshness in the header (see ReportShell). */
  asOf?: Date | false;
  /** Lets the page move focus to the results after running. */
  resultsRef?: Ref<HTMLDivElement>;
}) {
  const [innerState, setInnerState] = useState<FilterState>(initialFilters ?? {});
  // A new link to the same report (e.g. another saved view) brings new starting filters: apply them.
  const initialKey = JSON.stringify(initialFilters ?? {});
  const [appliedKey, setAppliedKey] = useState(initialKey);
  if (appliedKey !== initialKey) {
    setAppliedKey(initialKey);
    setInnerState(initialFilters ?? {});
  }
  const state = filterState ?? innerState;
  const setState = onFilterState ?? setInnerState;
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(defaultSort ?? null);
  const [showMore, setShowMore] = useState(false);

  const set = (key: string, v: FilterValue) => setState({ ...state, [key]: v });

  const filtered = useMemo(
    () => rows.filter((r) => filters.every((f) => matches(f, state[f.key], r))),
    [rows, filters, state],
  );

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!col?.sort) return filtered;
    const get = col.sort;
    return [...filtered].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      // Blanks always sort last.
      if (x === null || x === "") return 1;
      if (y === null || y === "") return -1;
      const c =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "en-GB", { numeric: true });
      return sort!.dir === "asc" ? c : -c;
    });
  }, [filtered, sort, columns]);

  const activeCount = filters.filter((f) => isActive(state[f.key])).length;
  const visible = visibleCount(filters);
  const hidden = filters.slice(visible);
  const hiddenActive = hidden.filter((f) => isActive(state[f.key])).length;
  const shownFilters = showMore || hiddenActive > 0 ? filters : filters.slice(0, visible);
  const clearFilters = () => setState({});

  const labelOf = (c: ReportColumn<T>) =>
    c.label ?? (typeof c.header === "string" ? c.header : c.key);

  const exportCsv = () => {
    if (sorted.length === 0) {
      toast.error("Nothing to export", {
        description: `No ${noun} match the current filters. Clear filters and try again.`,
      });
      return;
    }
    const cols =
      csvColumns ?? columns.filter((c) => c.csv).map((c) => ({ label: labelOf(c), value: c.csv! }));
    downloadCsv(
      `${csvName}-${TODAY}.csv`,
      sorted.map((r) => Object.fromEntries(cols.map((c) => [c.label, c.value(r)]))),
    );
    notifySuccess("CSV exported", `${sorted.length} ${noun} downloaded`);
  };

  const sortButton = (c: ReportColumn<T>) => {
    const on = sort?.key === c.key ? sort.dir : null;
    const Icon = on === "asc" ? ArrowUp : on === "desc" ? ArrowDown : ArrowUpDown;
    if (!c.sort) return c.header;
    const text = typeof c.header === "string" ? c.header : null;
    const cut = text ? text.lastIndexOf(" ") + 1 : 0;
    const head = text ? text.slice(0, cut) : c.header;
    const last = text ? text.slice(cut) : null;
    return (
      <button
        type="button"
        onClick={() => setSort({ key: c.key, dir: on === "asc" ? "desc" : "asc" })}
        className={`font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded ${c.align === "right" ? "text-right" : "text-left"}`}
        title={`Sort by ${labelOf(c)}`}
      >
        {/* Long headers wrap between words; the icon stays glued to the last word. */}
        {head}
        <span className="whitespace-nowrap">
          {last}
          <Icon
            className={`inline-block size-3.5 ml-1 -mt-0.5 align-middle ${on ? "" : "opacity-60"}`}
            aria-hidden
          />
        </span>
      </button>
    );
  };
  // Every field keeps its own column; a table wider than its card scrolls sideways inside it
  // (DataTable adds the edge fade, the scroll hint and the pinned action column).
  const span = (key: string) => {
    const i = columns.findIndex((c) => c.key === key);
    return i < 0 ? columns.length : i;
  };

  const tableColumns: Column<T>[] = columns.map((c) => {
    const on = sort?.key === c.key ? sort.dir : null;
    const ariaSort = !c.sort
      ? undefined
      : on === "asc"
        ? "ascending"
        : on === "desc"
          ? "descending"
          : "none";
    return { ...c, ariaSort, header: sortButton(c) };
  });

  return (
    <ReportShell
      title={title}
      subtitle={subtitle}
      kpis={idle ? undefined : kpis?.(sorted)}
      onExport={idle ? undefined : exportCsv}
      exportCount={sorted.length}
      actions={idle ? undefined : typeof actions === "function" ? actions(sorted) : actions}
      asOf={asOf}
    >
      {criteria}
      {idle ? (
        <>
          {idle}
          {below}
        </>
      ) : (
        <div ref={resultsRef} tabIndex={-1} className="focus:outline-none">
          {filters.length > 0 && (
            <FilterBar>
              {/* Filters and the "More filters" toggle share one row; the toggle sits after the last field.
                  On phones the fields take the full width and the toggle drops below them. */}
              <div className="flex flex-wrap items-end gap-4">
                <div className="grid grow basis-full sm:basis-0 min-w-0 gap-4 items-start grid-flow-row-dense grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
                  {shownFilters.map((f) => (
                    <FilterControl
                      key={f.key}
                      filter={f}
                      rows={rows}
                      value={state[f.key]}
                      onChange={(v) => set(f.key, v)}
                    />
                  ))}
                </div>
                {hidden.length > 0 && hiddenActive === 0 && (
                  <Btn
                    variant="ghost"
                    icon={showMore ? ChevronUp : SlidersHorizontal}
                    onClick={() => setShowMore(!showMore)}
                    aria-expanded={showMore}
                    className="shrink-0"
                  >
                    {showMore ? "Fewer filters" : `More filters (${hidden.length})`}
                  </Btn>
                )}
              </div>
              {activeCount > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-4 border-t border-border">
                  {activeCount > 0 && (
                    <ul className="flex flex-wrap items-center gap-2" aria-label="Applied filters">
                      {filters
                        .filter((f) => isActive(state[f.key]))
                        .map((f) => {
                          const text = `${f.label}: ${describe(f, state[f.key]!)}`;
                          return (
                            <li key={f.key}>
                              <button
                                type="button"
                                onClick={() =>
                                  set(
                                    f.key,
                                    f.kind === "range" || f.kind === "dateRange"
                                      ? ["", ""]
                                      : f.kind === "select"
                                        ? "all"
                                        : "",
                                  )
                                }
                                aria-label={`Remove filter ${text}`}
                                className="inline-flex items-center gap-1.5 h-8 pl-3 pr-2 rounded-full border border-brand/30 bg-brand-soft text-sm text-brand-strong hover:bg-brand/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                              >
                                {text}
                                <X className="size-3.5" aria-hidden />
                              </button>
                            </li>
                          );
                        })}
                    </ul>
                  )}
                  <div className="flex items-center gap-3 ml-auto">
                    <span role="status" className="text-sm text-muted-foreground tabular-nums">
                      {sorted.length === rows.length
                        ? `${rows.length.toLocaleString("en-GB")} ${noun}`
                        : `Showing ${sorted.length.toLocaleString("en-GB")} of ${rows.length.toLocaleString("en-GB")} ${noun}`}
                    </span>
                    <Btn variant="subtle" icon={X} onClick={clearFilters}>
                      Clear all
                    </Btn>
                  </div>
                </div>
              )}
            </FilterBar>
          )}

          {above?.(sorted)}

          <div>
            <DataTable
              caption={title}
              columns={tableColumns}
              rows={sorted}
              rowKey={rowKey}
              numbered={false}
              pageSize={pageSize}
              rowClassName={rowClassName}
              onRowClick={onRowClick}
              selectedKey={selectedKey}
              empty={
                <EmptyState
                  icon={SearchX}
                  title={`No ${noun} match these filters`}
                  action={
                    activeCount > 0 ? (
                      <Btn variant="subtle" icon={X} onClick={clearFilters}>
                        Clear filters
                      </Btn>
                    ) : undefined
                  }
                >
                  {activeCount > 0
                    ? "Try widening or clearing the filters."
                    : `There are no ${noun} to show yet.`}
                </EmptyState>
              }
              footer={sorted.length > 0 ? footer?.(sorted, span) : undefined}
            />
          </div>
          {below}
        </div>
      )}
    </ReportShell>
  );
}

function FilterControl<T>({
  filter: f,
  rows,
  value,
  onChange,
}: {
  filter: ReportFilter<T>;
  rows: T[];
  value: FilterValue | undefined;
  onChange: (v: FilterValue) => void;
}) {
  if (f.kind === "select") {
    const options =
      f.options ??
      Array.from(new Set(rows.map(f.get)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "en-GB", { numeric: true }));
    return (
      <Field label={f.label}>
        <select
          value={(value as string) ?? "all"}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        >
          <option value="all">{f.all ?? "All"}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  if (f.kind === "text") {
    return (
      <Field label={f.label}>
        <input
          type="search"
          value={(value as string) ?? ""}
          placeholder={f.placeholder ?? "Type to search"}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      </Field>
    );
  }
  const [lo, hi] = (value as [string, string] | undefined) ?? ["", ""];
  if (f.kind === "range")
    return <RangeField label={f.label} unit={f.unit} lo={lo} hi={hi} onChange={onChange} />;
  return <DateRangeField label={f.label} from={lo} to={hi} onChange={onChange} />;
}

/** Two-input min/max filter, grouped under one label. */
function RangeField({
  label,
  unit,
  lo,
  hi,
  onChange,
}: {
  label: string;
  unit?: string;
  lo: string;
  hi: string;
  onChange: (v: [string, string]) => void;
}) {
  const id = useId();
  const error =
    lo !== "" && hi !== "" && Number(lo) > Number(hi)
      ? "Minimum must not be more than maximum"
      : undefined;
  // Skip the unit when the label already says it ("Days open", not "Days open (days)").
  const suffix = unit && !label.toLowerCase().includes(unit.toLowerCase()) ? ` (${unit})` : "";
  return (
    <fieldset
      className="rf-field flex flex-col gap-1.5 min-w-0"
      aria-describedby={error ? `${id}-err` : undefined}
    >
      <legend className="text-sm font-medium text-foreground mb-1.5">
        {label}
        {suffix}
      </legend>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          placeholder="Min"
          aria-label={`${label} minimum`}
          value={lo}
          onChange={(e) => onChange([e.target.value, hi])}
          aria-invalid={!!error}
          className={inputCls}
        />
        <span className="text-sm text-muted-foreground" aria-hidden>
          to
        </span>
        <input
          type="number"
          inputMode="decimal"
          placeholder="Max"
          aria-label={`${label} maximum`}
          value={hi}
          onChange={(e) => onChange([lo, e.target.value])}
          aria-invalid={!!error}
          className={inputCls}
        />
      </div>
      {error && (
        <p id={`${id}-err`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** From/to date filter, grouped under one label; spans two filter columns so both dates fit. */
function DateRangeField({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from: string;
  to: string;
  onChange: (v: [string, string]) => void;
}) {
  const id = useId();
  const error = from && to && from > to ? "End date must be on or after the start date" : undefined;
  return (
    <fieldset
      className="rf-field sm:col-span-2 flex flex-col gap-1.5 min-w-0"
      aria-describedby={error ? `${id}-err` : undefined}
    >
      <legend className="text-sm font-medium text-foreground mb-1.5">{label}</legend>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <input
          type="date"
          aria-label={`${label} from`}
          value={from}
          max={to || undefined}
          onChange={(e) => onChange([e.target.value, to])}
          aria-invalid={!!error}
          className={inputCls}
        />
        <span className="text-sm text-muted-foreground" aria-hidden>
          to
        </span>
        <input
          type="date"
          aria-label={`${label} to`}
          value={to}
          min={from || undefined}
          onChange={(e) => onChange([from, e.target.value])}
          aria-invalid={!!error}
          className={inputCls}
        />
      </div>
      {error && (
        <p id={`${id}-err`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Totals row cell helpers for report footers. */
export function FootLabel({
  colSpan,
  children = "Total",
}: {
  colSpan: number;
  children?: ReactNode;
}) {
  return (
    <th scope="row" colSpan={colSpan} className="px-2 first:pl-4 py-3.5 text-left">
      {children}
    </th>
  );
}
export function FootCell({
  children,
  colSpan,
  align = "right",
}: {
  children?: ReactNode;
  colSpan?: number;
  align?: "left" | "right";
}) {
  return (
    <td
      colSpan={colSpan}
      className={`px-2 last:pr-4 py-3.5 tabular-nums ${align === "right" ? "text-right" : "text-left"}`}
    >
      {children}
    </td>
  );
}
