"use client";

// Demo-only networking data: other members, companies, connections, messages, site Q&A and endorsements.
// Kept apart from the account store (store.ts) and saved in this browser's localStorage.
// In the real build this becomes Supabase tables with the same shape; the rules live in @intrades/shared.
import { useSyncExternalStore } from "react";
import { networkAccess, outreachLeft, neighbours, type Graph, type MemberRole, type SiteStint, type Endorsement } from "@intrades/shared";
import { activeRole, type DemoState } from "./store";

export const ME = "me";

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  headline: string; // main trade or job title
  companyId?: string;
  trades: string[];
  postcode: string;
  area: string;
  premium: boolean;
  cscsVerified: boolean;
  availableNow: boolean;
  ownTransport: boolean;
  years: number;
  history: SiteStint[];
}

export interface Role {
  id: string;
  title: string;
  trade: string;
  rate: string;
  start: string;
  /** Index into the company's live sites, so roles sit on real sites from the map data. */
  siteIndex: number;
}

export interface Company {
  id: string;
  name: string;
  kind: "main-contractor" | "subcontractor";
  about: string;
  hq: string;
  /** Names used in contract notices, to find the company's live sites. */
  match: string[];
  contactId: string; // member who answers messages
  roles: Role[];
}

export interface Message { from: string; text: string; at: string }
export interface Request { id: string; who: string; note: string; at: string }
export interface Intro { id: string; via: string; to: string; note: string; at: string; status: "asked" | "forwarded" | "accepted" }
export interface Answer { by: string; text: string; at: string; demo?: boolean }
export interface Question { id: string; by: string; text: string; at: string; answers: Answer[] }

export interface NetworkState {
  /** People you're connected with. Connections between other members are in SEED_GRAPH. */
  connections: string[];
  sent: Request[];
  incoming: Request[];
  dismissed: string[];
  threads: Record<string, Message[]>;
  unread: string[];
  /** Who you started outreach with outside your connections, and when (firms' monthly limit). */
  outreach: { to: string; at: string }[];
  intros: Intro[];
  qa: Record<string, Question[]>;
  endorsements: Endorsement[];
  following: string[];
  views: { who: string; at: string }[];
}

// ---------- Demo members ----------
// Histories overlap the three real sites in the profile's example history (store.ts demoHistory),
// so "worked on site with you" suggestions appear as soon as that history is shown.
const CAV = { site: "Disrepair and Complex Works", postcode: "W6 9JU", contractor: "Cavendish Construction" };
const BEACON = { site: "DEOP Beacon Barracks Design and Build", postcode: "ST18 0AQ", contractor: "Lendlease Construction (Europe) Limited" };
const FOSS = { site: "NEA CDF Lot 2 Foss Basin", postcode: "LS11 9AT", contractor: "BAM Nuttall Ltd" };

const m = (x: Partial<Member> & Pick<Member, "id" | "name" | "role" | "headline" | "postcode" | "area">): Member => ({
  trades: [x.headline], premium: false, cscsVerified: true, availableNow: false, ownTransport: true, years: 8, history: [], ...x,
});

export const MEMBERS: Member[] = [
  m({ id: "darren", name: "Darren Okafor", role: "main-contractor", headline: "Site manager", companyId: "cavendish", postcode: "W6 9JU", area: "Hammersmith", years: 17, trades: ["Site manager", "SMSTS"], history: [{ ...CAV, trade: "Site manager", from: "2025-11-03", to: "2026-09-25" }] }),
  m({ id: "kasia", name: "Kasia Nowak", role: "tradesperson", headline: "Electrician", postcode: "W12 7RJ", area: "Shepherd's Bush", years: 9, trades: ["Electrician", "Fire alarm engineer", "Data / Comms installer"], availableNow: true, history: [{ ...CAV, trade: "Electrician", from: "2026-04-06", to: "2026-06-26" }] }),
  m({ id: "marcus", name: "Marcus Bell", role: "tradesperson", headline: "Plumber", postcode: "W4 1LB", area: "Chiswick", premium: true, years: 12, trades: ["Plumber", "Heating engineer"], history: [{ ...CAV, trade: "Plumber", from: "2026-05-11", to: "2026-07-31" }] }),
  m({ id: "liam", name: "Liam Murphy", role: "tradesperson", headline: "Groundworker", postcode: "ST17 4AA", area: "Stafford", years: 6, trades: ["Groundworker", "Pipe layer", "Dumper driver"], history: [{ ...BEACON, trade: "Groundworker", from: "2025-10-06", to: "2026-01-30" }] }),
  m({ id: "priya", name: "Priya Shah", role: "main-contractor", headline: "Site manager", companyId: "bam", postcode: "LS11 5DL", area: "Leeds", years: 14, trades: ["Site manager", "Site engineer"], history: [{ ...FOSS, trade: "Site manager", from: "2026-07-01", to: "2027-03-31" }] }),
  m({ id: "tomasz", name: "Tomasz Wiśniewski", role: "tradesperson", headline: "Steel fixer", postcode: "LS9 8AA", area: "Leeds", years: 11, trades: ["Steel fixer", "Formworker / Shuttering carpenter"], availableNow: true, history: [{ ...FOSS, trade: "Steel fixer", from: "2026-09-07", to: "2026-11-20" }] }),
  m({ id: "sophie", name: "Sophie Turner", role: "contractor", headline: "Contracts manager", companyId: "schofield", postcode: "SK8 2AA", area: "Stockport", years: 15, trades: ["Project manager", "Quantity surveyor"] }),
  m({ id: "jamal", name: "Jamal Ahmed", role: "tradesperson", headline: "Scaffolder", postcode: "E14 5AB", area: "Canary Wharf", years: 7, trades: ["Scaffolder"], availableNow: true }),
  m({ id: "ewan", name: "Ewan Fraser", role: "tradesperson", headline: "Bricklayer", postcode: "SE15 4QF", area: "Peckham", premium: true, years: 20, trades: ["Bricklayer", "Stonemason", "Blocklayer"] }),
  m({ id: "grace", name: "Grace Adeyemi", role: "main-contractor", headline: "Quantity surveyor", companyId: "willmott", postcode: "LS1 4AP", area: "Leeds", years: 10, trades: ["Quantity surveyor"] }),
  m({ id: "ryan", name: "Ryan Hughes", role: "tradesperson", headline: "Excavator operator", postcode: "WF1 2AA", area: "Wakefield", premium: true, years: 13, trades: ["Excavator operator", "Plant operator", "Roller operator"], availableNow: true }),
  m({ id: "ana", name: "Ana Costa", role: "tradesperson", headline: "Site cleaner", postcode: "W3 6AA", area: "Acton", years: 5, trades: ["Site cleaner", "Builders' cleaner"], ownTransport: false, cscsVerified: false }),
  m({ id: "ben", name: "Ben Clarke", role: "main-contractor", headline: "Foreman", companyId: "kier", postcode: "LS10 1AA", area: "Leeds", years: 18, trades: ["Foreman", "Supervisor"] }),
  m({ id: "oliver", name: "Oliver Grant", role: "tradesperson", headline: "Carpenter", postcode: "W5 2AA", area: "Ealing", years: 9, trades: ["Carpenter", "First fix carpenter", "Second fix carpenter"] }),
  m({ id: "hannah", name: "Hannah Price", role: "main-contractor", headline: "Project manager", companyId: "lendlease", postcode: "ST16 2AA", area: "Stafford", years: 12, trades: ["Project manager"], history: [{ ...BEACON, trade: "Project manager", from: "2025-06-02", to: "2026-06-30" }] }),
  m({ id: "dan", name: "Dan Whitfield", role: "contractor", headline: "Director", companyId: "galliford", postcode: "M1 1AE", area: "Manchester", years: 22, trades: ["Project manager", "Site manager"] }),
  m({ id: "nadia", name: "Nadia Rahman", role: "tradesperson", headline: "QC inspector", postcode: "E15 2AA", area: "Stratford", years: 11, trades: ["QC inspector", "Quality manager", "Fire safety inspector"], availableNow: true }),
  m({ id: "gareth", name: "Gareth Lloyd", role: "tradesperson", headline: "Health and safety advisor", postcode: "SE1 7AA", area: "Waterloo", premium: true, years: 16, trades: ["Health and safety advisor", "Health and safety manager", "Temporary works coordinator"] }),
];

/** Who's connected with whom among the demo members (not including you). */
export const SEED_GRAPH: Graph = {
  kasia: ["jamal", "marcus", "darren"],
  darren: ["ewan", "ana", "marcus"],
  liam: ["sophie", "hannah"],
  priya: ["grace", "ben", "tomasz"],
  tomasz: ["ryan"],
  marcus: ["oliver"],
  sophie: ["dan"],
};

export const COMPANIES: Company[] = [
  { id: "cavendish", name: "Cavendish Construction", kind: "main-contractor", hq: "London", match: ["Cavendish Construction"], contactId: "darren",
    about: "Repairs, refurbishment and complex works for London councils and housing associations.",
    roles: [
      { id: "cav-1", title: "Electrician, void refurbs", trade: "Electrician", rate: "£220/day", start: "January 2027", siteIndex: 0 },
      { id: "cav-2", title: "Multi-trade operative", trade: "Handyperson", rate: "£180/day", start: "Now", siteIndex: 0 },
    ] },
  { id: "bam", name: "BAM Nuttall", kind: "main-contractor", hq: "Camberley", match: ["BAM Nuttall"], contactId: "priya",
    about: "Civil engineering: flood defences, rail, roads and marine works across the UK.",
    roles: [
      { id: "bam-1", title: "Steel fixer, flood wall", trade: "Steel fixer", rate: "£230/day", start: "February 2027", siteIndex: 0 },
      { id: "bam-2", title: "Excavator operator (CPCS A59)", trade: "Excavator operator", rate: "£240/day", start: "Now", siteIndex: 1 },
      { id: "bam-3", title: "Gateman / banksman", trade: "Gateman / Banksman", rate: "£150/day", start: "Now", siteIndex: 2 },
    ] },
  { id: "kier", name: "Kier", kind: "main-contractor", hq: "Bedford", match: ["Kier Construction", "Kier Graham"], contactId: "ben",
    about: "Construction and infrastructure for public sector clients, including defence and education.",
    roles: [{ id: "kier-1", title: "Dryliner, school extension", trade: "Dryliner", rate: "£200/day", start: "March 2027", siteIndex: 0 }] },
  { id: "willmott", name: "Willmott Dixon", kind: "main-contractor", hq: "Letchworth", match: ["Willmott Dixon"], contactId: "grace",
    about: "Builds and refurbishes schools, homes and public buildings.",
    roles: [
      { id: "wd-1", title: "Bricklayer gang", trade: "Bricklayer", rate: "£250/day", start: "January 2027", siteIndex: 0 },
      { id: "wd-2", title: "Site cleaner", trade: "Site cleaner", rate: "£13.50/hour", start: "Now", siteIndex: 1 },
    ] },
  { id: "lendlease", name: "Lendlease", kind: "main-contractor", hq: "London", match: ["Lendlease"], contactId: "hannah",
    about: "Design and build for defence, regeneration and large mixed-use schemes.",
    roles: [] },
  { id: "galliford", name: "Galliford Try", kind: "main-contractor", hq: "Uxbridge", match: ["Galliford Try"], contactId: "dan",
    about: "Building and highways contractor for public and regulated clients.",
    roles: [{ id: "gt-1", title: "Traffic management operative", trade: "Traffic management operative", rate: "£170/day", start: "Now", siteIndex: 0 }] },
  { id: "schofield", name: "Schofield Groundworks", kind: "subcontractor", hq: "Stockport", match: ["Schofield Groundworks"], contactId: "sophie",
    about: "Groundworks, drainage and civils subcontractor for housing and public works in the North West.",
    roles: [
      { id: "sg-1", title: "Groundworker", trade: "Groundworker", rate: "£190/day", start: "Now", siteIndex: 0 },
      { id: "sg-2", title: "Pipe layer", trade: "Pipe layer", rate: "£200/day", start: "January 2027", siteIndex: 1 },
    ] },
];

export const member = (id: string) => MEMBERS.find((x) => x.id === id);
export const company = (id: string) => COMPANIES.find((x) => x.id === id);

// ---------- State ----------
const KEY = "intrades-network-v1";
const now = () => new Date().toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

function seed(): NetworkState {
  return {
    connections: [],
    sent: [],
    incoming: [
      { id: "r1", who: "kasia", note: "Good working with you at Cavendish, let's keep in touch.", at: daysAgo(1) },
      { id: "r2", who: "liam", note: "", at: daysAgo(3) },
    ],
    dismissed: [],
    threads: {},
    unread: [],
    outreach: [],
    intros: [],
    qa: {},
    endorsements: [],
    following: [],
    views: [
      { who: "darren", at: daysAgo(0.2) },
      { who: "sophie", at: daysAgo(1.5) },
      { who: "priya", at: daysAgo(2) },
      { who: "dan", at: daysAgo(4) },
      { who: "oliver", at: daysAgo(6) },
    ],
  };
}

let cache: NetworkState | null = null;
const listeners = new Set<() => void>();
const EMPTY = seed();

function read(): NetworkState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...seed(), ...JSON.parse(raw) } : seed();
  } catch {
    cache = seed();
  }
  return cache!;
}

function write(fn: (s: NetworkState) => NetworkState) {
  cache = fn(read());
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { console.warn("Could not save network", e); }
  listeners.forEach((l) => l());
}

export function resetNetwork() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useNetwork(): NetworkState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** The whole graph, including you. */
export function graphOf(n: NetworkState): Graph {
  return { ...SEED_GRAPH, [ME]: n.connections };
}

export const isConnected = (n: NetworkState, id: string) => n.connections.includes(id);
export const isPending = (n: NetworkState, id: string) => n.sent.some((r) => r.who === id);

// ---------- Premium limits ----------
const thisMonth = () => new Date().toISOString().slice(0, 7);
export function outreachUsed(n: NetworkState): number {
  return new Set(n.outreach.filter((o) => o.at.startsWith(thisMonth())).map((o) => o.to)).size;
}
export function accessFor(s: DemoState) {
  return networkAccess(activeRole(s), s.plan.tier === "premium");
}
/** Whether you can start outreach with this person now. Talking to your connections never counts. */
export function canReach(s: DemoState, n: NetworkState, id: string): { ok: boolean; remaining: number | null; counts: boolean } {
  const counts = !isConnected(n, id) && !n.outreach.some((o) => o.to === id && o.at.startsWith(thisMonth())) && !(n.threads[id]?.length);
  const left = outreachLeft(accessFor(s), outreachUsed(n));
  return { ok: !counts || left.allowed, remaining: left.remaining, counts };
}
const recordOutreach = (s: NetworkState, id: string): NetworkState =>
  isConnected(s, id) || s.threads[id]?.length ? s : { ...s, outreach: [...s.outreach, { to: id, at: now() }] };

// ---------- Actions ----------
// Demo: other members respond on their own after a short pause, so the flows can be tried alone.
const later = (ms: number, fn: () => void) => typeof window !== "undefined" && window.setTimeout(fn, ms);

function connect(s: NetworkState, id: string): NetworkState {
  if (s.connections.includes(id)) return s;
  return { ...s, connections: [...s.connections, id], sent: s.sent.filter((r) => r.who !== id), incoming: s.incoming.filter((r) => r.who !== id) };
}

/** Demo: a new connection who worked with you endorses your main trade. */
function thankYouEndorsement(s: NetworkState, id: string, myMainTrade: string, sharedWithMe: boolean): NetworkState {
  if (!sharedWithMe || !myMainTrade || s.endorsements.some((e) => e.from === id && e.to === ME)) return s;
  return { ...s, endorsements: [...s.endorsements, { from: id, to: ME, skill: myMainTrade }] };
}

export function acceptRequest(id: string, myMainTrade: string, sharedWithMe: boolean) {
  write((s) => connect(s, id));
  later(2500, () => write((s) => thankYouEndorsement(s, id, myMainTrade, sharedWithMe)));
}

export function ignoreRequest(id: string) {
  write((s) => ({ ...s, incoming: s.incoming.filter((r) => r.who !== id), dismissed: [...s.dismissed, id] }));
}

export function sendRequest(id: string, note: string, myMainTrade: string, sharedWithMe: boolean) {
  write((s) => recordOutreach({ ...s, sent: [...s.sent, { id: crypto.randomUUID(), who: id, note, at: now() }] }, id));
  later(3000, () => {
    write((s) => connect(s, id));
    later(1500, () => write((s) => thankYouEndorsement(s, id, myMainTrade, sharedWithMe)));
  });
}

export function dismissSuggestion(id: string) {
  write((s) => ({ ...s, dismissed: [...s.dismissed, id] }));
}

function demoReply(id: string, text: string): string {
  const who = member(id);
  const first = who?.name.split(" ")[0] ?? "";
  if (/\bpark/i.test(text)) return "There's a small compound for vans, otherwise street parking. Get in before 7 if you can.";
  if (/what time|start time|day start|hours/i.test(text)) return "We start at 7:30, finish 5. Induction is first thing on day one.";
  if (/\b(welfare|toilets?|drying)\b/i.test(text)) return "Full welfare cabin on site: toilets, drying room, kettle and microwave.";
  if (/\b(canteen|food|van|shop)\b/i.test(text)) return "No canteen, but a butty van comes round at 10 and there's a shop five minutes' walk away.";
  if (/role|job|work|available/i.test(text) && who?.companyId) return `Thanks for getting in touch. Send me your availability and I'll check with the team. (${first}, demo reply)`;
  return `Thanks, good to hear from you. (${first}, demo reply)`;
}

export function sendMessage(id: string, text: string) {
  write((s) => {
    const s2 = recordOutreach(s, id);
    return { ...s2, threads: { ...s2.threads, [id]: [...(s2.threads[id] ?? []), { from: ME, text, at: now() }] } };
  });
  later(2500, () => write((s) => ({
    ...s,
    threads: { ...s.threads, [id]: [...(s.threads[id] ?? []), { from: id, text: demoReply(id, text), at: now() }] },
    unread: s.unread.includes(id) ? s.unread : [...s.unread, id],
  })));
}

export function markRead(id: string) {
  const s = read();
  if (s.unread.includes(id)) write((st) => ({ ...st, unread: st.unread.filter((x) => x !== id) }));
}

export function askIntro(to: string, via: string, note: string) {
  const id = crypto.randomUUID();
  write((s) => ({ ...s, intros: [...s.intros, { id, via, to, note, at: now(), status: "asked" }] }));
  later(3000, () => write((s) => ({ ...s, intros: s.intros.map((i) => (i.id === id ? { ...i, status: "forwarded" } : i)) })));
  later(6000, () => write((s) => {
    const viaName = member(via)?.name.split(" ")[0] ?? "";
    const s2 = connect({ ...s, intros: s.intros.map((i) => (i.id === id ? { ...i, status: "accepted" } : i)) }, to);
    const hello = { from: to, text: `Hi, ${viaName} introduced us. Happy to connect. (demo reply)`, at: now() };
    return { ...s2, threads: { ...s2.threads, [to]: [...(s2.threads[to] ?? []), hello] }, unread: [...s2.unread.filter((x) => x !== to), to] };
  }));
}

export function endorse(to: string, skill: string) {
  write((s) => (s.endorsements.some((e) => e.from === ME && e.to === to && e.skill === skill)
    ? { ...s, endorsements: s.endorsements.filter((e) => !(e.from === ME && e.to === to && e.skill === skill)) }
    : { ...s, endorsements: [...s.endorsements, { from: ME, to, skill }] }));
}

export function toggleFollow(companyId: string) {
  write((s) => ({ ...s, following: s.following.includes(companyId) ? s.following.filter((x) => x !== companyId) : [...s.following, companyId] }));
}

export function askQuestion(siteId: string, text: string, contactId: string | null) {
  const id = crypto.randomUUID();
  write((s) => ({ ...s, qa: { ...s.qa, [siteId]: [...(s.qa[siteId] ?? []), { id, by: ME, text, at: now(), answers: [] }] } }));
  later(4000, () => write((s) => ({
    ...s,
    qa: { ...s.qa, [siteId]: (s.qa[siteId] ?? []).map((q) => (q.id === id
      ? { ...q, answers: [...q.answers, { by: contactId ?? "site-team", text: demoReply(contactId ?? "", text).replace(/ \(.*demo reply\)$/, ""), at: now(), demo: true }] }
      : q)) },
  })));
}

export function answerQuestion(siteId: string, questionId: string, text: string) {
  write((s) => ({
    ...s,
    qa: { ...s.qa, [siteId]: (s.qa[siteId] ?? []).map((q) => (q.id === questionId ? { ...q, answers: [...q.answers, { by: ME, text, at: now() }] } : q)) },
  }));
}

export function connectionsOf(id: string, n: NetworkState): string[] {
  return [...neighbours(graphOf(n), id)];
}

export function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function viewsThisWeek(n: NetworkState) {
  return n.views.filter((v) => Date.now() - Date.parse(v.at) < 7 * 864e5);
}
