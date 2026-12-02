/**
 * Shared demo data for the rebate reports (Report Specifications for Rebate Ninja, 27 Jul 2026).
 * Every report reads programs and counterparties from here so the same Program ID means the same program everywhere.
 * Figures are in GBP. Dates are ISO strings; "today" is `TODAY` from csv.ts.
 */
import { money } from "@/components/pricing/kit";
import { TODAY, daysBetween } from "@/lib/pricing/csv";

export { TODAY };

/** Report money: GBP, whole pounds unless `digits` is given. */
export const gbp = (n: number | null | undefined, digits = 0) => money(n, "GBP", digits);

/** Days from `iso` to today (positive = in the past). */
export const daysSince = (iso: string) => daysBetween(iso, TODAY);
/** Days from today to `iso` (negative = already passed). */
export const daysUntil = (iso: string) => daysBetween(TODAY, iso);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-06-05T14:22" → "5 Jun 2026, 14:22" (string-based so server and client match). */
export function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "Not set";
  const [d, t] = iso.split("T");
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return iso;
  return `${day} ${MONTHS[m - 1]} ${y}${t ? `, ${t.slice(0, 5)}` : ""}`;
}

export const OUR_COMPANY = "Our Company Ltd";

export type Direction = "Customer" | "Supplier";
export type ProgramType = "Fixed" | "Growth" | "Tiered" | "Targeted" | "MDF";
export type ProgramStatus =
  | "Active"
  | "Scheduled"
  | "Draft"
  | "Pending approval"
  | "Expired"
  | "Closed";
export type ApprovalStatus = "Approved" | "Pending" | "Rejected";

export type Program = {
  id: string;
  name: string;
  type: ProgramType;
  /** Customer program = we owe the rebate (liability); supplier program = they owe us (receivable). */
  direction: Direction;
  counterparty: string;
  buyer: string;
  seller: string;
  status: ProgramStatus;
  start: string;
  expiry: string;
  autoRenew: boolean;
  period: "Monthly" | "Quarterly" | "Annual";
  currency: "GBP";
  accrued: number;
  owner: string;
  approval: ApprovalStatus;
  created: string;
  modified: string;
  /** Accounts enrolled in the program. */
  members: number;
  /** Qualifying revenue to date. */
  revenue: number;
  /** Rebate claimed (customer programs: claimed by the customer; supplier programs: claimed from the supplier). */
  claimed: number;
  /** Rebate settled to date. */
  paid: number;
};

type Seed = Omit<
  Program,
  "buyer" | "seller" | "currency" | "members" | "revenue" | "claimed" | "paid"
>;

/** Typical rebate rate by type, used to derive qualifying revenue from the accrual. */
const RATE: Record<ProgramType, number> = {
  Fixed: 0.03,
  Growth: 0.02,
  Tiered: 0.035,
  Targeted: 0.025,
  MDF: 0.05,
};
/** Share of the accrual claimed and paid so far, by status. */
const SETTLED: Record<ProgramStatus, [claimed: number, paid: number]> = {
  Active: [0.6, 0.35],
  Expired: [1, 0.8],
  Closed: [1, 1],
  Scheduled: [0, 0],
  Draft: [0, 0],
  "Pending approval": [0, 0],
};
const round2 = (n: number) => Math.round(n * 100) / 100;

const SEEDS: Seed[] = [
  {
    id: "PRG-2026-00412",
    name: "ANU Fixed Programme 2026",
    type: "Fixed",
    direction: "Customer",
    counterparty: "ANU",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: true,
    period: "Annual",
    accrued: 125000,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2026-01-01T10:00",
    modified: "2026-06-05T11:30",
  },
  {
    id: "PRG-2026-00418",
    name: "ANU Growth Programme 2026",
    type: "Growth",
    direction: "Customer",
    counterparty: "ANU",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 2790,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2026-01-04T09:15",
    modified: "2026-06-05T14:22",
  },
  {
    id: "PRG-2026-00215",
    name: "Supplier ABC Rebate 2026",
    type: "Tiered",
    direction: "Supplier",
    counterparty: "ABC Supplies",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: true,
    period: "Quarterly",
    accrued: 85000,
    owner: "James Smith",
    approval: "Approved",
    created: "2025-12-12T16:40",
    modified: "2026-07-10T09:05",
  },
  {
    id: "PRG-2026-00330",
    name: "CEF Marketing Fund 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "CEF",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 50000,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2025-12-20T11:00",
    modified: "2026-06-15T10:10",
  },
  {
    id: "PRG-2025-00991",
    name: "AWEB Growth Programme 2025",
    type: "Growth",
    direction: "Customer",
    counterparty: "AWEB",
    status: "Expired",
    start: "2025-06-16",
    expiry: "2026-09-18",
    autoRenew: false,
    period: "Annual",
    accrued: 28500,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2025-06-02T13:30",
    modified: "2026-09-01T08:45",
  },
  {
    id: "PRG-2026-01402",
    name: "AWEB Growth Programme 2026",
    type: "Growth",
    direction: "Customer",
    counterparty: "AWEB",
    status: "Draft",
    start: "2026-09-19",
    expiry: "2027-09-18",
    autoRenew: false,
    period: "Annual",
    accrued: 0,
    owner: "Sarah Jones",
    approval: "Pending",
    created: "2026-10-12T15:20",
    modified: "2026-10-12T15:20",
  },
  {
    id: "PRG-2026-00507",
    name: "Northwind Targeted Q3",
    type: "Targeted",
    direction: "Customer",
    counterparty: "Northwind Retail",
    status: "Expired",
    start: "2026-07-01",
    expiry: "2026-09-30",
    autoRenew: false,
    period: "Quarterly",
    accrued: 14200,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-06-18T10:05",
    modified: "2026-10-01T02:14",
  },
  {
    id: "PRG-2026-00611",
    name: "Brightside Tiered Volume 2026",
    type: "Tiered",
    direction: "Customer",
    counterparty: "Brightside Stores",
    status: "Active",
    start: "2026-02-01",
    expiry: "2027-01-31",
    autoRenew: true,
    period: "Annual",
    accrued: 41800,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-01-22T09:40",
    modified: "2026-08-14T12:00",
  },
  {
    id: "PRG-2026-00244",
    name: "XYZ Ltd Volume Rebate 2026",
    type: "Tiered",
    direction: "Supplier",
    counterparty: "XYZ Ltd",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: true,
    period: "Quarterly",
    accrued: 62300,
    owner: "James Smith",
    approval: "Approved",
    created: "2025-12-15T14:10",
    modified: "2026-07-02T16:30",
  },
  {
    id: "PRG-2026-00258",
    name: "Delta Components Fixed 2026",
    type: "Fixed",
    direction: "Supplier",
    counterparty: "Delta Components",
    status: "Active",
    start: "2026-04-01",
    expiry: "2027-03-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 19750,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2026-03-10T10:00",
    modified: "2026-07-05T09:00",
  },
  {
    id: "PRG-2026-00731",
    name: "Harbour Foods Growth 2026",
    type: "Growth",
    direction: "Customer",
    counterparty: "Harbour Foods",
    status: "Pending approval",
    start: "2026-11-01",
    expiry: "2027-10-31",
    autoRenew: false,
    period: "Annual",
    accrued: 0,
    owner: "Marcus Lee",
    approval: "Pending",
    created: "2026-10-20T11:45",
    modified: "2026-10-24T09:30",
  },
  {
    id: "PRG-2026-00744",
    name: "CEF Fixed Programme 2027",
    type: "Fixed",
    direction: "Customer",
    counterparty: "CEF",
    status: "Pending approval",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: true,
    period: "Annual",
    accrued: 0,
    owner: "Priya Shah",
    approval: "Pending",
    created: "2026-10-15T13:00",
    modified: "2026-10-22T10:15",
  },
  {
    id: "PRG-2026-00752",
    name: "Orion Distribution MDF 2027",
    type: "MDF",
    direction: "Supplier",
    counterparty: "Orion Distribution",
    status: "Draft",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 0,
    owner: "James Smith",
    approval: "Rejected",
    created: "2026-10-01T09:00",
    modified: "2026-10-21T17:10",
  },
  {
    id: "PRG-2026-00520",
    name: "Brightside Marketing Fund 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "Brightside Stores",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: true,
    period: "Annual",
    accrued: 30000,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2025-12-18T15:00",
    modified: "2026-09-30T10:00",
  },
  {
    id: "PRG-2026-00265",
    name: "Kestrel Packaging Growth 2026",
    type: "Growth",
    direction: "Supplier",
    counterparty: "Kestrel Packaging",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-11-15",
    autoRenew: false,
    period: "Quarterly",
    accrued: 11400,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2025-12-05T10:30",
    modified: "2026-07-08T11:20",
  },
  {
    id: "PRG-2025-00877",
    name: "Harbour Foods Fixed 2025",
    type: "Fixed",
    direction: "Customer",
    counterparty: "Harbour Foods",
    status: "Expired",
    start: "2025-10-01",
    expiry: "2026-09-30",
    autoRenew: false,
    period: "Annual",
    accrued: 22600,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2025-09-15T12:00",
    modified: "2026-10-20T09:00",
  },
  {
    id: "PRG-2025-00812",
    name: "Northwind Fixed Programme 2025",
    type: "Fixed",
    direction: "Customer",
    counterparty: "Northwind Retail",
    status: "Closed",
    start: "2025-01-01",
    expiry: "2025-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 36900,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2024-12-10T09:00",
    modified: "2026-02-15T14:00",
  },
  {
    id: "PRG-2025-00840",
    name: "Orion Distribution Rebate 2025",
    type: "Fixed",
    direction: "Supplier",
    counterparty: "Orion Distribution",
    status: "Expired",
    start: "2025-08-01",
    expiry: "2026-07-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 17300,
    owner: "James Smith",
    approval: "Approved",
    created: "2025-07-20T10:00",
    modified: "2026-08-02T08:30",
  },
  {
    id: "PRG-2026-00799",
    name: "Northwind Targeted Q4",
    type: "Targeted",
    direction: "Customer",
    counterparty: "Northwind Retail",
    status: "Active",
    start: "2026-10-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 3100,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-09-25T10:00",
    modified: "2026-10-26T02:14",
  },
  // Expired programs
  {
    id: "PRG-2025-00905",
    name: "Brightside Targeted Q2 2026",
    type: "Targeted",
    direction: "Customer",
    counterparty: "Brightside Stores",
    status: "Expired",
    start: "2026-04-01",
    expiry: "2026-06-30",
    autoRenew: false,
    period: "Quarterly",
    accrued: 9800,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-03-12T10:00",
    modified: "2026-07-01T02:14",
  },
  {
    id: "PRG-2026-00466",
    name: "CEF Targeted Summer 2026",
    type: "Targeted",
    direction: "Customer",
    counterparty: "CEF",
    status: "Expired",
    start: "2026-06-01",
    expiry: "2026-08-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 6450,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2026-05-20T09:30",
    modified: "2026-09-01T02:14",
  },
  {
    id: "PRG-2025-00968",
    name: "Delta Components Q1 Rebate",
    type: "Fixed",
    direction: "Supplier",
    counterparty: "Delta Components",
    status: "Expired",
    start: "2026-01-01",
    expiry: "2026-03-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 7200,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2025-12-01T11:00",
    modified: "2026-04-01T02:14",
  },
  {
    id: "PRG-2025-00950",
    name: "Kestrel Packaging Fixed 2025",
    type: "Fixed",
    direction: "Supplier",
    counterparty: "Kestrel Packaging",
    status: "Closed",
    start: "2025-04-01",
    expiry: "2026-03-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 12100,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2025-03-15T10:00",
    modified: "2026-04-10T16:00",
  },
  // MDF funds
  {
    id: "PRG-2026-00534",
    name: "Harbour Foods Co-op Fund 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "Harbour Foods",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 18000,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2025-12-10T10:00",
    modified: "2026-05-12T09:00",
  },
  {
    id: "PRG-2026-00541",
    name: "Northwind Display Fund H2 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "Northwind Retail",
    status: "Active",
    start: "2026-07-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 12000,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-06-15T10:00",
    modified: "2026-10-27T11:00",
  },
  {
    id: "PRG-2026-00556",
    name: "ANU Launch Support Fund 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "ANU",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: true,
    period: "Annual",
    accrued: 40000,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2025-12-12T10:00",
    modified: "2026-10-09T15:30",
  },
  {
    id: "PRG-2026-00563",
    name: "AWEB Digital Marketing Fund 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "AWEB",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 15000,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2025-12-14T10:00",
    modified: "2026-08-30T10:00",
  },
  {
    id: "PRG-2026-00570",
    name: "Brightside Seasonal Fund Q4 2026",
    type: "MDF",
    direction: "Customer",
    counterparty: "Brightside Stores",
    status: "Active",
    start: "2026-10-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Quarterly",
    accrued: 8000,
    owner: "Marcus Lee",
    approval: "Approved",
    created: "2026-09-18T10:00",
    modified: "2026-10-20T14:00",
  },
  {
    id: "PRG-2025-00702",
    name: "CEF Marketing Fund 2025",
    type: "MDF",
    direction: "Customer",
    counterparty: "CEF",
    status: "Expired",
    start: "2025-01-01",
    expiry: "2025-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 45000,
    owner: "Priya Shah",
    approval: "Approved",
    created: "2024-12-18T10:00",
    modified: "2026-02-18T12:00",
  },
  // Renewals in progress
  {
    id: "PRG-2026-00788",
    name: "ANU Fixed Programme 2027",
    type: "Fixed",
    direction: "Customer",
    counterparty: "ANU",
    status: "Scheduled",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: true,
    period: "Annual",
    accrued: 0,
    owner: "Sarah Jones",
    approval: "Approved",
    created: "2026-09-28T10:00",
    modified: "2026-10-22T16:00",
  },
  {
    id: "PRG-2026-00791",
    name: "Supplier ABC Rebate 2027",
    type: "Tiered",
    direction: "Supplier",
    counterparty: "ABC Supplies",
    status: "Pending approval",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: true,
    period: "Quarterly",
    accrued: 0,
    owner: "James Smith",
    approval: "Pending",
    created: "2026-10-02T10:00",
    modified: "2026-10-19T12:00",
  },
  {
    id: "PRG-2026-00795",
    name: "XYZ Ltd Volume Rebate 2027",
    type: "Tiered",
    direction: "Supplier",
    counterparty: "XYZ Ltd",
    status: "Draft",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: true,
    period: "Quarterly",
    accrued: 0,
    owner: "James Smith",
    approval: "Pending",
    created: "2026-10-05T10:00",
    modified: "2026-10-05T10:00",
  },
  {
    id: "PRG-2026-00802",
    name: "ANU Growth Programme 2027",
    type: "Growth",
    direction: "Customer",
    counterparty: "ANU",
    status: "Draft",
    start: "2027-01-01",
    expiry: "2027-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 0,
    owner: "Sarah Jones",
    approval: "Pending",
    created: "2026-10-20T10:00",
    modified: "2026-10-26T09:00",
  },
  {
    id: "PRG-2026-00278",
    name: "ABC Supplies Growth Kicker 2026",
    type: "Growth",
    direction: "Supplier",
    counterparty: "ABC Supplies",
    status: "Active",
    start: "2026-01-01",
    expiry: "2026-12-31",
    autoRenew: false,
    period: "Annual",
    accrued: 8800,
    owner: "James Smith",
    approval: "Approved",
    created: "2026-01-08T10:00",
    modified: "2026-09-12T15:40",
  },
];

export const PROGRAMS: Program[] = SEEDS.map((s) => {
  const n = Number(s.id.slice(-3));
  const [c, p] = SETTLED[s.status];
  return {
    ...s,
    currency: "GBP",
    buyer: s.direction === "Customer" ? s.counterparty : OUR_COMPANY,
    seller: s.direction === "Customer" ? OUR_COMPANY : s.counterparty,
    members:
      s.status === "Draft" || s.status === "Pending approval"
        ? 0
        : s.direction === "Supplier"
          ? 1
          : 3 + (n % 37),
    revenue: s.accrued ? round2((s.accrued / RATE[s.type]) * (1 + (n % 9) / 100)) : 0,
    claimed: round2(s.accrued * c),
    paid: round2(s.accrued * p),
  };
});

const BY_ID = new Map(PROGRAMS.map((d) => [d.id, d]));
export const programById = (id: string) => BY_ID.get(id);
/** Program name for an ID (falls back to the ID). */
export const programName = (id: string) => BY_ID.get(id)?.name ?? id;

export const CUSTOMERS = Array.from(
  new Set(PROGRAMS.filter((d) => d.direction === "Customer").map((d) => d.counterparty)),
).sort();
export const SUPPLIERS = Array.from(
  new Set(PROGRAMS.filter((d) => d.direction === "Supplier").map((d) => d.counterparty)),
).sort();
export const OWNERS = Array.from(new Set(PROGRAMS.map((d) => d.owner))).sort();

/** Logged-in demo user (matches the profile used elsewhere in the reports). */
export const ME = "Priya Shah";
