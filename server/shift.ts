import type { PaseoProviderUsageResult } from "@getpaseo/client";
import type { Chore } from "../shared/shift";

type Account = PaseoProviderUsageResult["providers"][number];
type Limit = Account["windows"][number];

export interface Budget {
  provider: string;
  ok: boolean;
  problem: string | null;
  limits: { label: string; used: number; even: number | null; ok: boolean }[];
}

const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

export const providerOf = (chore: Chore) => chore.provider.split("/")[0];

/** When the shift `now` falls in began, or null outside shift hours. */
export function shiftStart(now: Date, start: string, end: string): Date | null {
  const at = now.getHours() * 60 + now.getMinutes();
  const from = minutes(start);
  const to = minutes(end);
  const inside = from <= to ? at >= from && at < to : at >= from || at < to;
  if (!inside) return null;
  const began = new Date(now);
  began.setHours(0, from, 0, 0);
  if (at < from) began.setDate(began.getDate() - 1);
  return began;
}

/** The share of a limit that steady use would have spent by now. */
function evenUse(resetsAt: string | null | undefined, seconds: number | undefined, now: number) {
  if (!resetsAt || !seconds) return null;
  const left = (Date.parse(resetsAt) - now) / 1000 / seconds;
  return 100 * Math.min(1, Math.max(0, 1 - left));
}

/** A limit that reports no reset time has no pace, so all of it counts as spendable. */
function pace(limit: Limit, reserve: number, now: number) {
  const used = limit.usedPct ?? (limit.remainingPct == null ? null : 100 - limit.remainingPct);
  if (used == null) return null;
  const even = evenUse(limit.resetsAt, limit.durationSeconds, now);
  return { label: limit.label, used, even, ok: used < 100 && (even ?? 100) - used >= reserve };
}

/** Whether an account can spare quota: every limit at least `reserve` points under even use. */
export function budget(
  provider: string,
  account: Account | undefined,
  reserve: number,
  now: number,
): Budget {
  if (account?.status !== "available") {
    return { provider, ok: false, problem: account?.error ?? "No usage report", limits: [] };
  }
  const limits = account.windows.flatMap((limit) => pace(limit, reserve, now) ?? []);
  if (limits.length === 0) return { provider, ok: false, problem: "No limit that resets", limits };
  return { provider, ok: limits.every((limit) => limit.ok), problem: null, limits };
}

/** Enabled chores, the one that has waited longest first. */
export function queue(chores: readonly Chore[], lastRun: ReadonlyMap<string, string>): Chore[] {
  return chores
    .filter((chore) => chore.enabled)
    .sort((a, b) => (lastRun.get(a.id) ?? "").localeCompare(lastRun.get(b.id) ?? ""));
}
