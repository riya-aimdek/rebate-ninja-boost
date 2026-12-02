import { useState, type ReactNode } from "react";
import { DetailGrid, Drawer, StatusPill } from "@/components/pricing/kit";
import { fmtDate } from "@/components/ReportShell";
import { programById, fmtDateTime, gbp } from "@/lib/reports/data";
import { useRenewalDrafts } from "@/lib/reports/session";

/** Program ID / name link used in every report: opens the program's quick view in a drawer. */
export function ProgramLink({
  id,
  children,
  footer,
}: {
  id: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Renewal drafts created in this session are not in the seed data; look them up too.
  const drafts = useRenewalDrafts();
  const d = programById(id) ?? drafts.find((p) => p.id === id);
  if (!d) return <span className="font-mono text-sm">{children ?? id}</span>;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`hit text-brand-strong font-semibold hover:underline text-left ${children ? "" : "font-mono whitespace-nowrap"}`}
        aria-label={`Open program ${d.id}, ${d.name}`}
      >
        {children ?? d.id}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={d.name}
        subtitle={<span className="font-mono">{d.id}</span>}
        size="md"
        footer={footer}
      >
        <div className="flex flex-wrap gap-2 mb-4">
          <StatusPill status={d.status} />
          <StatusPill status={d.approval} label={`Approval: ${d.approval}`} />
        </div>
        <DetailGrid
          columns={2}
          items={[
            { label: "Program type", value: d.type },
            { label: "Counterparty", value: `${d.counterparty} (${d.direction.toLowerCase()})` },
            { label: "Buyer entity", value: d.buyer },
            { label: "Seller entity", value: d.seller },
            { label: "Effective start", value: fmtDate(d.start) },
            { label: "Expiry", value: fmtDate(d.expiry) },
            { label: "Measurement period", value: d.period },
            { label: "Auto-renewal", value: d.autoRenew ? "Yes" : "No" },
            { label: "Members", value: d.members.toLocaleString("en-GB") },
            {
              label: "Total revenue",
              value: <span className="tabular-nums">{gbp(d.revenue)}</span>,
            },
            {
              label: "Total accrued",
              value: <span className="tabular-nums">{gbp(d.accrued)}</span>,
            },
            { label: "Claimed", value: <span className="tabular-nums">{gbp(d.claimed)}</span> },
            { label: "Paid", value: <span className="tabular-nums">{gbp(d.paid)}</span> },
            {
              label: "Outstanding",
              value: <span className="tabular-nums">{gbp(d.claimed - d.paid)}</span>,
            },
            { label: "Currency", value: d.currency },
            { label: "Program owner", value: d.owner },
            { label: "Last modified", value: fmtDateTime(d.modified) },
          ]}
        />
      </Drawer>
    </>
  );
}
