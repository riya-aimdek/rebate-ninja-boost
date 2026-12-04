import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Table as TableIcon,
  Clock,
  Play,
  Trash2,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ReportShell, fmtDate } from "@/components/ReportShell";
import {
  Btn,
  EmptyState,
  FilterPills,
  LinkBtn,
  Tag,
  inputCls,
  notifyUndo,
} from "@/components/pricing/kit";

export const Route = createFileRoute("/reports/saved-views")({
  head: () => ({
    meta: [
      { title: "Saved views · Rebate Ninja" },
      {
        name: "description",
        content: "Re-open custom reports you or your team have previously configured and saved.",
      },
    ],
  }),
  component: SavedViewsPage,
});

type View = {
  id: string;
  name: string;
  base: string;
  baseTo: string;
  owner: string;
  updated: string;
  shared: boolean;
  filters: string[];
  /** URL search params that re-apply the filters when the view opens. */
  search?: Record<string, string>;
};

const VIEWS: View[] = [
  {
    id: "sv-1",
    name: "Q2 customer accruals",
    base: "Accrual summary by period",
    baseTo: "/reports/accrual-summary",
    owner: "Priya S.",
    updated: "2026-07-21",
    shared: true,
    filters: ["Period type: Quarterly", "Period: Q2 2026", "Program type: Fixed"],
    search: { periodType: "Quarterly", period: "Q2 2026", type: "Fixed" },
  },
  {
    id: "sv-2",
    name: "Low-margin electronics SKUs",
    base: "Product performance",
    baseTo: "/reports/product-performance",
    owner: "Marcus L.",
    updated: "2026-07-19",
    shared: true,
    filters: ["Category: Electronics", "Gross margin: 0% to 15%"],
    search: { category: "Electronics", gmMax: "15" },
  },
  {
    id: "sv-3",
    name: "Oldest customer liabilities first",
    base: "Customer rebate liability ageing",
    baseTo: "/reports/customer-liability-ageing",
    owner: "Priya S.",
    updated: "2026-07-18",
    shared: false,
    filters: ["Sort: Oldest settlement first", "All customers"],
    search: { sort: "oldest" },
  },
  {
    id: "sv-4",
    name: "West region growth accounts",
    base: "Account activity",
    baseTo: "/reports/account-activity",
    owner: "Jenna K.",
    updated: "2026-07-15",
    shared: true,
    filters: ["Region: West", "Trend: Growing"],
    search: { region: "West", trend: "Growing" },
  },
  {
    id: "sv-5",
    name: "Within 10% of next tier",
    base: "Tier performance analysis",
    baseTo: "/reports/tier-performance",
    owner: "Marcus L.",
    updated: "2026-07-12",
    shared: true,
    filters: ["Gap to next tier: 0% to 10%"],
    search: { gapMax: "10" },
  },
  {
    id: "sv-6",
    name: "New product launches, H1",
    base: "New product purchases",
    baseTo: "/reports/new-product-purchase",
    owner: "Jenna K.",
    updated: "2026-07-08",
    shared: true,
    filters: ["From: 1 Jan 2026", "To: 30 Jun 2026"],
    search: { from: "2026-01-01", to: "2026-06-30" },
  },
];

const ME = "Priya S.";
type ViewTab = "all" | "shared" | "mine";
type ListTab = Exclude<ViewTab, "all">;
type SortKey = "updated" | "name";

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("");

function SavedViewsPage() {
  const [views, setViews] = useState<View[]>(VIEWS);
  const [q, setQ] = useState("");
  const [tabs, setTabs] = useState<ListTab[]>([]);
  const [sort, setSort] = useState<SortKey>("updated");

  const matchesTab = (v: View, t: ViewTab) =>
    t === "all" || (t === "shared" && v.shared) || (t === "mine" && v.owner === ME);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const shown = views.filter((v) => {
      if (tabs.length > 0 && !tabs.some((t) => matchesTab(v, t))) return false;
      // Search covers everything printed on the card: name, base report, owner and filters.
      const haystack = [v.name, v.base, v.owner, ...v.filters].join(" ").toLowerCase();
      return !ql || haystack.includes(ql);
    });
    return shown.sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : b.updated.localeCompare(a.updated),
    );
  }, [views, q, tabs, sort]);

  const hasFilters = q.trim() !== "" || tabs.length > 0;
  const clearFilters = () => {
    setQ("");
    setTabs([]);
  };

  const deleteView = (v: View) => {
    const index = views.findIndex((x) => x.id === v.id);
    setViews((cur) => cur.filter((x) => x.id !== v.id));
    notifyUndo(`“${v.name}” deleted`, () =>
      setViews((cur) => {
        if (cur.some((x) => x.id === v.id)) return cur;
        const next = [...cur];
        next.splice(Math.min(index, next.length), 0, v);
        return next;
      }),
    );
  };

  const tabCount = (t: ViewTab) => views.filter((v) => matchesTab(v, t)).length;

  return (
    <ReportShell
      title="Saved views"
      subtitle="Re-open reports that you or your team saved with their filters."
      search={q}
      onSearch={setQ}
      asOf={false}
      actions={
        <LinkBtn to="/reports/custom" variant="outline" icon={SlidersHorizontal}>
          Create custom report
        </LinkBtn>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
        <FilterPills<ListTab>
          label="Show"
          className=""
          selected={tabs}
          onChange={setTabs}
          options={[
            { key: "shared", label: "Shared", count: tabCount("shared") },
            { key: "mine", label: "My views", count: tabCount("mine") },
          ]}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="text-sm text-muted-foreground tabular-nums">
            {filtered.length === views.length
              ? `${views.length} views`
              : `Showing ${filtered.length} of ${views.length} views`}
          </p>
          {views.length > 1 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Sort by
              <select
                className={`${inputCls} w-48 text-foreground`}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="updated">Recently updated</option>
                <option value="name">Name, A to Z</option>
              </select>
            </label>
          )}
        </div>
      </div>

      {views.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card">
          <EmptyState
            icon={TableIcon}
            title="No saved views yet"
            action={
              <LinkBtn to="/reports/custom" icon={SlidersHorizontal}>
                Create custom report
              </LinkBtn>
            }
          >
            Saved views let you re-open a report with the same filters in one click.
          </EmptyState>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card">
          <EmptyState
            icon={SearchX}
            title={q.trim() ? `No saved views match “${q.trim()}”` : "No saved views in this list"}
            action={
              <Btn variant="subtle" icon={X} onClick={clearFilters}>
                Clear filters
              </Btn>
            }
          >
            Try a different search term or show all views.
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((v) => (
            <li key={v.id}>
              <article className="h-full flex flex-col bg-card border border-border rounded-xl p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h2
                      className="text-xl lg:text-2xl leading-[1.2] font-semibold line-clamp-2 break-words"
                      title={v.name}
                    >
                      {v.name}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Based on <span className="font-medium text-foreground">{v.base}</span>
                    </p>
                  </div>
                  {v.shared && (
                    <div className="shrink-0">
                      <Tag tone="info">Shared</Tag>
                    </div>
                  )}
                </div>

                <ul aria-label="Filters in this view" className="flex flex-wrap gap-2 mb-4">
                  {v.filters.map((f) => (
                    <li key={f}>
                      <Tag>{f}</Tag>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex items-center justify-between gap-2 text-sm text-muted-foreground border-t border-border pt-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="size-6 rounded-full bg-brand/10 text-brand-strong grid place-items-center text-xs font-bold"
                      aria-hidden
                    >
                      {initials(v.owner)}
                    </div>
                    <span>
                      <span className="sr-only">Owner: </span>
                      {v.owner === ME ? "You" : v.owner}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="size-3" aria-hidden />
                    <span className="sr-only">Updated </span>
                    <time dateTime={v.updated}>{fmtDate(v.updated)}</time>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  {/* Every card shows Delete in the same place; only the owner can use it. Colleagues'
                      views keep it greyed out with the reason (aria-disabled keeps the tooltip and focus). */}
                  {v.owner === ME ? (
                    <Btn
                      variant="subtle"
                      icon={Trash2}
                      onClick={() => deleteView(v)}
                      className="w-10 px-0! shrink-0 text-muted-foreground hover:text-destructive hover:border-destructive/40"
                      aria-label={`Delete view ${v.name}`}
                      title="Delete view"
                    />
                  ) : (
                    <Btn
                      variant="subtle"
                      icon={Trash2}
                      aria-disabled="true"
                      onClick={() =>
                        toast.info(`Only ${v.owner} can delete this view`, {
                          description: "You can still open it and use its filters.",
                        })
                      }
                      className="w-10 px-0! shrink-0 opacity-50 cursor-not-allowed"
                      aria-label={`Delete view ${v.name}: only ${v.owner} can delete it`}
                      title={`Only ${v.owner} can delete this view`}
                    />
                  )}
                  <LinkBtn
                    to={v.baseTo}
                    search={v.search}
                    variant="outline"
                    icon={Play}
                    className="flex-1"
                  >
                    Open view
                  </LinkBtn>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </ReportShell>
  );
}
