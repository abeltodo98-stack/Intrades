// Job search: real job posts from firms, saved searches, the short-notice board
// and quick hire (offer, accept, induction, gate pass).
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

/** Whether a post needs a CSCS card. Cleaning posts can leave it out, so cleaners without a card can take them. */
export function needsCscs(job: Pick<JobPost, "tickets">): boolean {
  return job.tickets.some((t) => /^cscs\b/i.test(t.trim()));
}

/** The posts someone can see: without a CSCS card, only the ones that don't need one. */
export function jobsForCard<T extends Pick<JobPost, "tickets">>(jobs: T[], hasCscs: boolean): T[] {
  return hasCscs ? jobs : jobs.filter((j) => !needsCscs(j));
}

/* ---------- Saved searches ---------- */

export interface SavedSearch {
  id: string;
  /** Empty: any trade. */
  trade: string;
  centre: { lat: number; lng: number; label: string };
  radiusMiles: number | null;
  minDayRate: number;
  shortNoticeOnly: boolean;
  alerts: boolean;
  createdAt: string;
  /** Job ids already shown, so only new matches count as alerts. */
  seen: string[];
}

/** "Electrician, 15 miles of M1, £200+ a day". */
export function describeSearch(s: Pick<SavedSearch, "trade" | "centre" | "radiusMiles" | "minDayRate" | "shortNoticeOnly">): string {
  const parts = [s.trade || "Any trade"];
  parts.push(s.radiusMiles ? `${s.radiusMiles} miles of ${s.centre.label}` : `near ${s.centre.label}`);
  if (s.minDayRate) parts.push(`£${s.minDayRate}+ a day`);
  if (s.shortNoticeOnly) parts.push("short notice only");
  return parts.join(", ");
}

export function matchesSearch(job: JobPost, s: SavedSearch, now: Date = new Date()): boolean {
  if (!jobOpen(job, now)) return false;
  if (s.trade && job.trade !== s.trade) return false;
  if (job.dayRate < s.minDayRate) return false;
  if (s.shortNoticeOnly && !isUrgent(job, now)) return false;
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
  /** false when the job doesn't ask for a CSCS card (some cleaning jobs). Default true. */
  needsCscs?: boolean;
}

/** What stops a gate pass being issued for the start date. Empty means the pass can be issued. */
export function gatePassBlockers(c: PassCheck, startDate: string): string[] {
  const out: string[] = [];
  if (c.needsCscs === false) { /* no card needed */ }
  else if (!c.cscsNumber) out.push("Add your CSCS card");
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

/** Turn-up record that firms see on applicants: shifts kept against shifts booked. */
export function reliability(booked: number, kept: number): { percent: number; label: string } {
  if (!booked) return { percent: 0, label: "New to Intrades" };
  const percent = Math.round((kept / booked) * 100);
  return { percent, label: `Turned up ${kept} of ${booked} booked shifts` };
}
