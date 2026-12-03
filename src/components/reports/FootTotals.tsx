import type { ReactNode } from "react";
import { FootCell, FootLabel } from "@/components/reports/SpecReport";

export type FootTotal = {
  /** Column key the total belongs to. */
  key: string;
  value: ReactNode;
};

/**
 * Totals row: the label spans the columns before the first total, each total sits under its own
 * column, and empty cells fill the gaps through to the last column (e.g. the action column).
 */
export function FootTotals({
  label,
  totals,
  span,
}: {
  label: ReactNode;
  /** Totals in column order. */
  totals: FootTotal[];
  /** The `span` helper SpecReport passes to `footer`. */
  span: (key: string) => number;
}) {
  const count = span("\u0000"); // unknown key = number of columns
  const cells = new Map<number, ReactNode>();
  for (const t of totals) {
    const pos = span(t.key);
    if (pos < count) cells.set(pos, t.value);
  }
  const first = Math.min(...cells.keys(), count);
  const out: ReactNode[] = [];
  let gap = 0;
  for (let pos = first; pos < count; pos++) {
    if (!cells.has(pos)) {
      gap++;
      continue;
    }
    if (gap) out.push(<FootCell key={`gap-${pos}`} colSpan={gap} />);
    gap = 0;
    out.push(<FootCell key={pos}>{cells.get(pos)}</FootCell>);
  }
  if (gap) out.push(<FootCell key="gap-end" colSpan={gap} />);
  return (
    <tr>
      {first > 0 && <FootLabel colSpan={first}>{label}</FootLabel>}
      {out}
    </tr>
  );
}
