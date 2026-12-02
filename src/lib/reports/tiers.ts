/**
 * Tier progress for tiered / growth / targeted programs, shared by the Tier performance analysis and
 * Rebate forecast reports so both show the same spend, tiers and period for a program.
 */
import { daysBetween } from "@/lib/pricing/csv";
import { programById, TODAY } from "@/lib/reports/data";

export type Tier = { from: number; rate: number };

export type TierProgram = {
  programId: string;
  /** Spend thresholds in ascending order; the first always starts at 0. Rate is % of spend. */
  tiers: Tier[];
  /** Qualifying spend to date in the current period. */
  spend: number;
  /** Contractual spend target for the period. */
  target: number;
};

export const TIER_PROGRAMS: TierProgram[] = [
  {
    programId: "PRG-2026-00418",
    tiers: [
      { from: 0, rate: 1 },
      { from: 50000, rate: 3 },
      { from: 100000, rate: 4.5 },
      { from: 200000, rate: 6 },
    ],
    spend: 93000,
    target: 200000,
  },
  {
    programId: "PRG-2026-00611",
    tiers: [
      { from: 0, rate: 1.5 },
      { from: 75000, rate: 2.5 },
      { from: 150000, rate: 3.5 },
    ],
    spend: 118400,
    target: 150000,
  },
  {
    programId: "PRG-2026-00215",
    tiers: [
      { from: 0, rate: 2 },
      { from: 250000, rate: 3 },
      { from: 500000, rate: 4 },
    ],
    spend: 402000,
    target: 500000,
  },
  {
    programId: "PRG-2026-00244",
    tiers: [
      { from: 0, rate: 1 },
      { from: 200000, rate: 2 },
      { from: 400000, rate: 3 },
    ],
    spend: 371500,
    target: 400000,
  },
  {
    programId: "PRG-2026-00265",
    tiers: [
      { from: 0, rate: 1 },
      { from: 100000, rate: 2 },
    ],
    spend: 91200,
    target: 100000,
  },
  {
    programId: "PRG-2026-00278",
    tiers: [
      { from: 0, rate: 0 },
      { from: 600000, rate: 1 },
      { from: 750000, rate: 1.5 },
    ],
    spend: 512000,
    target: 600000,
  },
  {
    programId: "PRG-2026-00799",
    tiers: [
      { from: 0, rate: 2 },
      { from: 40000, rate: 3 },
      { from: 60000, rate: 4 },
    ],
    spend: 12600,
    target: 60000,
  },
];

/** Index of the tier a spend falls in. */
export const tierIndex = (tiers: Tier[], spend: number) =>
  tiers.reduce((i, t, k) => (spend >= t.from ? k : i), 0);

export type TierProgress = {
  programId: string;
  programName: string;
  counterparty: string;
  direction: "Customer" | "Supplier";
  periodStart: string;
  periodEnd: string;
  spend: number;
  target: number;
  tiers: Tier[];
  tier: number;
  rate: number;
  /** null when already in the top tier. */
  nextThreshold: number | null;
  nextRate: number | null;
  gap: number | null;
  /** Gap as % of the next threshold. */
  gapPct: number | null;
  daysElapsed: number;
  /** Days from today to the period end (negative once it has passed). */
  daysToEnd: number;
};

export function progress(d: TierProgram): TierProgress {
  const program = programById(d.programId)!;
  const tier = tierIndex(d.tiers, d.spend);
  const next = d.tiers[tier + 1] ?? null;
  const gap = next ? next.from - d.spend : null;
  return {
    programId: d.programId,
    programName: program.name,
    counterparty: program.counterparty,
    direction: program.direction,
    periodStart: program.start,
    periodEnd: program.expiry,
    spend: d.spend,
    target: d.target,
    tiers: d.tiers,
    tier,
    rate: d.tiers[tier].rate,
    nextThreshold: next?.from ?? null,
    nextRate: next?.rate ?? null,
    gap,
    gapPct: next && gap !== null ? (gap / next.from) * 100 : null,
    daysElapsed: Math.max(1, daysBetween(program.start, TODAY)),
    daysToEnd: daysBetween(TODAY, program.expiry),
  };
}

export const TIER_PROGRESS = TIER_PROGRAMS.map(progress);

/** "4.50%": rates and percentages with a true minus sign. */
export const pc = (n: number | null | undefined, digits = 2) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "N/A"
    : `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
