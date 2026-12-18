"use client";

// Demo-only storage for subcontractor and principal contractor tools: crew, job offers, compliance packs,
// managed sites, check-ins, fire roll calls. Kept apart from the worker profile (store.ts) and seeded with
// made-up demo people so the screens have something to show. In the real build this is Postgres tables.
import { useSyncExternalStore } from "react";

export interface CrewTicket { name: string; expiry: string }

export interface CrewMember {
  id: string;
  name: string;
  trade: string;
  phone: string;
  homePostcode: string;
  lat: number;
  lng: number;
  /** free: available now. free-from: busy until `freeFrom`. on-site: working at `site` with no end date given. */
  status: "free" | "free-from" | "on-site";
  site: string;
  freeFrom: string;
  cscsCard: string;
  tickets: CrewTicket[];
  dayRate: number;
}

export interface OfferReply { workerId: string; status: "sent" | "accepted" | "declined"; at: string }

export interface JobOffer {
  id: string;
  site: string;
  postcode: string;
  trade: string;
  start: string;
  weeks: number;
  dayRate: number;
  note: string;
  sentAt: string;
  replies: OfferReply[];
}

export type DocKind = "rams" | "public-liability" | "employers-liability" | "hs-policy" | "accreditation" | "other";

export const DOC_KINDS: { kind: DocKind; label: string; hint: string; required: boolean; expires: boolean }[] = [
  { kind: "rams", label: "RAMS", hint: "Risk assessment and method statement for your trade", required: true, expires: false },
  { kind: "public-liability", label: "Public liability insurance", hint: "Certificate showing the cover amount", required: true, expires: true },
  { kind: "employers-liability", label: "Employers' liability insurance", hint: "Required by law if you employ anyone", required: true, expires: true },
  { kind: "hs-policy", label: "Health and safety policy", hint: "Signed and dated policy statement", required: true, expires: false },
  { kind: "accreditation", label: "Accreditation", hint: "CHAS, SafeContractor, Constructionline or SMAS", required: false, expires: true },
  { kind: "other", label: "Other document", hint: "Anything else firms ask for", required: false, expires: false },
];

export interface PackDoc {
  id: string;
  kind: DocKind;
  title: string;
  fileName: string;
  fileSize: number;
  /** Small images and PDFs only, so the demo can open them; larger files keep just their name. */
  dataUrl: string | null;
  expiry: string;
  note: string;
  uploadedAt: string;
}

export interface PackShare { id: string; contractor: string; site: string; sharedAt: string }

export interface ManagedSite {
  id: string;
  name: string;
  postcode: string;
  lat: number;
  lng: number;
  client: string;
  startDate: string;
  endDate: string;
  trades: { trade: string; needed: number }[];
}

export interface SiteWorker {
  id: string;
  siteId: string;
  name: string;
  trade: string;
  company: string;
  homePostcode: string;
  lat: number;
  lng: number;
  apprentice: boolean;
  newEntrant: boolean;
  startedOn: string;
  daysWorked: number;
  phone: string;
}

export interface CheckIn { id: string; siteId: string; workerId: string; inAt: string; outAt: string | null }

export interface RollCall { id: string; siteId: string; startedAt: string; endedAt: string | null; onSite: string[]; safe: string[] }

export interface ReceivedPack {
  id: string;
  company: string;
  trade: string;
  contact: string;
  sharedAt: string;
  docs: { kind: DocKind; title: string; expiry: string }[];
  workers: { name: string; trade: string; tickets: CrewTicket[] }[];
}

export interface FirmState {
  seeded: boolean;
  checkInDay: string;
  crew: CrewMember[];
  offers: JobOffer[];
  pack: { company: string; docs: PackDoc[]; shares: PackShare[] };
  sites: ManagedSite[];
  workers: SiteWorker[];
  checkIns: CheckIn[];
  rollCalls: RollCall[];
  received: ReceivedPack[];
}

const KEY = "intrades-firm-v1";
const EMPTY: FirmState = {
  seeded: false, checkInDay: "", crew: [], offers: [], pack: { company: "", docs: [], shares: [] },
  sites: [], workers: [], checkIns: [], rollCalls: [], received: [],
};

let cache: FirmState | null = null;
const listeners = new Set<() => void>();

function read(): FirmState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  let s: FirmState;
  try {
    s = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    s = EMPTY;
  }
  if (!s.seeded) s = seed();
  s = moveDemoSite(s);
  if (s.checkInDay !== isoDay(new Date())) s = { ...s, checkInDay: isoDay(new Date()), checkIns: todaysCheckIns(s.workers), rollCalls: s.rollCalls };
  cache = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full storage: keep it in memory */ }
  return cache;
}

/** The live demo site everyone can be put on through "View as": a made-up housing block in Canary Wharf. */
export const DEMO_SITE = { name: "Dockside Quarter, Block C (Canary Wharf)", postcode: "E14 9SH", lat: 51.5027, lng: -0.0153, client: "Dockside Quarter Homes (demo)" };

/** Older demo data called the first site "Canal Wharf homes": move it to Canary Wharf. */
function moveDemoSite(s: FirmState): FirmState {
  const st0 = s.sites.find((x) => x.id === "st0");
  if (!st0 || st0.name === DEMO_SITE.name) return s;
  const old = st0.name;
  return {
    ...s,
    sites: s.sites.map((x) => (x.id === "st0" ? { ...x, ...DEMO_SITE } : x)),
    offers: s.offers.map((o) => (o.site === old ? { ...o, site: DEMO_SITE.name, postcode: DEMO_SITE.postcode } : o)),
    crew: s.crew.map((c) => (c.site.startsWith("Canal Wharf") ? { ...c, site: "Dockside Quarter, Canary Wharf" } : c)),
  };
}

export function updateFirm(fn: (s: FirmState) => FirmState) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Could not save (files may be too large)", e);
  }
  listeners.forEach((l) => l());
}

export function resetFirm() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useFirm(): FirmState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));

// ---------- Demo seed: made-up people and firms, real London-area postcode districts ----------

/** Rough centre of each postcode district, enough for distances in the demo. */
const AREAS: { pc: string; lat: number; lng: number }[] = [
  { pc: "E14 9", lat: 51.5, lng: -0.018 }, { pc: "E6 2", lat: 51.531, lng: 0.054 }, { pc: "E3 4", lat: 51.527, lng: -0.025 },
  { pc: "SE15 5", lat: 51.471, lng: -0.065 }, { pc: "SE8 3", lat: 51.479, lng: -0.028 }, { pc: "SE10 0", lat: 51.483, lng: 0.005 },
  { pc: "N17 6", lat: 51.597, lng: -0.07 }, { pc: "N15 4", lat: 51.582, lng: -0.083 }, { pc: "N9 0", lat: 51.626, lng: -0.058 },
  { pc: "E17 7", lat: 51.585, lng: -0.02 }, { pc: "IG1 2", lat: 51.559, lng: 0.07 }, { pc: "RM8 1", lat: 51.553, lng: 0.128 },
  { pc: "DA1 2", lat: 51.445, lng: 0.214 }, { pc: "CR0 2", lat: 51.373, lng: -0.1 }, { pc: "W3 7", lat: 51.509, lng: -0.27 },
  { pc: "HA0 4", lat: 51.553, lng: -0.3 }, { pc: "EN3 7", lat: 51.664, lng: -0.034 }, { pc: "BR1 3", lat: 51.408, lng: 0.017 },
  { pc: "LU1 3", lat: 51.878, lng: -0.42 }, { pc: "CM1 1", lat: 51.735, lng: 0.47 }, { pc: "ME4 4", lat: 51.385, lng: 0.52 },
  { pc: "RG1 1", lat: 51.455, lng: -0.97 }, { pc: "SS1 2", lat: 51.538, lng: 0.714 }, { pc: "MK9 2", lat: 52.04, lng: -0.76 },
];

const FIRST = ["James", "Mohammed", "Daniel", "Tomasz", "Kwame", "Liam", "Andrei", "Connor", "Marcus", "Piotr", "Sean", "Ade", "Ryan", "Bogdan", "Callum", "Jamal", "Nathan", "Vasile", "Harry", "Oluwaseun", "Jordan", "Mateusz", "Kieran", "Ionut", "Aisha", "Sophie", "Grace", "Precious", "Ellie", "Darius", "Shane", "Femi", "Lewis", "Rafael", "Kofi", "Jake"];
const LAST = ["Walsh", "Khan", "Murphy", "Nowak", "Mensah", "O'Brien", "Popescu", "Reid", "Campbell", "Kowalski", "Doyle", "Adeyemi", "Clarke", "Ionescu", "Hughes", "Ali", "Brennan", "Lungu", "Barker", "Okafor", "Price", "Wisniewski", "Gallagher", "Dumitru", "Hussain", "Taylor", "Osei", "Bennett", "Patel", "Silva"];

/** Small deterministic random generator so the demo looks the same every time. */
function rng(seedNum: number) {
  let a = seedNum;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seed(): FirmState {
  const r = rng(42);
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const used = new Set<string>();
  const name = () => {
    for (;;) { const n = `${pick(FIRST)} ${pick(LAST)}`; if (!used.has(n)) { used.add(n); return n; } }
  };
  const phone = () => `07${Math.floor(100 + r() * 899)} ${Math.floor(100000 + r() * 899999)}`;
  const area = (localBias: number) => (r() < localBias ? AREAS[Math.floor(r() * 18)] : AREAS[18 + Math.floor(r() * 6)]);

  // Subcontractor's crew (an interiors and groundworks firm)
  const crewSpec: [string, CrewMember["status"], number, string[]][] = [
    ["Dryliner", "free", 0, ["CSCS", "PASMA"]], ["Dryliner", "on-site", 0, ["CSCS"]], ["Dryliner", "free-from", 9, ["CSCS", "Working at height"]],
    ["Ceiling fixer", "free", 0, ["CSCS", "PASMA", "IPAF"]], ["Taper and jointer", "free", 0, ["CSCS"]], ["Plasterer", "free-from", 4, ["CSCS"]],
    ["Groundworker", "on-site", 0, ["CSCS", "CPCS dumper"]], ["Groundworker", "free", 0, ["CSCS", "Street works (NRSWA)"]], ["General labourer", "free", 0, ["CSCS", "First aid at work"]],
    ["General labourer", "free-from", 15, ["CSCS"]], ["Carpenter", "on-site", 0, ["CSCS", "Abrasive wheels"]], ["Partition installer", "free", 0, ["CSCS", "PASMA"]],
  ];
  const ticketExpiry = [-6, 12, 25, 41, 55, 180, 300, 420, 520, 640, 700, 900];
  const crew: CrewMember[] = crewSpec.map(([trade, status, free, tix], i) => {
    const a = AREAS[i % 18];
    return {
      id: `cw${i}`, name: name(), trade, phone: phone(), homePostcode: `${a.pc}${"ABDEFGHJ"[i % 8]}${"PQRSTUWX"[(i * 3) % 8]}`,
      lat: a.lat + (r() - 0.5) * 0.02, lng: a.lng + (r() - 0.5) * 0.03,
      status, site: status === "on-site" ? pick(["Dockside Quarter, Canary Wharf", "Northfield Primary extension", "Brent Cross Phase 4"]) : "", freeFrom: status === "free-from" ? inDays(free) : "",
      cscsCard: trade === "General labourer" ? "Green (Labourer)" : "Blue (Skilled worker)",
      tickets: tix.map((t, j) => ({ name: t === "CSCS" ? "CSCS card" : t, expiry: inDays(ticketExpiry[(i * 5 + j * 7) % ticketExpiry.length]) })),
      dayRate: trade === "General labourer" ? 140 + Math.round(r() * 3) * 10 : 190 + Math.round(r() * 6) * 10,
    };
  });

  const offers: JobOffer[] = [{
    id: "of0", site: DEMO_SITE.name, postcode: DEMO_SITE.postcode, trade: "Dryliner", start: inDays(-10), weeks: 6, dayRate: 220,
    note: "Metal stud and board on levels 3 to 5. 7:30 start, parking on site.", sentAt: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    replies: [{ workerId: "cw1", status: "accepted", at: new Date(Date.now() - 11 * 86_400_000).toISOString() }, { workerId: "cw2", status: "declined", at: new Date(Date.now() - 11 * 86_400_000).toISOString() }],
  }];

  // Principal contractor's sites (made up for the demo)
  const sites: ManagedSite[] = [
    {
      id: "st0", ...DEMO_SITE,
      startDate: inDays(-210), endDate: inDays(480),
      trades: [["Dryliner", 6], ["Electrician", 4], ["Plumber", 3], ["Bricklayer", 4], ["Scaffolder", 2], ["Carpenter", 3], ["General labourer", 5], ["Fire stopping installer", 2], ["Gateman / Banksman", 1], ["Site manager", 1]].map(([trade, needed]) => ({ trade: trade as string, needed: needed as number })),
    },
    {
      id: "st1", name: "Northfield Primary extension", postcode: "N17 6AA", lat: 51.5975, lng: -0.0705, client: "London Borough of Haringey (demo)",
      startDate: inDays(-75), endDate: inDays(260),
      trades: [["Groundworker", 4], ["Bricklayer", 3], ["Steel fixer", 2], ["Plant operator", 1], ["General labourer", 3], ["Carpenter", 2], ["Site manager", 1]].map(([trade, needed]) => ({ trade: trade as string, needed: needed as number })),
    },
  ];
  const companies0 = ["Direct", "Apex Interiors (demo)", "Brightwire Electrical (demo)", "ClearFlow Plumbing (demo)", "Keystone Brickwork (demo)", "Northway Scaffolding (demo)", "Firewall Passive Protection (demo)"];
  const byTrade0: Record<string, string> = { Dryliner: companies0[1], Electrician: companies0[2], Plumber: companies0[3], Bricklayer: companies0[4], Scaffolder: companies0[5], "Fire stopping installer": companies0[6] };
  const companies1: Record<string, string> = { Groundworker: "Thames Groundworks (demo)", "Steel fixer": "Thames Groundworks (demo)", "Plant operator": "Thames Groundworks (demo)", Bricklayer: "Keystone Brickwork (demo)" };
  const workers: SiteWorker[] = [];
  const addWorkers = (site: ManagedSite, roster: [string, number][], companyFor: (t: string) => string, localBias: number) => {
    for (const [trade, n] of roster) {
      for (let k = 0; k < n; k++) {
        const a = area(localBias);
        const started = Math.min(Math.round(r() * 150), -daysFrom0(site.startDate));
        workers.push({
          id: `w${workers.length}`, siteId: site.id, name: name(), trade, company: companyFor(trade), homePostcode: `${a.pc}${"ABDEFGHJ"[workers.length % 8]}${"NPQRSTUW"[(workers.length * 5) % 8]}`,
          lat: a.lat + (r() - 0.5) * 0.02, lng: a.lng + (r() - 0.5) * 0.03, apprentice: r() < 0.14 && trade !== "Site manager", newEntrant: r() < 0.1,
          startedOn: inDays(-started), daysWorked: Math.max(3, Math.round(started * (5 / 7) * (0.7 + r() * 0.3))), phone: phone(),
        });
      }
    }
  };
  addWorkers(sites[0], [["Dryliner", 5], ["Electrician", 4], ["Plumber", 2], ["Bricklayer", 4], ["Scaffolder", 2], ["Carpenter", 3], ["General labourer", 6], ["Gateman / Banksman", 1], ["Site manager", 1], ["Painter and decorator", 2]], (t) => byTrade0[t] ?? "Direct", 0.72);
  addWorkers(sites[1], [["Groundworker", 4], ["Bricklayer", 2], ["Steel fixer", 2], ["General labourer", 3], ["Carpenter", 1], ["Site manager", 1]], (t) => companies1[t] ?? "Direct", 0.6);

  const received: ReceivedPack[] = [
    { id: "rp0", company: "Apex Interiors (demo)", trade: "Drylining and ceilings", contact: "Dean Fletcher", sharedAt: inDays(-40), docs: [{ kind: "rams", title: "RAMS: metal stud partitions and MF ceilings", expiry: "" }, { kind: "public-liability", title: "Public liability £10m", expiry: inDays(210) }, { kind: "employers-liability", title: "Employers' liability £10m", expiry: inDays(210) }, { kind: "hs-policy", title: "H&S policy 2026", expiry: "" }, { kind: "accreditation", title: "CHAS Elite", expiry: inDays(130) }], workers: [] },
    { id: "rp1", company: "Brightwire Electrical (demo)", trade: "Electrical", contact: "Sana Iqbal", sharedAt: inDays(-38), docs: [{ kind: "rams", title: "RAMS: first and second fix electrics", expiry: "" }, { kind: "public-liability", title: "Public liability £5m", expiry: inDays(22) }, { kind: "employers-liability", title: "Employers' liability £10m", expiry: inDays(22) }, { kind: "hs-policy", title: "H&S policy", expiry: "" }, { kind: "accreditation", title: "NICEIC Approved Contractor", expiry: inDays(300) }], workers: [] },
    { id: "rp2", company: "Northway Scaffolding (demo)", trade: "Scaffolding", contact: "Gary Holt", sharedAt: inDays(-95), docs: [{ kind: "rams", title: "RAMS: tube and fitting scaffold, TG20 compliant", expiry: "" }, { kind: "public-liability", title: "Public liability £10m", expiry: inDays(-4) }, { kind: "employers-liability", title: "Employers' liability £10m", expiry: inDays(160) }, { kind: "hs-policy", title: "H&S policy", expiry: "" }], workers: [] },
    { id: "rp3", company: "Firewall Passive Protection (demo)", trade: "Fire stopping", contact: "Leah Moran", sharedAt: inDays(-20), docs: [{ kind: "public-liability", title: "Public liability £5m", expiry: inDays(330) }, { kind: "employers-liability", title: "Employers' liability £10m", expiry: inDays(330) }, { kind: "accreditation", title: "FIRAS certified", expiry: inDays(250) }], workers: [] },
  ];
  for (const p of received) {
    p.workers = workers.filter((w) => w.company === p.company).map((w, i) => ({
      name: w.name, trade: w.trade, tickets: [{ name: "CSCS card", expiry: inDays([400, 35, 700, -3, 260, 520][i % 6]) }],
    }));
  }

  return {
    seeded: true, checkInDay: "", crew, offers,
    pack: {
      company: "", shares: [],
      docs: [
        { id: "pd0", kind: "public-liability", title: "Public liability £5m", fileName: "PL-certificate-2026.pdf", fileSize: 182_000, dataUrl: null, expiry: inDays(48), note: "", uploadedAt: inDays(-317) },
        { id: "pd1", kind: "hs-policy", title: "Health and safety policy 2026", fileName: "HS-policy-signed.pdf", fileSize: 96_000, dataUrl: null, expiry: "", note: "", uploadedAt: inDays(-60) },
      ],
    },
    sites, workers, checkIns: [], rollCalls: [], received,
  };
}

function daysFrom0(date: string) {
  return Math.round((new Date(date + "T00:00:00").getTime() - new Date(isoDay(new Date()) + "T00:00:00").getTime()) / 86_400_000);
}

/** Demo: about nine in ten of each site's people check in between 06:45 and 08:15; a couple leave after lunch. */
export function todaysCheckIns(workers: SiteWorker[]): CheckIn[] {
  const r = rng(Number(isoDay(new Date()).replaceAll("-", "")));
  const day = new Date();
  const at = (mins: number) => { const d = new Date(day); d.setHours(0, mins, 0, 0); return d.toISOString(); };
  const now = Date.now();
  const out: CheckIn[] = [];
  for (const w of workers) {
    if (r() > 0.9) continue;
    const inAt = at(6 * 60 + 45 + Math.floor(r() * 90));
    if (Date.parse(inAt) > now) continue;
    const leaves = r() < 0.07 ? at(12 * 60 + 30 + Math.floor(r() * 60)) : null;
    out.push({ id: newId(), siteId: w.siteId, workerId: w.id, inAt, outAt: leaves && Date.parse(leaves) < now ? leaves : null });
  }
  return out;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

export function downloadText(fileName: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export const csvRow = (cells: (string | number)[]) => cells.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replaceAll('"', '""')}"` : String(c))).join(",");
