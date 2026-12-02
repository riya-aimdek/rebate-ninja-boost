import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  CalendarX2,
  ClipboardList,
  FileBarChart,
  FileCheck2,
  GitCompareArrows,
  Handshake,
  History,
  Hourglass,
  Layers,
  LineChart,
  ListChecks,
  Megaphone,
  Package,
  PieChart,
  Receipt,
  RefreshCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Table as TableIcon,
  Tag as TagIcon,
  Target,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { ArrowRight, SearchX, X, type LucideIcon } from "lucide-react";
import { AppLayout } from "@/components/AppShell";
import { Btn, EmptyState, FilterPills, ListHeader, Tag } from "@/components/pricing/kit";

export const Route = createFileRoute("/reports/")({
  head: () => ({
    meta: [
      { title: "Reports · Rebate Ninja" },
      {
        name: "description",
        content:
          "Browse rebate reports by category: programs, accruals and period close, customer liabilities, supplier claims, and performance.",
      },
      { property: "og:title", content: "Reports · Rebate Ninja" },
      {
        property: "og:description",
        content:
          "Categorised rebate reports: program register, accruals, settlements, supplier claims, forecasts and ROI.",
      },
    ],
  }),
  component: ReportsPage,
});

const ROLES = ["Rebate manager", "Finance", "Commercial", "Product", "Executive"] as const;
type Role = (typeof ROLES)[number];

type Report = {
  key: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  to: string;
  /** Who the report is written for (Report Specifications, "Purpose"). Empty = everyone. */
  for: Role[];
};

type Category = {
  key: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Icon chip colours; one distinct pair per category. */
  accent: string;
  reports: Report[];
};

const CATEGORIES: Category[] = [
  {
    key: "programs",
    title: "Programs and lifecycle",
    description: "Govern the program portfolio from approval to renewal.",
    icon: Handshake,
    accent: "bg-brand-soft text-brand-strong",
    reports: [
      {
        key: "program-register",
        title: "Program register",
        desc: "Every program (active, draft and expired) with members, revenue and rebate from accrued to paid.",
        icon: ClipboardList,
        to: "/reports/program-register",
        for: ["Rebate manager", "Finance"],
      },
      {
        key: "approval-pipeline",
        title: "Program approval pipeline",
        desc: "Which programs sit at which approval step, for how long, and why any were rejected.",
        icon: ListChecks,
        to: "/reports/approval-pipeline",
        for: ["Rebate manager"],
      },
      {
        key: "program-version-history",
        title: "Program version history",
        desc: "Full change history of each program (who changed what, when and why) for audits and disputes.",
        icon: History,
        to: "/reports/program-version-history",
        for: ["Rebate manager", "Finance"],
      },
      {
        key: "expired-programs",
        title: "Expired programs",
        desc: "Programs past expiry: renewed, closed, or still awaiting a renewal or close action.",
        icon: CalendarX2,
        to: "/reports/expired-programs",
        for: ["Rebate manager"],
      },
      {
        key: "renewal-pipeline",
        title: "Program renewal pipeline",
        desc: "Renewals in progress, their status and lapse risk, so stuck programs get attention first.",
        icon: RefreshCcw,
        to: "/reports/renewal-pipeline",
        for: ["Rebate manager"],
      },
    ],
  },
  {
    key: "accruals",
    title: "Accruals and period close",
    description: "Check accruals, clear exceptions, post journals and lock the books.",
    icon: Wallet,
    accent: "bg-success-soft text-success",
    reports: [
      {
        key: "accrual-summary",
        title: "Accrual summary by period",
        desc: "Customer liability and supplier receivable accrued per period, with runs, exceptions and GL status.",
        icon: PieChart,
        to: "/reports/accrual-summary",
        for: ["Finance", "Executive"],
      },
      {
        key: "accrual-exceptions",
        title: "Accrual exceptions",
        desc: "Anomalies flagged by accrual runs that must be investigated before GL posting.",
        icon: AlertTriangle,
        to: "/reports/accrual-exceptions",
        for: ["Finance"],
      },
      {
        key: "gl-journal-posting",
        title: "GL journal entry posting",
        desc: "Accrual journals pending, posted or failed in the ERP. Retry failures and approve pending entries.",
        icon: BookOpenCheck,
        to: "/reports/gl-journal-posting",
        for: ["Finance"],
      },
      {
        key: "period-close-checklist",
        title: "Period-end close checklist",
        desc: "Close tasks for each period and whether it can be locked.",
        icon: FileCheck2,
        to: "/reports/period-close-checklist",
        for: ["Finance"],
      },
    ],
  },
  {
    key: "customers",
    title: "Customer liabilities and settlements",
    description: "What we owe customers, how long we have owed it, and what has been paid.",
    icon: Users,
    accent: "bg-info-soft text-info",
    reports: [
      {
        key: "customer-liability-ageing",
        title: "Customer rebate liability ageing",
        desc: "Rebate owed to each customer, grouped by settlement maturity.",
        icon: Hourglass,
        to: "/reports/customer-liability-ageing",
        for: ["Finance", "Rebate manager"],
      },
      {
        key: "settlement-history",
        title: "Settlement history",
        desc: "Audit trail of every settlement: amounts, payment, approval and GL reference.",
        icon: Receipt,
        to: "/reports/settlement-history",
        for: ["Finance", "Rebate manager"],
      },
      {
        key: "mdf-utilization",
        title: "MDF utilisation",
        desc: "Market development fund balances per customer: accrued, approved, pending and remaining.",
        icon: Megaphone,
        to: "/reports/mdf-utilization",
        for: ["Rebate manager"],
      },
    ],
  },
  {
    key: "suppliers",
    title: "Supplier claims and receivables",
    description: "Track what suppliers owe us, from claim to cash.",
    icon: Truck,
    accent: "bg-warning-soft text-warning-foreground",
    reports: [
      {
        key: "supplier-earned-vs-received",
        title: "Supplier rebate earned vs received",
        desc: "Earned, claimed and received per supplier program, with variance flags and disputes.",
        icon: Scale,
        to: "/reports/supplier-earned-vs-received",
        for: ["Rebate manager", "Finance"],
      },
      {
        key: "claim-status",
        title: "Claim status",
        desc: "Where each supplier claim sits: submitted, acknowledged, approved, paid or reconciled.",
        icon: CalendarClock,
        to: "/reports/claim-status",
        for: ["Finance"],
      },
      {
        key: "variance-analysis",
        title: "Variance analysis",
        desc: "Line-by-line breakdown of claimed vs received differences and their root cause.",
        icon: GitCompareArrows,
        to: "/reports/variance-analysis",
        for: ["Finance"],
      },
      {
        key: "supplier-payment-ageing",
        title: "Supplier payment ageing",
        desc: "How much suppliers owe us and how long they have owed it.",
        icon: FileBarChart,
        to: "/reports/supplier-payment-ageing",
        for: ["Rebate manager", "Finance"],
      },
    ],
  },
  {
    key: "performance",
    title: "Performance and forecasting",
    description: "See which accounts, products and programmes drive rebate value.",
    icon: TrendingUp,
    accent: "bg-violet-soft text-violet",
    reports: [
      {
        key: "tier-performance",
        title: "Tier performance analysis",
        desc: "How close each tiered program is to its next rebate threshold.",
        icon: Target,
        to: "/reports/tier-performance",
        for: ["Commercial"],
      },
      {
        key: "rebate-forecast",
        title: "Rebate forecast by period",
        desc: "Projected year-end spend, tier and rebate from the current run-rate.",
        icon: LineChart,
        to: "/reports/rebate-forecast",
        for: ["Commercial", "Rebate manager"],
      },
      {
        key: "rebate-roi",
        title: "Rebate ROI and financial impact",
        desc: "Executive summary: revenue generated per pound of rebate, margins and year-on-year change.",
        icon: BarChart3,
        to: "/reports/rebate-roi",
        for: ["Executive"],
      },
      {
        key: "product-category-analysis",
        title: "Product category rebate analysis",
        desc: "Revenue, rebate and margin after rebate by product category.",
        icon: Layers,
        to: "/reports/product-category-analysis",
        for: ["Commercial", "Product"],
      },
      {
        key: "product-performance",
        title: "Product performance",
        desc: "Revenue, COGS, rebate and margin after rebate for each product SKU.",
        icon: Package,
        to: "/reports/product-performance",
        for: ["Product"],
      },
      {
        key: "account-activity",
        title: "Account activity",
        desc: "Rebate earnings, claims and programme participation summarised per customer account.",
        icon: Users,
        to: "/reports/account-activity",
        for: ["Rebate manager"],
      },
      {
        key: "new-product-purchase",
        title: "New product purchases",
        desc: "Products purchased for the first time in a period, for new-product incentive tracking.",
        icon: TagIcon,
        to: "/reports/new-product-purchase",
        for: ["Commercial"],
      },
    ],
  },
  {
    key: "custom",
    title: "Custom and ad hoc",
    description: "Build your own view when the standard reports aren't enough.",
    icon: Sparkles,
    accent: "bg-muted text-foreground",
    reports: [
      {
        key: "custom",
        title: "Custom report",
        desc: "Build your own report with flexible date ranges, account filters, and rebate program criteria.",
        icon: SlidersHorizontal,
        to: "/reports/custom",
        for: [],
      },
      {
        key: "saved-views",
        title: "Saved views",
        desc: "Re-open custom reports you or your team have previously configured and saved.",
        icon: TableIcon,
        to: "/reports/saved-views",
        for: [],
      },
    ],
  },
];

const ALL_REPORTS = CATEGORIES.flatMap((c) => c.reports.map((r) => ({ report: r, category: c })));
function ReportsPage() {
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const q = search.trim().toLowerCase();
  const sections = useMemo(() => {
    const matches = (r: Report, c: Category) =>
      (categories.length === 0 || categories.includes(c.key)) &&
      (roles.length === 0 || r.for.length === 0 || r.for.some((x) => roles.includes(x))) &&
      (!q || [r.title, r.desc, c.title, ...r.for].some((t) => t.toLowerCase().includes(q)));
    return CATEGORIES.map((c) => ({
      ...c,
      reports: c.reports.filter((r) => matches(r, c)),
    })).filter((c) => c.reports.length > 0);
  }, [q, categories, roles]);
  const shown = sections.reduce((n, c) => n + c.reports.length, 0);

  const clearFilters = () => {
    setSearch("");
    setCategories([]);
    setRoles([]);
  };

  return (
    <AppLayout>
      <ListHeader
        title="Reports"
        noun="report"
        count={shown}
        subtitle="Choose a report to view, filter and export rebate data."
        search={search}
        onSearch={setSearch}
      />

      <div className="flex flex-col gap-3 mb-8">
        <FilterPills
          label="Category"
          className=""
          selected={categories}
          onChange={setCategories}
          options={CATEGORIES.map((c) => ({ key: c.key, label: c.title, count: c.reports.length }))}
        />
        <FilterPills<Role>
          label="Used by"
          className=""
          selected={roles}
          onChange={setRoles}
          options={ROLES.map((r) => ({
            key: r,
            label: r,
            count: ALL_REPORTS.filter((x) => x.report.for.includes(r)).length,
          }))}
        />
      </div>

      {sections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card">
          <EmptyState
            icon={SearchX}
            title={q ? `No reports match “${search.trim()}”` : "No reports match these filters"}
            action={
              <Btn variant="subtle" icon={X} onClick={clearFilters}>
                Clear filters
              </Btn>
            }
          >
            Try a different search term, category or role.
          </EmptyState>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {sections.map((c) => (
            <ReportSection
              key={c.key}
              id={c.key}
              title={c.title}
              description={c.description}
              icon={c.icon}
              accent={c.accent}
              count={c.reports.length}
            >
              {c.reports.map((r) => (
                <ReportTile key={r.key} report={r} accent={c.accent} />
              ))}
            </ReportSection>
          ))}
        </div>
      )}
    </AppLayout>
  );
}

function ReportSection({
  id,
  title,
  description,
  icon: Icon,
  accent,
  count,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  icon: LucideIcon;
  accent: string;
  count: number;
  children: ReactNode;
}) {
  const headingId = `reports-${id}`;
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-start gap-3 mb-4">
        <span
          className={`size-10 shrink-0 rounded-lg grid place-items-center ${accent}`}
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id={headingId} className="text-xl lg:text-2xl leading-[1.2] font-bold">
            {title}{" "}
            <span className="text-muted-foreground font-semibold tabular-nums">({count})</span>
          </h2>
          {description && <p className="text-base text-muted-foreground mt-1">{description}</p>}
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{children}</ul>
    </section>
  );
}

/** One report: the whole tile is the link (stretched from the title), with "View report" as its visible cue. */
function ReportTile({ report: r, accent }: { report: Report; accent: string }) {
  const Icon = r.icon;
  const descId = `report-desc-${r.key}`;
  return (
    <li className="group relative flex flex-col gap-3 h-full bg-card border border-border rounded-xl shadow-sm p-4 transition hover:border-brand/40 hover:shadow-md focus-within:ring-2 focus-within:ring-brand/40">
      <div className="flex items-start gap-3">
        <span
          className={`size-10 shrink-0 rounded-lg grid place-items-center ${accent}`}
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        <Link
          to={r.to}
          aria-describedby={descId}
          className="min-w-0 self-center font-semibold text-base text-foreground focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {r.title}
        </Link>
      </div>
      <p id={descId} className="text-sm text-muted-foreground flex-1">
        {r.desc}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center gap-1.5">
          {r.for.length > 0 && <span className="sr-only">Used by</span>}
          {r.for.map((x) => (
            <Tag key={x}>{x}</Tag>
          ))}
        </div>
        {/* Visual cue only: the tile's link (the title) already gives screen readers the report name. */}
        <span
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-strong group-hover:underline"
          aria-hidden
        >
          View report
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </div>
    </li>
  );
}
