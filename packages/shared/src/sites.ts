import type { Site, SiteCategory } from "./types.ts";
import { likelyTrades, siteTags } from "./trades.ts";

const DAY = 86_400_000;

export function categoriseCpv(cpvCodes: string[]): SiteCategory {
  const has = (prefix: string) => cpvCodes.some((c) => c.startsWith(prefix));
  if (has("4523") || has("4524")) return "roads";
  if (has("4511") || has("4512")) return "groundworks";
  if (has("453")) return "mechanical-electrical";
  if (has("4545") || has("4526") || has("4544") || has("4542") || has("4543")) return "refurbishment";
  if (has("4521") || has("4522")) return "building";
  return "other";
}

export interface TimeLeft {
  status: "upcoming" | "active" | "finished";
  totalDays: number;
  daysLeft: number; // days until end (0 when finished)
  daysUntilStart: number; // 0 when already started
  label: string; // e.g. "2 years 3 months left"
}

export function describeDuration(days: number): string {
  if (days < 31) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.round(days / 30.44);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = `${years} year${years === 1 ? "" : "s"}`;
  return rest ? `${y} ${rest} month${rest === 1 ? "" : "s"}` : y;
}

export function timeLeft(site: Pick<Site, "startDate" | "endDate">, now: Date = new Date()): TimeLeft {
  const start = Date.parse(site.startDate);
  const end = Date.parse(site.endDate);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const totalDays = Math.max(0, Math.round((end - start) / DAY));
  const daysLeft = Math.max(0, Math.round((end - today) / DAY));
  const daysUntilStart = Math.max(0, Math.round((start - today) / DAY));
  if (today > end) return { status: "finished", totalDays, daysLeft: 0, daysUntilStart: 0, label: "Finished" };
  if (today < start)
    return {
      status: "upcoming",
      totalDays,
      daysLeft,
      daysUntilStart,
      label: `Starts in ${describeDuration(daysUntilStart)}`,
    };
  return { status: "active", totalDays, daysLeft, daysUntilStart: 0, label: `${describeDuration(daysLeft)} left` };
}

/** Sites with at least two years of work remaining (premium filter). */
export function hasLongRunway(site: Pick<Site, "startDate" | "endDate">, now: Date = new Date()): boolean {
  const t = timeLeft(site, now);
  return t.status !== "finished" && t.daysLeft >= 730;
}

const EARTH_RADIUS_MILES = 3958.8;

export function distanceMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
}

export interface SiteFilters {
  centre?: { lat: number; lng: number } | null;
  radiusMiles?: number | null; // null = browse all
  categories?: SiteCategory[];
  longRunwayOnly?: boolean;
  trades?: string[]; // site must likely need at least one
  tags?: string[]; // site must have at least one
  search?: string;
}

export function filterSites(sites: Site[], f: SiteFilters, now: Date = new Date()): (Site & { distance: number | null })[] {
  const q = f.search?.trim().toLowerCase();
  const out: (Site & { distance: number | null })[] = [];
  for (const s of sites) {
    if (f.categories?.length && !f.categories.includes(s.category)) continue;
    if (f.longRunwayOnly && !hasLongRunway(s, now)) continue;
    if (f.trades?.length) { const need = likelyTrades(s); if (!f.trades.some((t) => need.includes(t))) continue; }
    if (f.tags?.length) { const tags = siteTags(s); if (!f.tags.some((t) => tags.includes(t))) continue; }
    if (q && !`${s.name} ${s.description} ${s.client} ${s.contractor} ${s.postcode}`.toLowerCase().includes(q)) continue;
    const distance = f.centre ? distanceMiles(f.centre, s) : null;
    if (f.centre && f.radiusMiles != null && distance! > f.radiusMiles) continue;
    out.push({ ...s, distance });
  }
  out.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0) || a.endDate.localeCompare(b.endDate) * -1);
  return out;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1]} ${y}`;
}
