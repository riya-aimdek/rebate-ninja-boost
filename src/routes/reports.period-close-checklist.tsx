import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  CircleDashed,
  ListFilter,
  Lock,
  LockOpen,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterPills,
  LinkBtn,
  StatusPill,
  TableSection,
  inputCls,
  notifySuccess,
  notifyUndo,
  type Tone,
} from "@/components/pricing/kit";
import {
  sortRows,
  sortableHeaders,
  type SortSpec,
  type SortableColumn,
} from "@/components/reports/sortable";
import { ReportShell } from "@/components/ReportShell";
import { TODAY, downloadCsv } from "@/lib/pricing/csv";
import { ME, fmtDateTime } from "@/lib/reports/data";

export const Route = createFileRoute("/reports/period-close-checklist")({
  head: () => ({
    meta: [
      { title: "Period-end close checklist · Rebate Ninja" },
      {
        name: "description",
        content: "Tasks Finance must complete before a financial period can be locked.",
      },
    ],
  }),
  component: PeriodCloseChecklistPage,
});

type ItemStatus = "Complete" | "In progress" | "Not started";
const ITEM_TONE: Record<ItemStatus, Tone> = {
  Complete: "success",
  "In progress": "warning",
  "Not started": "neutral",
};

type Task = {
  key: string;
  name: string;
  rule: string;
  manual: boolean;
  status: ItemStatus;
  by: string | null;
  at: string | null;
  link?: { to: string; label: string };
};
type Period = {
  key: string;
  label: string;
  tasks: Task[];
  lockedBy: string | null;
  lockedAt: string | null;
};

const RULES: Array<Pick<Task, "key" | "name" | "rule" | "manual" | "link">> = [
  {
    key: "accrual",
    name: "Accrual run complete",
    rule: "Ticked by the system when the period's accrual run finishes",
    manual: false,
  },
  {
    key: "exceptions",
    name: "Exceptions resolved",
    rule: "Ticked when open accrual exceptions reach 0",
    manual: false,
    link: { to: "/reports/accrual-exceptions", label: "Review exceptions" },
  },
  {
    key: "journals",
    name: "Journal entries posted to GL",
    rule: "Ticked when pending journals reach 0",
    manual: false,
    link: { to: "/reports/gl-journal-posting", label: "Review journals" },
  },
  {
    key: "variance",
    name: "Variance review sign-off",
    rule: "Ticked by the Finance Manager after reviewing variances",
    manual: true,
  },
];

const done = (by: string, at: string) => ({ status: "Complete" as const, by, at });
const closed = (key: string, label: string, d: string, signer: string): Period => ({
  key,
  label,
  tasks: RULES.map((r, i) => ({
    ...r,
    ...(r.manual ? done(signer, `${d}T16:30`) : done("System", `${d}T0${2 + i}:14`)),
  })),
  lockedBy: signer,
  lockedAt: `${d}T17:05`,
});

const SEED: Period[] = [
  {
    key: "2026-11",
    label: "Nov 2026",
    tasks: RULES.map((r) => ({ ...r, status: "Not started", by: null, at: null })),
    lockedBy: null,
    lockedAt: null,
  },
  {
    key: "2026-10",
    label: "Oct 2026",
    tasks: [
      { ...RULES[0], ...done("System", "2026-10-26T02:14") },
      { ...RULES[1], status: "In progress", by: null, at: null },
      { ...RULES[2], status: "In progress", by: null, at: null },
      { ...RULES[3], status: "Not started", by: null, at: null },
    ],
    lockedBy: null,
    lockedAt: null,
  },
  {
    key: "2026-09",
    label: "Sep 2026",
    tasks: [
      { ...RULES[0], ...done("System", "2026-10-02T02:14") },
      { ...RULES[1], ...done("System", "2026-10-03T11:20") },
      { ...RULES[2], ...done("System", "2026-10-03T14:05") },
      { ...RULES[3], status: "Not started", by: null, at: null },
    ],
    lockedBy: null,
    lockedAt: null,
  },
  closed("2026-08", "Aug 2026", "2026-09-04", "James Smith"),
  closed("2026-07", "Jul 2026", "2026-08-05", "James Smith"),
  closed("2026-06", "Jun 2026", "2026-07-06", "James Smith"),
];

const completeCount = (p: Period) => p.tasks.filter((t) => t.status === "Complete").length;
const overall = (p: Period) => {
  const n = completeCount(p);
  if (p.lockedAt) return "Locked";
  if (n === 0 && p.tasks.every((t) => t.status === "Not started")) return "Not started";
  return n === RULES.length ? "Ready to lock" : `In progress (${n} of ${RULES.length} complete)`;
};
const now = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;

type HistoryRow = { period: Period; task: Task };

function PeriodCloseChecklistPage() {
  const [periods, setPeriods] = useState<Period[]>(SEED);
  // Earliest period that is still open is the one Finance is closing.
  const [selected, setSelected] = useState(() => [...SEED].reverse().find((p) => !p.lockedAt)!.key);
  const [confirmLock, setConfirmLock] = useState(false);
  const [statusF, setStatusF] = useState<ItemStatus[]>([]);
  const [periodF, setPeriodF] = useState("all");
  const [sort, setSort] = useState<SortSpec | null>({ key: "period", dir: "desc" });

  const period = periods.find((p) => p.key === selected)!;
  const n = completeCount(period);
  const ready = n === RULES.length && !period.lockedAt;
  const signOff = period.tasks.find((t) => t.manual)!;
  // A period can only close once every earlier period is locked.
  const earlierOpen = periods.some((p) => p.key < period.key && !p.lockedAt);

  const update = (key: string, fn: (p: Period) => Period) =>
    setPeriods((cur) => cur.map((p) => (p.key === key ? fn(p) : p)));
  const setSignOff = (on: boolean) =>
    update(period.key, (p) => ({
      ...p,
      tasks: p.tasks.map((t) =>
        t.manual
          ? {
              ...t,
              ...(on ? done(ME, now()) : { status: "Not started" as const, by: null, at: null }),
            }
          : t,
      ),
    }));

  const signOffBlocked = period.tasks.some((t) => !t.manual && t.status !== "Complete");
  const toggleSignOff = () => {
    if (signOff.status === "Complete") {
      setSignOff(false);
      notifyUndo(`Sign-off removed for ${period.label}`, () => setSignOff(true));
    } else {
      setSignOff(true);
      notifyUndo(`Variance review signed off for ${period.label}`, () => setSignOff(false));
    }
  };

  const lock = () => {
    update(period.key, (p) => ({ ...p, lockedBy: ME, lockedAt: now() }));
    setConfirmLock(false);
    notifySuccess(`${period.label} locked`, "No more entries can be posted to this period.");
  };

  const lockReason = period.lockedAt
    ? null
    : earlierOpen
      ? "Lock earlier periods first"
      : n < RULES.length
        ? `Complete all ${RULES.length} tasks to lock (${RULES.length - n} remaining)`
        : null;

  const allHistory: HistoryRow[] = periods.flatMap((p) =>
    p.tasks.map((task) => ({ period: p, task })),
  );
  const filteredHistory = allHistory.filter(
    (r) =>
      (statusF.length === 0 || statusF.includes(r.task.status)) &&
      (periodF === "all" || r.period.key === periodF),
  );
  const filtering = statusF.length > 0 || periodF !== "all";
  const clearHistoryFilters = () => {
    setStatusF([]);
    setPeriodF("all");
  };

  const exportCsv = () => {
    if (history.length === 0) {
      toast.error("Nothing to export", {
        description: "No checklist items match the current filter.",
      });
      return;
    }
    downloadCsv(
      `period-close-checklist-${TODAY}.csv`,
      history.map(({ period: p, task: t }) => ({
        "Financial period": p.label,
        "Checklist item": t.name,
        "Item status": t.status,
        "Completed by": t.by ?? "",
        "Completed at": t.at ?? "",
        "Overall status": overall(p),
        "Period locked by": p.lockedBy ?? "",
        "Period locked at": p.lockedAt ?? "",
      })),
    );
    notifySuccess("CSV exported", `${history.length} checklist items downloaded`);
  };

  const columns: SortableColumn<HistoryRow>[] = [
    // Chronological, then task order within the period.
    {
      key: "period",
      label: "Financial period",
      header: "Financial period",
      className: "font-medium whitespace-nowrap",
      sort: (r) => `${r.period.key}-${RULES.findIndex((x) => x.key === r.task.key)}`,
      cell: (r) => r.period.label,
    },
    {
      key: "item",
      label: "Checklist item",
      header: "Checklist item",
      sort: (r) => RULES.findIndex((x) => x.key === r.task.key),
      cell: (r) => r.task.name,
    },
    {
      key: "status",
      label: "Item status",
      header: "Item status",
      sort: (r) => r.task.status,
      cell: (r) => (
        <StatusPill status={r.task.status} label={r.task.status} tone={ITEM_TONE[r.task.status]} />
      ),
    },
    {
      key: "by",
      label: "Completed by",
      header: "Completed by",
      sort: (r) => r.task.by ?? "",
      cell: (r) => r.task.by ?? <span className="text-muted-foreground">Not done</span>,
    },
    {
      key: "at",
      label: "Completed at",
      header: "Completed at",
      className: "whitespace-nowrap",
      sort: (r) => r.task.at ?? "",
      cell: (r) => (r.task.at ? fmtDateTime(r.task.at) : null),
    },
    {
      key: "overall",
      label: "Overall status",
      header: "Overall status",
      className: "whitespace-nowrap",
      sort: (r) => String(overall(r.period)),
      cell: (r) => overall(r.period),
    },
    {
      key: "lockedBy",
      label: "Period locked by",
      header: "Period locked by",
      sort: (r) => r.period.lockedBy ?? "",
      cell: (r) => r.period.lockedBy ?? <span className="text-muted-foreground">Not locked</span>,
    },
    {
      key: "lockedAt",
      label: "Period locked at",
      header: "Period locked at",
      className: "whitespace-nowrap",
      sort: (r) => r.period.lockedAt ?? "",
      cell: (r) => (r.period.lockedAt ? fmtDateTime(r.period.lockedAt) : null),
    },
  ];
  const history = sortRows(filteredHistory, columns, sort);

  const openPeriods = periods.filter((p) => !p.lockedAt);
  const lastLocked = periods
    .filter((p) => p.lockedAt)
    .sort((a, b) => b.key.localeCompare(a.key))[0];

  return (
    <ReportShell
      title="Period-end close checklist"
      subtitle="Every task Finance must tick off before a period's books are locked."
      onExport={exportCsv}
      exportCount={history.length}
      kpis={[
        {
          label: "Selected period",
          value: period.label,
          hint: overall(period),
          tone: period.lockedAt ? "success" : "navy",
        },
        {
          label: "Tasks complete",
          value: `${n} of ${RULES.length}`,
          tone: n === RULES.length ? "success" : "warning",
        },
        { label: "Open periods", value: `${openPeriods.length}`, tone: "warning" },
        {
          label: "Last locked",
          value: lastLocked?.label ?? "None",
          hint: lastLocked ? `by ${lastLocked.lockedBy}` : undefined,
          tone: "success",
        },
      ]}
    >
      <Card
        className="mb-6"
        title={`${period.label} checklist`}
        subtitle={
          period.lockedAt
            ? `Locked by ${period.lockedBy}, ${fmtDateTime(period.lockedAt)}`
            : overall(period)
        }
        actions={
          <>
            <label htmlFor="close-period" className="sr-only">
              Financial period
            </label>
            <select
              id="close-period"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className={`${inputCls} w-40`}
            >
              {periods.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </>
        }
      >
        <ol className="divide-y divide-border" aria-label={`${period.label} close tasks`}>
          {period.tasks.map((t, i) => {
            const Icon =
              t.status === "Complete"
                ? CheckCircle2
                : t.status === "In progress"
                  ? CircleDashed
                  : Circle;
            return (
              <li
                key={t.key}
                className="flex flex-wrap items-start gap-4 py-4 first:pt-0 last:pb-0"
              >
                <Icon
                  className={`size-6 shrink-0 mt-0.5 ${t.status === "Complete" ? "text-success" : t.status === "In progress" ? "text-warning-foreground" : "text-muted-foreground"}`}
                  aria-hidden
                />
                {/* The task text keeps a readable width; on narrow screens the status and actions
                    drop below it, lined up with the text. */}
                <div className="min-w-0 flex-[1_1_14rem]">
                  <p className="font-semibold">
                    {i + 1}. {t.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t.status === "Complete"
                      ? `Completed by ${t.by}, ${fmtDateTime(t.at)}`
                      : t.rule}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 max-sm:pl-10">
                  {t.link && t.status !== "Complete" && !period.lockedAt && (
                    <LinkBtn to={t.link.to} variant="ghost" size="sm" icon={ArrowRight}>
                      {t.link.label}
                    </LinkBtn>
                  )}
                  <StatusPill status={t.status} label={t.status} tone={ITEM_TONE[t.status]} />
                  {t.manual && !period.lockedAt && (
                    <Btn
                      size="sm"
                      variant={t.status === "Complete" ? "subtle" : "outline"}
                      icon={t.status === "Complete" ? undefined : CheckCircle2}
                      onClick={toggleSignOff}
                      disabled={t.status !== "Complete" && signOffBlocked}
                      title={
                        t.status !== "Complete" && signOffBlocked
                          ? "Tasks 1 to 3 must be complete before sign-off"
                          : undefined
                      }
                    >
                      {t.status === "Complete" ? "Remove sign-off" : "Sign off"}
                    </Btn>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
          {period.lockedAt ? (
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-success">
              <Lock className="size-4" aria-hidden />
              Period locked
            </span>
          ) : (
            <>
              {lockReason && (
                <span id="lock-reason" className="text-sm text-muted-foreground">
                  {lockReason}
                </span>
              )}
              <Btn
                icon={LockOpen}
                onClick={() => setConfirmLock(true)}
                disabled={!ready || earlierOpen}
                aria-describedby={lockReason ? "lock-reason" : undefined}
              >
                Lock period
              </Btn>
            </>
          )}
        </div>
      </Card>

      <TableSection
        title="Checklist history"
        actions={
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Financial period
              <select
                value={periodF}
                onChange={(e) => setPeriodF(e.target.value)}
                className={`${inputCls} w-44`}
              >
                <option value="all">All periods</option>
                {periods.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <FilterPills<ItemStatus>
              label="Item status"
              className=""
              selected={statusF}
              onChange={setStatusF}
              options={(["Complete", "In progress", "Not started"] as ItemStatus[]).map((s) => ({
                key: s,
                label: s,
                count: allHistory.filter(
                  (r) => r.task.status === s && (periodF === "all" || r.period.key === periodF),
                ).length,
              }))}
            />
          </div>
        }
      >
        <DataTable
          caption="Checklist history by period"
          columns={sortableHeaders(columns, sort, setSort)}
          rows={history}
          rowKey={(r) => `${r.period.key}-${r.task.key}`}
          numbered={false}
          pageSize={10}
          empty={
            <EmptyState
              icon={ListFilter}
              title="No checklist items match these filters"
              action={
                filtering ? (
                  <Btn variant="subtle" icon={X} onClick={clearHistoryFilters}>
                    Clear filters
                  </Btn>
                ) : undefined
              }
            >
              Try another period or item status.
            </EmptyState>
          }
        />
      </TableSection>

      <ConfirmDialog
        open={confirmLock}
        title={`Lock ${period.label}?`}
        description={`No more entries can be made in ${period.label} once it is locked. Corrections will have to go into a later period.`}
        confirmLabel={`Lock ${period.label}`}
        onConfirm={lock}
        onCancel={() => setConfirmLock(false)}
      />
    </ReportShell>
  );
}
