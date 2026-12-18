// Job search: real job posts from firms, saved searches, travel time, the short-notice board,
// quick hire (offer, accept, induction, gate pass) and payment reputation for firms.
// Pure functions so the web app and the future Expo app share the same rules.
import { distanceMiles } from "./sites.ts";

const DAY = 86_400_000;
const MIN = 60_000;

/* ---------- Job posts ---------- */

/** Where an operative can leave a car or van. */
export type Parking = "on-site" | "street" | "paid" | "none";

export const PARKING_LABELS: Record<Parking, string> = {
  "on-site": "Free parking on site",
  street: "Free street parking nearby",
  paid: "Paid car park nearby",
  none: "No parking: come by public transport",
};

export interface JobPost {
  id: string;
  firm: string;
  /** Slug of the firm name, used to group payment ratings. */
  firmId: string;
  /** The map site this job is on, when it is one of the public sites. */
  siteId: string | null;
  site: string;
  postcode: string;
  lat: number;
  lng: number;
  trade: string;
  title: string;
  dayRate: number;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  weeks: number;
  headcount: number;
  filled: number;
  /** Cards and tickets the firm needs, e.g. "CSCS", "IPAF 3a", "SMSTS". */
  tickets: string[];
  parking: Parking;
  parkingNote: string;
  station: { name: string; walkMinutes: number } | null;
  /** Posted on the short-notice board: a start within the next two days. */
  shortNotice: boolean;
  postedAt: string; // ISO time
  note: string;
}

export function firmSlug(name: string): string {
  return name.toLowerCase().replace(/\(.*?\)/g, " ").replace(/\b(ltd|limited|plc|llp|uk|group)\b/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Today's date (local) as YYYY-MM-DD. */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** When the first shift starts, as a time. */
export function jobStartsAt(job: Pick<JobPost, "startDate" | "startTime">): number {
  return new Date(`${job.startDate}T${job.startTime || "07:30"}:00`).getTime();
}

/** Still taking people on: places left, and the start is no more than a week ago. */
export function jobOpen(job: Pick<JobPost, "headcount" | "filled" | "startDate" | "startTime">, now: Date = new Date()): boolean {
  return job.filled < job.headcount && jobStartsAt(job) > now.getTime() - 7 * DAY;
}

/** A short-notice post whose start is still ahead and within 48 hours. */
export function isUrgent(job: Pick<JobPost, "shortNotice" | "startDate" | "startTime" | "headcount" | "filled">, now: Date = new Date()): boolean {
  const ms = jobStartsAt(job) - now.getTime();
  return job.shortNotice && job.filled < job.headcount && ms > 0 && ms <= 48 * 3600_000;
}

/** "Tomorrow 7:00am", "Today 1:00pm", "Mon 5 Jan, 7:30am". */
export function startLabel(job: Pick<JobPost, "startDate" | "startTime">, now: Date = new Date()): string {
  const d = new Date(`${job.startDate}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diff = Math.round((d.getTime() - today) / DAY);
  const [h, m] = (job.startTime || "07:30").split(":").map(Number);
  const time = `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
  if (diff === 0) return `Today ${time}`;
  if (diff === 1) return `Tomorrow ${time}`;
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

/** Tickets the job needs that the worker doesn't hold. Matching ignores case, and "IPAF" covers "IPAF 3a". */
export function missingTickets(needed: string[], held: string[]): string[] {
  const have = held.map((h) => h.toLowerCase().trim());
  return needed.filter((n) => {
    const want = n.toLowerCase().trim();
    const base = want.split(/\s+/)[0];
    return !have.some((h) => h === want || h.startsWith(want) || want.startsWith(h) || h === base);
  });
}

/* ---------- Travel time ---------- */

export type TravelMode = "car" | "transit";

/**
 * Rough door-to-door minutes. Roads wind, so road miles are taken as 1.3x the straight line, and average speed
 * rises with distance (town traffic for short trips, A roads and motorways for long ones). Public transport adds
 * a walk and wait at each end and runs slower. Good enough to filter by; the directions link gives the real time.
 */
export function travelMinutes(from: { lat: number; lng: number }, to: { lat: number; lng: number }, mode: TravelMode, station?: { walkMinutes: number } | null): number {
  const straight = distanceMiles(from, to);
  if (mode === "car") {
    const road = straight * 1.3;
    const mph = road < 3 ? 14 : road < 10 ? 22 : road < 25 ? 32 : 45;
    return Math.round(5 + (road / mph) * 60);
  }
  const track = straight * 1.25;
  const mph = track < 5 ? 10 : track < 20 ? 18 : track < 60 ? 30 : 45;
  const walkAtSite = station ? station.walkMinutes : 12;
  return Math.round(10 + walkAtSite + (track / mph) * 60);
}

export function describeMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/* ---------- Saved searches ---------- */

export interface SavedSearch {
  id: string;
  /** Empty: any trade. */
  trade: string;
  centre: { lat: number; lng: number; label: string };
  radiusMiles: number | null;
  /** Instead of miles: at most this many minutes away by `mode`. */
  maxMinutes: number | null;
  mode: TravelMode;
  minDayRate: number;
  shortNoticeOnly: boolean;
  alerts: boolean;
  createdAt: string;
  /** Job ids already shown, so only new matches count as alerts. */
  seen: string[];
}

/** "Electrician, 15 miles of M1, £200+ a day". */
export function describeSearch(s: Pick<SavedSearch, "trade" | "centre" | "radiusMiles" | "maxMinutes" | "mode" | "minDayRate" | "shortNoticeOnly">): string {
  const parts = [s.trade || "Any trade"];
  if (s.maxMinutes) parts.push(`${s.maxMinutes} min by ${s.mode === "car" ? "car" : "public transport"} from ${s.centre.label}`);
  else parts.push(s.radiusMiles ? `${s.radiusMiles} miles of ${s.centre.label}` : `near ${s.centre.label}`);
  if (s.minDayRate) parts.push(`£${s.minDayRate}+ a day`);
  if (s.shortNoticeOnly) parts.push("short notice only");
  return parts.join(", ");
}

export function matchesSearch(job: JobPost, s: SavedSearch, now: Date = new Date()): boolean {
  if (!jobOpen(job, now)) return false;
  if (s.trade && job.trade !== s.trade) return false;
  if (job.dayRate < s.minDayRate) return false;
  if (s.shortNoticeOnly && !isUrgent(job, now)) return false;
  if (s.maxMinutes) return travelMinutes(s.centre, job, s.mode, job.station) <= s.maxMinutes;
  if (s.radiusMiles) return distanceMiles(s.centre, job) <= s.radiusMiles;
  return true;
}

/** Matching jobs for a search, with how many the worker hasn't seen yet. */
export function searchResults(jobs: JobPost[], s: SavedSearch, now: Date = new Date()) {
  const matches = jobs.filter((j) => matchesSearch(j, s, now)).sort((a, b) => b.dayRate - a.dayRate);
  const seen = new Set(s.seen);
  return { matches, fresh: matches.filter((j) => !seen.has(j.id)) };
}

/* ---------- Short-notice board ---------- */

/** For the first 30 minutes a short-notice post goes only to operatives who are available and close by. */
export const FIRST_DIBS_MINUTES = 30;
export const FIRST_DIBS_MILES = 10;

export interface Operative {
  id: string;
  trades: string[];
  lat: number;
  lng: number;
  available: boolean;
}

/** Who hears about a short-notice post, in order: available and nearby with the trade first, nearest first. */
export function shortNoticeAudience<T extends Operative>(job: Pick<JobPost, "trade" | "lat" | "lng">, people: T[]): { first: (T & { miles: number })[]; later: (T & { miles: number })[] } {
  const withMiles = people.filter((p) => p.trades.includes(job.trade)).map((p) => ({ ...p, miles: Math.round(distanceMiles(job, p) * 10) / 10 }));
  const near = (p: { available: boolean; miles: number }) => p.available && p.miles <= FIRST_DIBS_MILES;
  const byMiles = (a: { miles: number }, b: { miles: number }) => a.miles - b.miles;
  return { first: withMiles.filter(near).sort(byMiles), later: withMiles.filter((p) => !near(p)).sort(byMiles) };
}

/** Whether this operative can see the post yet, and when everyone else can. */
export function shortNoticeAccess(job: Pick<JobPost, "postedAt" | "lat" | "lng">, me: { lat: number; lng: number; available: boolean } | null, now: Date = new Date()) {
  const openAt = Date.parse(job.postedAt) + FIRST_DIBS_MINUTES * MIN;
  const firstDibs = !!me && me.available && distanceMiles(job, me) <= FIRST_DIBS_MILES;
  const publicNow = now.getTime() >= openAt;
  return { canSee: publicNow || firstDibs, firstDibs: firstDibs && !publicNow, minutesToPublic: Math.max(0, Math.ceil((openAt - now.getTime()) / MIN)) };
}

/* ---------- Quick hire ---------- */

/** applied → offered → accepted → inducted → pass. A declined offer or withdrawn application stops it. */
export type HireStage = "applied" | "offered" | "accepted" | "inducted" | "pass" | "declined" | "withdrawn";

export const HIRE_STEPS: { stage: HireStage; label: string }[] = [
  { stage: "applied", label: "Applied" },
  { stage: "offered", label: "Offer" },
  { stage: "accepted", label: "Accepted" },
  { stage: "inducted", label: "Induction" },
  { stage: "pass", label: "Gate pass" },
];

export function stepIndex(stage: HireStage): number {
  return HIRE_STEPS.findIndex((s) => s.stage === stage);
}

export interface PassCheck {
  cscsNumber: string;
  cscsExpiry: string;
  rightToWork: "not-provided" | "pending" | "verified";
  inducted: boolean;
  missingTickets: string[];
}

/** What stops a gate pass being issued for the start date. Empty means the pass can be issued. */
export function gatePassBlockers(c: PassCheck, startDate: string): string[] {
  const out: string[] = [];
  if (!c.cscsNumber) out.push("Add your CSCS card");
  else if (c.cscsExpiry && c.cscsExpiry < startDate) out.push("Your CSCS card expires before the start date");
  if (c.rightToWork === "not-provided") out.push("Add your right to work");
  if (!c.inducted) out.push("Do the site induction");
  for (const t of c.missingTickets) out.push(`Add your ${t} ticket`);
  return out;
}

/** A short code the gate can read out or scan: IT-XXXX-XX, from the hire id (no 0/O or 1/I). */
export function passCode(seed: string): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let out = "";
  for (let i = 0; i < 6; i++) { out += abc[(h >>> 0) % abc.length]; h = Math.imul(h ^ (i + 7), 16777619); }
  return `IT-${out.slice(0, 4)}-${out.slice(4)}`;
}

/** The days a gate pass is valid: from the start date for the length of the job. */
export function passValidity(job: Pick<JobPost, "startDate" | "weeks">): { from: string; to: string } {
  const start = new Date(`${job.startDate}T00:00:00`);
  const end = new Date(start.getTime() + Math.max(1, job.weeks * 7 - 1) * DAY);
  return { from: job.startDate, to: isoDate(end) };
}

/* ---------- Payment reputation ---------- */

/** How a firm paid for a job. Only operatives with confirmed time on a firm's site can rate it. */
export type PaidWhen = "on-time" | "late" | "very-late" | "not-paid";

export const PAID_LABELS: Record<PaidWhen, string> = {
  "on-time": "Paid on time",
  late: "Up to 2 weeks late",
  "very-late": "More than 2 weeks late",
  "not-paid": "Still not paid",
};

export interface PayRating {
  id: string;
  firmId: string;
  paid: PaidWhen;
  /** Would the operative work for them again. */
  again: boolean;
  at: string; // ISO time
  /** Backed by Intrades timesheets on that firm's site. */
  verified: boolean;
}

export interface PayReputation {
  count: number;
  onTimePercent: number;
  againPercent: number;
  notPaid: number;
  /** 0 to 5, one decimal. */
  score: number;
  badge: "pays-on-time" | "mostly-on-time" | "often-late" | "too-few";
  label: string;
}

const POINTS: Record<PaidWhen, number> = { "on-time": 5, late: 3, "very-late": 1, "not-paid": 0 };

/** Ratings from the last 18 months, verified ones only, summed up into a badge. Fewer than 3 ratings shows no verdict. */
export function payReputation(ratings: PayRating[], now: Date = new Date()): PayReputation {
  const recent = ratings.filter((r) => r.verified && now.getTime() - Date.parse(r.at) <= 548 * DAY);
  const count = recent.length;
  if (!count) return { count, onTimePercent: 0, againPercent: 0, notPaid: 0, score: 0, badge: "too-few", label: "No pay ratings yet" };
  const onTime = recent.filter((r) => r.paid === "on-time").length;
  const pct = Math.round((onTime / count) * 100);
  const score = Math.round((recent.reduce((a, r) => a + POINTS[r.paid], 0) / count) * 10) / 10;
  const notPaid = recent.filter((r) => r.paid === "not-paid").length;
  const againPercent = Math.round((recent.filter((r) => r.again).length / count) * 100);
  let badge: PayReputation["badge"] = "too-few";
  if (count >= 3) badge = pct >= 85 && notPaid === 0 ? "pays-on-time" : pct >= 60 ? "mostly-on-time" : "often-late";
  const label = { "pays-on-time": "Pays on time", "mostly-on-time": "Mostly pays on time", "often-late": "Often pays late", "too-few": `${count} pay rating${count === 1 ? "" : "s"} so far` }[badge];
  return { count, onTimePercent: pct, againPercent, notPaid, score, badge, label };
}

/** An operative can rate a firm once they have confirmed time on one of its sites, at most once per firm every 30 days. */
export function canRateFirm(firmId: string, workedFor: string[], mine: Pick<PayRating, "firmId" | "at">[], now: Date = new Date()): { ok: boolean; reason: string } {
  if (!workedFor.includes(firmId)) return { ok: false, reason: "You can rate a firm once you have worked on one of its sites through Intrades." };
  const last = mine.filter((r) => r.firmId === firmId).sort((a, b) => b.at.localeCompare(a.at))[0];
  if (last && now.getTime() - Date.parse(last.at) < 30 * DAY) return { ok: false, reason: "You rated this firm in the last 30 days." };
  return { ok: true, reason: "" };
}

/** Turn-up record that firms see on applicants: shifts kept against shifts booked. */
export function reliability(booked: number, kept: number): { percent: number; label: string } {
  if (!booked) return { percent: 0, label: "New to Intrades" };
  const percent = Math.round((kept / booked) * 100);
  return { percent, label: `Turned up ${kept} of ${booked} booked shifts` };
}
