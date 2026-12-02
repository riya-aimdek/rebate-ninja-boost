import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { Column } from "@/components/pricing/kit";

export type SortSpec = { key: string; dir: "asc" | "desc" };
export type SortableColumn<T> = Column<T> & { label: string; sort?: (r: T) => string | number };

/** Sorts a copy of `rows` by the column named in `sort`; blanks go last. */
export function sortRows<T>(rows: T[], columns: SortableColumn<T>[], sort: SortSpec | null): T[] {
  if (!sort) return rows;
  const col = columns.find((c) => c.key === sort.key);
  if (!col?.sort) return rows;
  const get = col.sort;
  const dir = sort.dir;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (x === "") return 1;
    if (y === "") return -1;
    const c =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), "en-GB", { numeric: true });
    return dir === "asc" ? c : -c;
  });
}

/** Turns column headers into sort buttons with aria-sort, matching the other report tables. */
export function sortableHeaders<T>(
  columns: SortableColumn<T>[],
  sort: SortSpec | null,
  setSort: (s: SortSpec) => void,
): Column<T>[] {
  return columns.map((c) => {
    if (!c.sort) return c;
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
}
