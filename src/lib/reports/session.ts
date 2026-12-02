/**
 * In-session records created from one report and shown in others (demo has no backend).
 * Lives for the browser tab: survives navigating between reports, resets on reload.
 */
import { useSyncExternalStore } from "react";
import type { Program } from "@/lib/reports/data";

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(update: (v: T) => T) {
      value = update(value);
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    initial,
  };
}

function useStore<T>(store: ReturnType<typeof createStore<T>>) {
  return useSyncExternalStore(store.subscribe, store.get, () => store.initial);
}

/* ---- Disputes raised from Supplier earned vs received → Variance analysis ---- */

export type RaisedDispute = {
  id: string;
  /** Supplier earned vs received row key (program + period). */
  sourceKey: string;
  programId: string;
  counterparty: string;
  period: string;
  claimed: number;
  received: number;
  category: "Rate dispute" | "Missing transaction" | "Partial payment" | "Clerical error";
  raised: string;
  investigator: string;
};

const disputes = createStore<RaisedDispute[]>([]);
let nextDispute = 960;

export const useRaisedDisputes = () => useStore(disputes);
export function addDispute(d: Omit<RaisedDispute, "id">): RaisedDispute {
  const rec = { ...d, id: `VAR-${String(nextDispute++).padStart(5, "0")}` };
  disputes.set((cur) => [...cur, rec]);
  return rec;
}
export const removeDispute = (id: string) => disputes.set((cur) => cur.filter((d) => d.id !== id));

/* ---- Renewal drafts created from Expired programs → ProgramLink quick view ---- */

export type RenewalDraft = Program & { renewalOf: string };

const drafts = createStore<RenewalDraft[]>([]);
let nextDraft = 1500;

export const useRenewalDrafts = () => useStore(drafts);
export const draftProgramById = (id: string) => drafts.get().find((p) => p.id === id);
export function addRenewalDraft(p: Omit<RenewalDraft, "id">): RenewalDraft {
  const rec = { ...p, id: `PRG-${p.start.slice(0, 4)}-0${nextDraft++}` };
  drafts.set((cur) => [...cur, rec]);
  return rec;
}

/* ---- Expired programs closed from the Expired programs report ---- */

const closed = createStore<string[]>([]);
export const useClosedPrograms = () => useStore(closed);
export const closeProgram = (id: string) =>
  closed.set((cur) => (cur.includes(id) ? cur : [...cur, id]));
export const reopenProgram = (id: string) => closed.set((cur) => cur.filter((x) => x !== id));
