import type { ReactNode } from "react";
import { FootCell, FootLabel } from "@/components/reports/SpecReport";

export type FootTotal = {
  /** Column key the total belongs to. */
  key: string;
  value: ReactNode;
  /** Prefix shown when this column is stacked under its parent (e.g. "Pending"). */
  stackLabel?: string;
};

/**
 * Totals row that follows SpecReport's adaptive stacking: a total sits under its own column when
 * that column is shown, or as a small line under its parent's total when the column is stacked.
 */
export function FootTotals({
  label,
  totals,
  span,
  stack = {},
}: {
  label: ReactNode;
  /** Totals in column order. */
  totals: FootTotal[];
  /** The `span` helper SpecReport passes to `footer`. */
  span: (key: string) => number;
  /** The same stack map given to SpecReport. */
  stack?: Record<string, string[]>;
}) {
  const count = span("\u0000"); // unknown key = number of visible columns
  const parentOf = (key: string) => Object.keys(stack).find((p) => stack[p].includes(key));
  const cells = new Map<number, { main?: ReactNode; subs: ReactNode[] }>();
  const at = (pos: number) => {
    if (!cells.has(pos)) cells.set(pos, { subs: [] });
    return cells.get(pos)!;
  };
  for (const t of totals) {
    const pos = span(t.key);
    if (pos < count) {
      at(pos).main = t.value;
      continue;
    }
    const parent = parentOf(t.key);
    const ppos = parent ? span(parent) : count;
    if (ppos >= count) continue;
    at(ppos).subs.push(
      <div key={t.key} className="text-xs font-normal mt-1 whitespace-nowrap">
        {t.stackLabel && <>{t.stackLabel} </>}
        {t.value}
      </div>,
    );
  }
  const first = Math.min(...cells.keys(), count);
  const out: ReactNode[] = [];
  let gap = 0;
  for (let pos = first; pos < count; pos++) {
    const c = cells.get(pos);
    if (!c) {
      gap++;
      continue;
    }
    if (gap) out.push(<FootCell key={`gap-${pos}`} colSpan={gap} />);
    gap = 0;
    out.push(
      <FootCell key={pos}>
        {c.main}
        {c.subs}
      </FootCell>,
    );
  }
  if (gap) out.push(<FootCell key="gap-end" colSpan={gap} />);
  return (
    <tr>
      {first > 0 && <FootLabel colSpan={first}>{label}</FootLabel>}
      {out}
    </tr>
  );
}
