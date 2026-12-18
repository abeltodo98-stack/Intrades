import type { BuildingType, Site, SiteCategory } from "./types.ts";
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

const CLEANING = /\bclean(ing|s|se|sing)?\b/i;

/** Category from the CPV codes, except that cleaning contracts (named as such) get their own category. */
export function categoriseSite(cpvCodes: string[], name: string): SiteCategory {
  if (CLEANING.test(name) && !/clean ?room/i.test(name)) return "cleaning";
  return categoriseCpv(cpvCodes);
}

// First match wins, so the more specific building types come first.
const BUILDING_RULES: [BuildingType, RegExp][] = [
  ["bridge", /\b(foot)?bridges?\b|viaduct|underpass/i],
  ["public", /hospital|\bnhs\b|health ?(care|centre)|clinic|\bgp\b|surgery|medical|maternity|care home|\bwards?\b|aseptic|mental|place of safety/i],
  ["public", /school|academy|college|universit|nursery|education|classroom|campus|pupil|sixth form/i],
  ["public", /church|cathedral|chapel|castle|heritage|listed building|grade ii|historic|museum|town hall|guildhall|library|abbey|memorial|stonework/i],
  ["leisure", /leisure|sports?\b|swimming|\bpools?\b|\bgym|pavilion|stadium|playing field|games area|\bmuga\b|pitch(es)?\b|theatre|cinema|playground|play area|community (centre|hall)/i],
  ["water", /flood|tidal|river|culvert|drain|sewer|weir|embankment|reservoir|outfall|sea wall|coast|pumping station|water main|wastewater|jetting|canal|dock|harbour|lock gate|barrier/i],
  ["homes", /\bflats\b|apartment|tower block|high[- ]rise|\btowers?\b|storey|student accommodation|\bblocks?\b/i],
  ["homes", /housing|\bhomes?\b|houses|dwelling|bungalow|residential|council propert|void propert|vacant propert/i],
  ["commercial", /warehouse|depot|factory|industrial|workshop|\bplant\b|recycling|\bwaste|hangar|boiler house|substation|energy centre|incinerat/i],
  ["civils", /\broads?\b|highway|carriageway|junction|footway|footpath|resurfac|cycle ?(way|lane|route|path)|traffic|street|pavement|car park|parking|roundabout|public realm|road marking|bus (lane|station|stop)|\ba\d{1,4}\b|\bm\d{1,2}\b/i],
];

/** What a site is building, read from its name (then description), so its pin can take that shape. */
export function buildingType(site: Pick<Site, "category" | "name" | "description">): BuildingType {
  if (site.category === "cleaning") return "cleaning"; // cleaning gets a mop and bucket, whatever the building
  for (const text of [site.name, site.description]) {
    for (const [type, pattern] of BUILDING_RULES) if (pattern.test(text)) return type;
  }
  return site.category === "roads" || site.category === "groundworks" ? "civils" : "commercial";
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

/**
 * Public notices don't say who is hiring, so this flags sites in the phase when crews are usually taken on:
 * starting within the next 3 months, or started in the last 6 months. Replaced by real job posts once contractors list sites.
 */
export function isLikelyHiring(site: Pick<Site, "startDate" | "endDate">, now: Date = new Date()): boolean {
  const t = timeLeft(site, now);
  if (t.status === "upcoming") return t.daysUntilStart <= 90;
  if (t.status !== "active") return false;
  return t.totalDays - t.daysLeft <= 183;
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
