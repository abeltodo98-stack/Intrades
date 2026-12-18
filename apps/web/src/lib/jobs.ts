"use client";

// Demo-only storage for job search: job posts, saved searches, quick hires, firm applicants and pay ratings.
// Job posts are seeded from the public site data (made-up rates and details on real sites) so the map has jobs
// to show. In the real build, firms post these and they live in Postgres.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  TRADE_GROUPS, firmSlug, isLikelyHiring, isoDate, likelyTrades, payReputation, timeLeft, distanceMiles, matchesSearch, searchResults,
  type JobPost, type HireStage, type Parking, type PayRating, type SavedSearch, type Site, type PayReputation,
} from "@intrades/shared";
import { useSites } from "./sites";
import { update as updateDemo, type DemoState } from "./store";

/** The operative's side of a quick hire. The job is copied so the hire still shows if the post is taken down. */
export interface Hire {
  id: string;
  jobId: string;
  job: JobPost;
  stage: HireStage;
  appliedAt: string;
  offeredAt: string | null;
  acceptedAt: string | null;
  passIssuedAt: string | null;
}

/** Someone who applied to a firm's own post (made-up people in the demo). */
export interface Applicant {
  id: string;
  postId: string;
  name: string;
  trade: string;
  miles: number;
  cscs: string;
  booked: number;
  kept: number;
  firstDibs: boolean;
  stage: HireStage;
  at: string;
}

export interface JobsState {
  posted: JobPost[];
  searches: SavedSearch[];
  hires: Hire[];
  applicants: Applicant[];
  ratings: PayRating[];
}

const KEY = "intrades-jobs-v1";
const EMPTY: JobsState = { posted: [], searches: [], hires: [], applicants: [], ratings: [] };
let cache: JobsState | null = null;
const listeners = new Set<() => void>();

function read(): JobsState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try { cache = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { cache = EMPTY; }
  return cache!;
}

export function updateJobs(fn: (s: JobsState) => JobsState) {
  cache = fn(read());
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { console.warn("Could not save jobs", e); }
  listeners.forEach((l) => l());
}

export function resetJobs() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

export function useJobsState(): JobsState & { hydrated: boolean } {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => EMPTY);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return { ...s, hydrated };
}

export const newId = () => Math.random().toString(36).slice(2, 10);

/* ---------- Seeded job posts ---------- */

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

const GROUP_RATE: Record<string, number> = {
  "General and labour": 140, "Groundworks and civils": 185, "Roads and highways": 175, "Plant and lifting": 210,
  "Structure and envelope": 205, "Carpentry and joinery": 200, "Interiors and finishing": 190, "Mechanical and electrical": 220,
  "Fire safety and specialist": 195, "Supervision and management": 260, "Quality and safety": 250,
};
const rateFor = (trade: string) => GROUP_RATE[TRADE_GROUPS.find((g) => g.trades.includes(trade))?.group ?? ""] ?? 180;

function ticketsFor(trade: string, h: number): string[] {
  const t = ["CSCS"];
  if (/Electric|Fire alarm|Data|Cable/.test(trade)) t.push("ECS card");
  if (/operator|driver|Slinger|Crane/i.test(trade) && !/Traffic/.test(trade)) t.push("CPCS");
  if (/Scaffold/.test(trade)) t.push("CISRS scaffolding");
  if (/Road|Street|Utility|Traffic|Highway|Kerb|Tarmac/.test(trade)) t.push("Street works (NRSWA)");
  if (/MEWP|Cladder|Curtain|Rainscreen|Glazier|Steel erector/.test(trade)) t.push("IPAF");
  if (/Foreman|Supervisor/.test(trade)) t.push("SSSTS");
  if (/Site manager|Assistant site/.test(trade)) t.push("SMSTS");
  if (/Asbestos/.test(trade)) t.push("Asbestos awareness");
  if (h % 7 === 0) t.push("First aid at work");
  return t;
}

function parkingFor(site: Site, h: number): { parking: Parking; note: string; station: JobPost["station"] } {
  const london = /london/i.test(site.region);
  const city = london || /^(M|B|L|LS|G|EH|BS|NE|S|NG|CF)\d/.test(site.postcode);
  const station = city ? { name: "Nearest station", walkMinutes: 4 + (h % 12) } : h % 3 === 0 ? { name: "Nearest station", walkMinutes: 12 + (h % 15) } : null;
  if (london) {
    const parking: Parking = h % 3 === 0 ? "paid" : "none";
    return { parking, note: parking === "paid" ? "Car park about 5 minutes' walk, around £15 a day" : "No parking at the gate. Vans by arrangement only", station };
  }
  const options: Parking[] = ["on-site", "on-site", "street", "paid"];
  const parking = options[h % options.length];
  const note = { "on-site": "Compound parking for vans, first come first served", street: "Unrestricted street parking within 5 minutes' walk", paid: "Pay and display nearby", none: "" }[parking];
  return { parking, note, station };
}

/** Made-up job posts on real sites that are hiring, regenerated each day so start dates stay current. */
export function seedJobs(sites: Site[], now: Date = new Date()): JobPost[] {
  const out: JobPost[] = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const site of sites) {
    if (timeLeft(site, now).status === "finished") continue;
    const h = hash(site.id);
    const hiring = isLikelyHiring(site, now);
    if (!(hiring ? h % 3 === 0 : h % 11 === 0)) continue;
    const trades = likelyTrades(site);
    if (!trades.length) continue;
    const firm = (site.contractor || site.client).split(/\s*,\s*(?=[A-Z])/)[0].trim();
    const posts = h % 4 === 0 ? 2 : 1;
    for (let i = 0; i < posts; i++) {
      const hh = hash(`${site.id}:${i}`);
      const trade = trades[hh % trades.length];
      const shortNotice = hh % 5 === 0;
      const start = new Date(today.getTime() + (shortNotice ? 1 : 3 + (hh % 38)) * 86_400_000);
      const headcount = 1 + (hh % 4);
      const pk = parkingFor(site, hh);
      out.push({
        id: `seed-${site.id}-${i}`, firm, firmId: firmSlug(firm), siteId: site.id, site: site.name, postcode: site.postcode, lat: site.lat, lng: site.lng,
        trade, title: shortNotice ? `${headcount > 1 ? `${headcount} × ` : ""}${trade}, start tomorrow` : trade,
        dayRate: rateFor(trade) + ((hh >>> 3) % 7) * 10 - 20 + (shortNotice ? 20 : 0),
        startDate: isoDate(start), startTime: hh % 2 ? "07:00" : "07:30", weeks: shortNotice ? 1 + (hh % 3) : 2 + (hh % 20),
        headcount, filled: Math.min(headcount - 1, (hh >>> 5) % 2), tickets: ticketsFor(trade, hh), parking: pk.parking, parkingNote: pk.note, station: pk.station,
        shortNotice, postedAt: new Date(now.getTime() - (shortNotice ? (hh % 150) : 60 * (2 + (hh % 120))) * 60_000).toISOString(),
        note: shortNotice ? "Cover needed after a no-show. Paid weekly, CIS." : "Paid weekly by bank transfer. CIS or PAYE.",
      });
    }
  }
  return out;
}

/** Made-up pay ratings per firm so every firm on the map has a believable record. */
export function seedRatings(firmId: string, now: Date = new Date()): PayRating[] {
  const h = hash(firmId);
  const count = h % 13;
  const kind = h % 7; // 0: often late, 1-2: mixed, 3-6: good
  const out: PayRating[] = [];
  for (let i = 0; i < count; i++) {
    const r = hash(`${firmId}:${i}`) % 100;
    const paid: PayRating["paid"] = kind === 0 ? (r < 35 ? "on-time" : r < 70 ? "late" : r < 92 ? "very-late" : "not-paid")
      : kind <= 2 ? (r < 72 ? "on-time" : r < 95 ? "late" : "very-late")
      : r < 94 ? "on-time" : "late";
    out.push({ id: `seed-${firmId}-${i}`, firmId, paid, again: paid === "on-time" || (paid === "late" && r % 2 === 0), at: new Date(now.getTime() - (5 + ((r * 37) % 400)) * 86_400_000).toISOString(), verified: true });
  }
  return out;
}

let seeded: { day: string; jobs: JobPost[] } | null = null;
function seededToday(sites: Site[]): JobPost[] {
  const day = isoDate(new Date());
  if (!seeded || seeded.day !== day) seeded = { day, jobs: seedJobs(sites) };
  return seeded.jobs;
}

/** Every open job post: seeded ones on the public sites plus the ones firms posted in this browser. */
export function useJobs(): { jobs: JobPost[] | null; sites: Site[] | null } {
  const sites = useSites();
  const st = useJobsState();
  const jobs = useMemo(() => {
    if (!sites) return null;
    const base = seededToday(sites);
    const filled = new Map(st.hires.filter((h) => h.stage === "accepted" || h.stage === "pass").map((h) => [h.jobId, 1]));
    return [...st.posted, ...base].map((j) => (filled.has(j.id) ? { ...j, filled: Math.min(j.headcount, j.filled + 1) } : j));
  }, [sites, st.posted, st.hires]);
  return { jobs, sites };
}

/** A firm's pay record: seeded ratings plus any made in this browser. */
export function useReputation() {
  const { ratings } = useJobsState();
  return useCallback(
    (firmId: string): PayReputation => payReputation([...seedRatings(firmId), ...ratings.filter((r) => r.firmId === firmId)]),
    [ratings],
  );
}

/* ---------- Saved searches ---------- */

export function saveSearch(s: Omit<SavedSearch, "id" | "createdAt" | "seen">, jobs: JobPost[]) {
  // Matches that exist right now are not news: only later ones alert.
  const search: SavedSearch = { ...s, id: newId(), createdAt: new Date().toISOString(), seen: [] };
  search.seen = jobs.filter((j) => matchesSearch(j, search)).map((j) => j.id);
  updateJobs((st) => ({ ...st, searches: [search, ...st.searches] }));
}

export function markSearchSeen(id: string, ids: string[]) {
  updateJobs((st) => ({ ...st, searches: st.searches.map((x) => (x.id === id ? { ...x, seen: [...new Set([...x.seen, ...ids])] } : x)) }));
}

/** New matches across saved searches with alerts on, for the nav badge. */
export function useSearchAlerts() {
  const st = useJobsState();
  const { jobs } = useJobs();
  return useMemo(() => {
    if (!jobs) return { fresh: [] as JobPost[], bySearch: new Map<string, ReturnType<typeof searchResults>>() };
    const bySearch = new Map(st.searches.map((s) => [s.id, searchResults(jobs, s)]));
    const fresh = new Map<string, JobPost>();
    for (const s of st.searches) if (s.alerts) for (const j of bySearch.get(s.id)!.fresh) fresh.set(j.id, j);
    return { fresh: [...fresh.values()], bySearch };
  }, [jobs, st.searches]);
}

/* ---------- Quick hire ---------- */

/** The key the induction, timesheet and My work use for this job's site. */
export const siteKey = (job: JobPost) => job.siteId ?? `job-${job.id}`;

export function applyToJob(job: JobPost) {
  const hire: Hire = { id: newId(), jobId: job.id, job, stage: "applied", appliedAt: new Date().toISOString(), offeredAt: null, acceptedAt: null, passIssuedAt: null };
  updateJobs((st) => ({ ...st, hires: [hire, ...st.hires.filter((h) => h.jobId !== job.id)] }));
}

export function setHire(jobId: string, patch: Partial<Hire>) {
  updateJobs((st) => ({ ...st, hires: st.hires.map((h) => (h.jobId === jobId ? { ...h, ...patch } : h)) }));
}

/** Accepting puts the job in My work as an offered start, so the induction, gate pass and timesheet all pick it up. */
export function acceptOffer(hire: Hire, profileTrade: string) {
  const j = hire.job;
  setHire(hire.jobId, { stage: "accepted", acceptedAt: new Date().toISOString() });
  updateDemo((st) => ({
    ...st,
    applications: [{
      siteId: siteKey(j), site: j.site, contractor: j.firm, postcode: j.postcode, lat: j.lat, lng: j.lng, category: "building",
      trade: j.trade || profileTrade, appliedAt: hire.appliedAt, status: "offered" as const, startDate: j.startDate,
      shared: [`Hired through the job post "${j.title}" at £${j.dayRate} a day`],
    }, ...st.applications.filter((a) => a.siteId !== siteKey(j))],
  }));
}

export function heldTickets(s: DemoState): string[] {
  const p = s.profile;
  if (!p) return [];
  return [p.cscs?.number ? "CSCS" : "", p.ipaf?.palNumber ? "IPAF" : "", ...p.otherTickets.map((t) => t.name)].filter(Boolean);
}

/** Firms this operative has confirmed time with: confirmed history entries, logged shifts, and finished quick hires. */
export function workedFor(s: DemoState, hires: Hire[]): string[] {
  const names = [
    ...(s.profile?.history ?? []).filter((h) => h.confirmed || h.siteId).map((h) => h.contractor),
    ...s.shifts.filter((x) => x.clockOut).map((x) => x.contractor),
    ...hires.filter((h) => h.stage === "pass" && h.job.startDate <= isoDate(new Date())).map((h) => h.job.firm),
  ];
  return [...new Set(names.filter(Boolean).map((n) => firmSlug(n.split(/\s*,\s*(?=[A-Z])/)[0])))];
}

export function rateFirm(firmId: string, paid: PayRating["paid"], again: boolean) {
  updateJobs((st) => ({ ...st, ratings: [{ id: newId(), firmId, paid, again, at: new Date().toISOString(), verified: true }, ...st.ratings] }));
}

/* ---------- Firm side ---------- */

const FIRST = ["Kasia", "Tomasz", "Ade", "Liam", "Marek", "Jordan", "Sean", "Ravi", "Daniel", "Andrei", "Chloe", "Ollie", "Mo", "Gary", "Precious", "Callum"];
const LAST = ["Nowak", "Kowalski", "Adeyemi", "Murphy", "Popescu", "Hughes", "O'Brien", "Patel", "Evans", "Ionescu", "Walsh", "Brennan", "Hassan", "Clarke", "Mensah", "Reid"];

/** Made-up operatives around a post: who hears first about a short-notice job, and who applies. */
export function demoOperatives(job: Pick<JobPost, "id" | "trade" | "lat" | "lng">) {
  return Array.from({ length: 14 }, (_, i) => {
    const h = hash(`${job.id}:op:${i}`);
    const angle = (h % 360) * (Math.PI / 180);
    const miles = 0.5 + (h % 250) / 10;
    return {
      id: `op-${job.id}-${i}`, name: `${FIRST[h % FIRST.length]} ${LAST[(h >>> 4) % LAST.length]}`,
      trades: h % 5 === 0 ? ["General labourer"] : [job.trade],
      lat: job.lat + (miles / 69) * Math.sin(angle), lng: job.lng + (miles / (69 * Math.cos((job.lat * Math.PI) / 180))) * Math.cos(angle),
      available: h % 3 !== 0, cscs: ["Blue", "Gold", "Green"][(h >>> 2) % 3], booked: (h >>> 6) % 40, kept: 0,
    };
  }).map((o) => ({ ...o, kept: Math.max(0, o.booked - (hash(o.id) % 3 === 0 ? 1 + (hash(o.id) % 3) : 0)) }));
}

export function postJob(job: JobPost, applicants: Omit<Applicant, "id" | "postId" | "stage" | "at">[]) {
  updateJobs((st) => ({
    ...st,
    posted: [job, ...st.posted],
    applicants: [...applicants.map((a, i) => ({ ...a, id: newId(), postId: job.id, stage: "applied" as const, at: new Date(Date.now() + i * 60_000).toISOString() })), ...st.applicants],
  }));
}

export function setApplicant(id: string, stage: HireStage) {
  updateJobs((st) => ({ ...st, applicants: st.applicants.map((a) => (a.id === id ? { ...a, stage } : a)) }));
  if (stage === "pass" || stage === "accepted") {
    const a = read().applicants.find((x) => x.id === id);
    if (a && stage === "accepted") updateJobs((st) => ({ ...st, posted: st.posted.map((p) => (p.id === a.postId ? { ...p, filled: Math.min(p.headcount, p.filled + 1) } : p)) }));
  }
}

export function closePost(id: string) {
  updateJobs((st) => ({ ...st, posted: st.posted.filter((p) => p.id !== id), applicants: st.applicants.filter((a) => a.postId !== id) }));
}

export const nearest = (jobs: JobPost[], from: { lat: number; lng: number } | null) =>
  from ? [...jobs].map((j) => ({ ...j, miles: distanceMiles(from, j) })).sort((a, b) => a.miles - b.miles) : jobs.map((j) => ({ ...j, miles: null as number | null }));
