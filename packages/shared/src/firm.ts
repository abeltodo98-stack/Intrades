// Rules for subcontractor and principal contractor tools: ticket and document expiry, trade cover on a site,
// fire roll call counts and social value figures. Pure functions, shared by web and the future app.
import { distanceMiles } from "./sites.ts";

const DAY = 86_400_000;

/** Whole days from today to an ISO date (negative once it has passed). */
export function daysFrom(date: string, now: Date = new Date()): number {
  const [y, m, d] = date.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / DAY);
}

export type ExpiryState = "ok" | "expiring" | "expired" | "missing";

/** A card, ticket or document: expired, expiring within `warnDays` (60 by default), fine, or no date given. */
export function expiryState(expiry: string | null | undefined, now: Date = new Date(), warnDays = 60): ExpiryState {
  if (!expiry) return "missing";
  const d = daysFrom(expiry, now);
  if (d < 0) return "expired";
  if (d <= warnDays) return "expiring";
  return "ok";
}

/** The worst state in a list, so a crew member or pack shows its most urgent problem. */
export function worstExpiry(states: ExpiryState[]): ExpiryState {
  const order: ExpiryState[] = ["expired", "missing", "expiring", "ok"];
  for (const s of order) if (states.includes(s)) return s;
  return "ok";
}

export interface TradeNeed { trade: string; needed: number }
export interface TradeCover { trade: string; needed: number; onSite: number; short: number; state: "covered" | "short" | "missing" | "extra" }

/** Compares the trades a site needs with the trades of the people checked in. */
export function tradeCover(needs: TradeNeed[], onSiteTrades: string[]): TradeCover[] {
  const counts = new Map<string, number>();
  for (const t of onSiteTrades) counts.set(t, (counts.get(t) ?? 0) + 1);
  const rows: TradeCover[] = needs.map(({ trade, needed }) => {
    const onSite = counts.get(trade) ?? 0;
    const short = Math.max(0, needed - onSite);
    return { trade, needed, onSite, short, state: onSite === 0 && needed > 0 ? "missing" : short > 0 ? "short" : "covered" };
  });
  for (const [trade, onSite] of counts) if (!needs.some((n) => n.trade === trade)) rows.push({ trade, needed: 0, onSite, short: 0, state: "extra" });
  const rank = { missing: 0, short: 1, covered: 2, extra: 3 };
  return rows.sort((a, b) => rank[a.state] - rank[b.state] || a.trade.localeCompare(b.trade));
}

export interface CheckInLike { workerId: string; inAt: string; outAt: string | null }

/** Who is on site right now: checked in and not yet signed out (latest check-in per person wins). */
export function onSiteNow<T extends CheckInLike>(checkIns: T[]): T[] {
  const latest = new Map<string, T>();
  for (const c of checkIns) {
    const prev = latest.get(c.workerId);
    if (!prev || prev.inAt < c.inAt) latest.set(c.workerId, c);
  }
  return [...latest.values()].filter((c) => !c.outAt).sort((a, b) => a.inAt.localeCompare(b.inAt));
}

export function rollCallCount(onSite: string[], safe: string[]) {
  const safeSet = new Set(safe);
  const missing = onSite.filter((id) => !safeSet.has(id));
  return { total: onSite.length, safe: onSite.length - missing.length, missing };
}

export interface SocialValueWorker {
  company: string;
  homeLat: number;
  homeLng: number;
  apprentice: boolean;
  /** First job in construction, or hired after six months or more out of work. */
  newEntrant: boolean;
  daysWorked: number;
}

export interface SocialValueReport {
  workers: number;
  localWorkers: number;
  localPercent: number;
  localWeeks: number;
  apprentices: number;
  apprenticeWeeks: number;
  newEntrants: number;
  companies: number;
  localCompanies: number;
  totalWeeks: number;
}

/**
 * Social value figures from the people who worked on a site. "Local" means living within `localMiles` of the site
 * (10 miles by default; councils often set their own boundary). A week is 5 days worked.
 * A company counts as local when most of its people on site are local.
 */
export function socialValue(site: { lat: number; lng: number }, workers: SocialValueWorker[], localMiles = 10): SocialValueReport {
  const weeks = (days: number) => Math.round((days / 5) * 10) / 10;
  const isLocal = (w: SocialValueWorker) => distanceMiles(site, { lat: w.homeLat, lng: w.homeLng }) <= localMiles;
  const local = workers.filter(isLocal);
  const byCompany = new Map<string, { local: number; total: number }>();
  for (const w of workers) {
    const c = byCompany.get(w.company) ?? { local: 0, total: 0 };
    c.total++;
    if (isLocal(w)) c.local++;
    byCompany.set(w.company, c);
  }
  const sum = (list: SocialValueWorker[]) => list.reduce((a, w) => a + w.daysWorked, 0);
  const apprentices = workers.filter((w) => w.apprentice);
  return {
    workers: workers.length,
    localWorkers: local.length,
    localPercent: workers.length ? Math.round((local.length / workers.length) * 100) : 0,
    localWeeks: weeks(sum(local)),
    apprentices: apprentices.length,
    apprenticeWeeks: weeks(sum(apprentices)),
    newEntrants: workers.filter((w) => w.newEntrant).length,
    companies: byCompany.size,
    localCompanies: [...byCompany.values()].filter((c) => c.local * 2 > c.total).length,
    totalWeeks: weeks(sum(workers)),
  };
}
