import { toast } from "sonner";
import { notifySuccess } from "@/components/pricing/kit";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

export type PrintColumn = { label: string; right?: boolean };

/**
 * "Export PDF": opens a print-ready, landscape view of the table and starts the browser's print dialog,
 * where people choose Save as PDF. Cells are plain, already formatted strings.
 */
export function printReport({
  title,
  subtitle,
  fileName,
  columns,
  rows,
  foot,
}: {
  title: string;
  subtitle: string;
  /** Suggested file name (the print view's document title). */
  fileName: string;
  columns: PrintColumn[];
  rows: string[][];
  /** Optional total row; first cell spans `foot.span` columns. */
  foot?: { label: string; span: number; cells: string[] };
}) {
  const win = window.open("", "_blank");
  if (!win) {
    toast.error("Couldn't open the PDF view", {
      description: "Allow pop-ups for this site, then try again.",
    });
    return;
  }
  const cls = (i: number) => (columns[i]?.right ? ' class="r"' : "");
  const head = columns.map((c, i) => `<th${cls(i)}>${esc(c.label)}</th>`).join("");
  const body = rows
    .map((r) => `<tr>${r.map((v, i) => `<td${cls(i)}>${esc(v)}</td>`).join("")}</tr>`)
    .join("");
  const footHtml = foot
    ? `<tfoot><tr><th colspan="${foot.span}">${esc(foot.label)}</th>${foot.cells.map((v, i) => `<td${cls(foot.span + i)}>${esc(v)}</td>`).join("")}</tr></tfoot>`
    : "";
  win.document
    .write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(fileName)}</title><style>
    body{font:12px/1.4 system-ui,sans-serif;color:#111;margin:24px}.t{font-size:18px;font-weight:700;margin:0 0 4px}p{margin:0 0 16px;color:#555}
    table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
    thead th{background:#111827;color:#fff}tfoot th,tfoot td{font-weight:700;border-top:2px solid #111}.r{text-align:right}
    @page{size:landscape;margin:12mm}</style></head><body>
    <div class="t">${esc(title)}</div><p>${esc(subtitle)}</p>
    <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${footHtml}</table></body></html>`);
  win.document.close();
  win.focus();
  win.print();
  notifySuccess("PDF ready", "Choose Save as PDF in the print dialog");
}
