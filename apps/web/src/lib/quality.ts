"use client";

// Demo-only storage for the quality and safety hub: QR locations, inspection and test plans (ITPs) and their
// sign-offs, certificates, permits to work, incidents, audits, equipment and fire/first aid checks, toolbox talk
// signatures, the audit trail and the offline queue. Snags themselves live with the team's issues (team.ts) so
// inspection mode and the hub share one list. In the real build these are Postgres tables, synced to phones.
import { useSyncExternalStore } from "react";
import {
  enqueue, type AuditAnswer, type CheckGroup, type IncidentKind, type ItpSignoff, type ItpStep, type PermitTypeId, type Queued, type SiteLocation,
} from "@intrades/shared";
import { isoDay, newId } from "./firm";
import { updateTeam, type Issue, type TeamState } from "./team";

export type Lens = "operative" | "qc" | "hs" | "manager";

export interface Itp {
  id: string;
  siteId: string;
  name: string;
  company: string;
  steps: ItpStep[];
  locationIds: string[];
  /** Certificates needed before handover, such as test sheets or installer's certificates. */
  certs: string[];
}

export interface ItpSignoffRec extends ItpSignoff { id: string; itpId: string }

export interface CertRec { id: string; itpId: string; locationId: string; name: string; at: string; by: string }

export interface Permit {
  id: string;
  siteId: string;
  typeId: PermitTypeId;
  locationId: string;
  holder: string;
  company: string;
  task: string;
  from: string;
  to: string;
  issuedBy: string;
  checks: boolean[];
  closedAt: string | null;
  closedBy: string;
  suspended?: boolean;
  fireWatchUntil?: string | null;
}

export interface IncidentAction { id: string; text: string; owner: string; due: string; done: boolean }

export interface Incident {
  id: string;
  siteId: string;
  locationId: string;
  kind: IncidentKind;
  title: string;
  detail: string;
  at: string;
  reportedBy: string;
  anonymous: boolean;
  photo: string | null;
  injured: string;
  specifiedInjury: boolean;
  daysOff: number;
  status: "open" | "investigating" | "closed";
  rootCause: string;
  actions: IncidentAction[];
}

export interface AuditRec { id: string; siteId: string; templateId: string; by: string; at: string; answers: AuditAnswer[]; score: number; notes: string }

export interface Asset { id: string; siteId: string; typeId: string; name: string; ref: string; locationId: string; owner: string }

export interface CheckRec { id: string; assetId: string; at: string; by: string; result: "pass" | "fail"; note: string }

export interface Responder { id: string; siteId: string; name: string; role: "first-aider" | "fire-marshal"; certExpiry: string }

export interface HubEvent {
  id: string;
  at: string;
  by: string;
  siteId: string;
  locationId: string;
  /** What the event is about, so each item's own trail can be shown. */
  ref: string;
  area: "snag" | "itp" | "permit" | "incident" | "audit" | "check" | "talk" | "location" | "report";
  text: string;
  photo?: string | null;
  offline?: boolean;
}

export interface QualityState {
  seeded: boolean;
  locations: SiteLocation[];
  itps: Itp[];
  signoffs: ItpSignoffRec[];
  certs: CertRec[];
  permits: Permit[];
  incidents: Incident[];
  audits: AuditRec[];
  assets: Asset[];
  checks: CheckRec[];
  responders: Responder[];
  /** Toolbox talk id → names of the operatives who signed it. */
  talkSigns: Record<string, string[]>;
  events: HubEvent[];
  pending: Queued[];
}

/** Scored audits. Questions are grouped so the report shows where marks were lost. */
export const AUDIT_TEMPLATES: { id: string; name: string; kind: "H&S" | "Quality" | "Environmental"; sections: { title: string; questions: string[] }[] }[] = [
  { id: "hs-monthly", name: "Monthly H&S site audit", kind: "H&S", sections: [
    { title: "Management and paperwork", questions: ["Construction phase plan current and on site", "RAMS approved for every activity running today", "Inductions recorded for everyone signed in", "F10 notification displayed"] },
    { title: "Access and housekeeping", questions: ["Pedestrian routes segregated from plant", "Walkways and stairs clear", "Lighting adequate in work areas"] },
    { title: "Work at height", questions: ["Scaffolds tagged and inspected within 7 days", "Edge protection complete on open edges", "MEWP operators hold IPAF for the machine"] },
    { title: "Fire", questions: ["Fire points stocked and unobstructed", "Hot works permits in place and closed out", "Escape routes signed and lit"] },
    { title: "Health and welfare", questions: ["Dust controls in use when cutting", "Welfare clean, heated and stocked", "First aiders and kits as per the plan"] },
  ] },
  { id: "quality-monthly", name: "Monthly quality audit", kind: "Quality", sections: [
    { title: "Records", questions: ["ITPs issued for every live package", "Hold points signed before close-up", "Test certificates filed against locations"] },
    { title: "Workmanship", questions: ["Samples and benchmarks approved and on display", "Materials stored to manufacturer's guidance", "Fire stopping labelled and photographed"] },
    { title: "Snagging", questions: ["No snags older than 14 days", "Fixes evidenced with photos", "Subcontractors closing snags on time"] },
  ] },
  { id: "env-monthly", name: "Environmental audit", kind: "Environmental", sections: [
    { title: "Waste", questions: ["Skips segregated and labelled", "Waste transfer notes filed"] },
    { title: "Pollution", questions: ["Spill kits stocked by fuel stores", "Fuel stored in bunded tanks", "Wheel wash or road sweeping in place"] },
    { title: "Neighbours", questions: ["Working hours kept", "Noise and dust monitoring logged"] },
  ] },
];

export const auditQuestions = (id: string) => AUDIT_TEMPLATES.find((a) => a.id === id)?.sections.flatMap((s) => s.questions) ?? [];

/** Inspection and test plan templates per package. Hold points stop work until QC signs. */
export const ITP_TEMPLATES: { id: string; name: string; company: string; steps: Omit<ItpStep, "id">[]; certs: string[] }[] = [
  { id: "drylining", name: "Drylining and ceilings", company: "Apex Interiors (demo)", certs: ["Board manufacturer's installation certificate"], steps: [
    { text: "Setting out and head track checked against drawings", kind: "witness", by: "qc" },
    { text: "Studwork, pattresses and insulation complete", kind: "hold", by: "qc" },
    { text: "M&E first fix signed off before boarding (services inspection)", kind: "hold", by: "qc" },
    { text: "Boarding: correct board types and fixings", kind: "witness", by: "qc" },
    { text: "Tape and joint finish to Q-level spec", kind: "review", by: "subcontractor" },
  ] },
  { id: "fire-stopping", name: "Fire stopping", company: "Firewall Passive Protection (demo)", certs: ["Installer's third-party certificate (FIRAS or similar)", "Photo log for every penetration"], steps: [
    { text: "Product matches the fire strategy and test evidence", kind: "review", by: "qc" },
    { text: "Penetrations sealed both faces, labelled and photographed", kind: "hold", by: "qc" },
    { text: "Client's fire engineer witness sample", kind: "witness", by: "client" },
  ] },
  { id: "electrical", name: "Electrical installation", company: "Brightwire Electrical (demo)", certs: ["Electrical Installation Certificate (BS 7671)", "Fire alarm commissioning certificate"], steps: [
    { text: "Containment and first fix to drawings", kind: "hold", by: "qc" },
    { text: "Insulation resistance and continuity tests", kind: "witness", by: "qc" },
    { text: "Second fix and labelling", kind: "review", by: "subcontractor" },
  ] },
  { id: "plumbing", name: "Plumbing and heating", company: "ClearFlow Plumbing (demo)", certs: ["Pressure test certificate", "Water hygiene (chlorination) certificate"], steps: [
    { text: "Pipework first fix and supports", kind: "witness", by: "qc" },
    { text: "Pressure test witnessed before boxing in", kind: "hold", by: "qc" },
    { text: "Flushing and chlorination", kind: "review", by: "subcontractor" },
  ] },
];

const KEY = "intrades-quality-v1";
const EMPTY: QualityState = {
  seeded: false, locations: [], itps: [], signoffs: [], certs: [], permits: [], incidents: [], audits: [], assets: [], checks: [], responders: [], talkSigns: {}, events: [], pending: [],
};

let cache: QualityState | null = null;
const listeners = new Set<() => void>();

function read(): QualityState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  let s: QualityState;
  try {
    s = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    s = EMPTY;
  }
  if (!s.seeded) s = seed();
  cache = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* keep in memory */ }
  return cache;
}

export function updateQuality(fn: (s: QualityState) => QualityState) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Could not save (photos may be too large)", e);
  }
  listeners.forEach((l) => l());
}

export function resetQuality() {
  localStorage.removeItem(KEY);
  cache = null;
  linked = false;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useQuality(): QualityState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

// ---------- Offline ----------

const OFFLINE_KEY = "intrades-force-offline";

/** True when the phone has no signal, or the demo's "no signal" switch is on. */
export function isOffline(): boolean {
  if (typeof window === "undefined") return false;
  return !navigator.onLine || sessionStorage.getItem(OFFLINE_KEY) === "1";
}

export function setForceOffline(on: boolean) {
  if (on) sessionStorage.setItem(OFFLINE_KEY, "1");
  else sessionStorage.removeItem(OFFLINE_KEY);
  window.dispatchEvent(new Event(on ? "offline" : "online"));
}

/**
 * Records an action in the audit trail. With no signal it is also queued, and the banner shows it waiting
 * to sync. Every change in the hub goes through here, so the trail is complete.
 */
export function logEvent(e: Omit<HubEvent, "id" | "at" | "offline"> & { at?: string }) {
  const offline = isOffline();
  const ev: HubEvent = { ...e, id: newId(), at: e.at ?? new Date().toISOString(), offline };
  updateQuality((s) => ({ ...s, events: [...s.events, ev], pending: offline ? enqueue(s.pending, { id: ev.id, at: ev.at, text: ev.text }) : s.pending }));
}

export function clearPending() {
  updateQuality((s) => ({ ...s, pending: [] }));
}

// ---------- Snags shared with the team's issue list ----------

export const ME = "__me__";

/** The operative an issue is assigned to, with the demo placeholder swapped for whoever is viewing. */
export function assigneeName(i: Issue, me: string): string {
  return i.assignee === ME ? me : i.assignee ?? "";
}

export function closedAtOf(i: Issue): string | null {
  return i.closedAt ?? (i.state === "closed" ? [...i.history].reverse().find((h) => /closed/i.test(h.text))?.at ?? null : null);
}

/** Changes an issue's state, adds to its own history and to the hub's audit trail. */
export function moveIssue(i: Issue, state: Issue["state"], by: string, text: string, photo: string | null = null) {
  const at = new Date().toISOString();
  updateTeam((s) => ({
    ...s,
    issues: s.issues.map((x) => (x.id === i.id ? {
      ...x, state, closedAt: state === "closed" ? at : null, fixPhoto: state === "fixed" && photo ? photo : state === "open" ? null : x.fixPhoto,
      history: [...x.history, { at, by, text, photo, offline: isOffline() }],
    } : x)),
  }));
  logEvent({ by, siteId: i.siteId, locationId: i.locationId ?? "", ref: i.id, area: "snag", text: `${text}: ${i.title}`, photo });
}

export function raiseIssue(fields: Omit<Issue, "id" | "raisedAt" | "history" | "state">, photoNote = "Raised") {
  const at = new Date().toISOString();
  const issue: Issue = { ...fields, id: newId(), raisedAt: at, state: "open", history: [{ at, by: fields.raisedBy, text: photoNote, photo: fields.photo, offline: isOffline() }] };
  updateTeam((s) => ({ ...s, issues: [...s.issues, issue] }));
  logEvent({ by: fields.raisedBy, siteId: fields.siteId, locationId: fields.locationId ?? "", ref: issue.id, area: "snag", text: `Raised ${fields.category === "safety" ? "safety issue" : "snag"}: ${fields.title}`, photo: fields.photo });
  return issue;
}

/** Ties the inspection-mode demo issues to QR locations and adds a few for operatives. Runs once. */
let linked = false;
export function linkTeamIssues(t: TeamState) {
  if (linked || t.issues.some((i) => i.locationId)) return;
  linked = true;
  const map: [RegExp, string][] = [[/riser 2/i, "st0-c3-r2"], [/east elevation/i, "st0-scaf-e"], [/level 2 corridor/i, "st0-c2-cor"], [/flat 3\.04/i, "st0-c3-f04"], [/level 4 stair/i, "st0-c4-cor"], [/hall extension/i, "st1-ext-n"]];
  const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));
  const extra: Issue[] = [
    { id: newId(), siteId: "st0", title: "Pattress missing behind TV point", location: "Flat 4.02, living room", locationId: "st0-c4-f02", company: "Apex Interiors (demo)", assignee: ME, severity: "medium", due: inDays(1), state: "open", photo: null, raisedBy: "Owen Price", raisedAt: ago(1), source: "qr", category: "quality", history: [{ at: ago(1), by: "Owen Price", text: "Raised at QR Flat 4.02" }] },
    { id: newId(), siteId: "st0", title: "Ceiling board cracked by downlight cut-out", location: "Level 3 corridor", locationId: "st0-c3-cor", company: "Apex Interiors (demo)", assignee: ME, severity: "low", due: inDays(3), state: "open", photo: null, raisedBy: "Imran Siddiqui", raisedAt: ago(2), source: "qr", category: "quality", history: [{ at: ago(2), by: "Imran Siddiqui", text: "Raised at QR Level 3 corridor" }] },
    { id: newId(), siteId: "st0", title: "Trailing 110V lead across stair landing", location: "Level 4 stair core", locationId: "st0-c4-cor", company: "Brightwire Electrical (demo)", severity: "medium", due: inDays(0), state: "open", photo: null, raisedBy: "Gareth Lloyd", raisedAt: ago(0), source: "qr", category: "safety", history: [{ at: ago(0), by: "Gareth Lloyd", text: "Raised at QR Level 4 stair core" }] },
    { id: newId(), siteId: "st0", title: "Door frame out of plumb", location: "Flat 2.01, entrance", locationId: "st0-c2-f01", company: "Apex Interiors (demo)", severity: "low", due: inDays(-1), state: "closed", closedAt: ago(10), photo: null, raisedBy: "Owen Price", raisedAt: ago(18), source: "qr", category: "quality", history: [{ at: ago(18), by: "Owen Price", text: "Raised" }, { at: ago(12), by: "Apex Interiors (demo)", text: "Marked fixed" }, { at: ago(10), by: "Owen Price", text: "Checked and closed" }] },
    { id: newId(), siteId: "st0", title: "Silicone missing round shower tray", location: "Flat 2.02, bathroom", locationId: "st0-c2-f02", company: "ClearFlow Plumbing (demo)", severity: "medium", due: inDays(-8), state: "closed", closedAt: ago(16), photo: null, raisedBy: "Owen Price", raisedAt: ago(25), source: "inspection", category: "quality", history: [{ at: ago(25), by: "Owen Price", text: "Raised" }, { at: ago(17), by: "ClearFlow Plumbing (demo)", text: "Marked fixed" }, { at: ago(16), by: "Owen Price", text: "Checked and closed" }] },
    { id: newId(), siteId: "st0", title: "Socket faceplate loose", location: "Flat 2.03, kitchen", locationId: "st0-c2-f03", company: "Brightwire Electrical (demo)", severity: "low", due: inDays(-20), state: "closed", closedAt: ago(30), photo: null, raisedBy: "Owen Price", raisedAt: ago(34), source: "inspection", category: "quality", history: [{ at: ago(34), by: "Owen Price", text: "Raised" }, { at: ago(31), by: "Brightwire Electrical (demo)", text: "Marked fixed" }, { at: ago(30), by: "Owen Price", text: "Checked and closed" }] },
  ];
  updateTeam((s) => s.issues.some((i) => i.locationId) ? s : ({
    ...s,
    issues: [
      ...s.issues.map((i) => {
        const hit = map.find(([re]) => re.test(i.location));
        return { ...i, locationId: hit?.[1] ?? i.locationId, category: i.category ?? (/scaffold|cable|escape|edge|excavation|offcuts/i.test(i.title) ? "safety" : "quality") as Issue["category"] };
      }),
      ...extra,
    ],
  }));
}

// ---------- Demo seed ----------

function seed(): QualityState {
  const now = Date.now();
  const ago = (days: number, hour = 9) => { const d = new Date(now - days * 86_400_000); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
  // Permits are seeded around the time the demo is opened, so there are always some live ones to see.
  const rel = (hours: number) => { const d = new Date(now + hours * 3_600_000); d.setMinutes(Math.round(d.getMinutes() / 15) * 15, 0, 0); return d.toISOString(); };
  const inDays = (n: number) => isoDay(new Date(now + n * 86_400_000));

  const L: SiteLocation[] = [];
  const add = (id: string, siteId: string, parentId: string | null, name: string, kind: SiteLocation["kind"]) => L.push({ id, siteId, parentId, name, kind });
  add("st0-c", "st0", null, "Block C", "block");
  add("st0-c0", "st0", "st0-c", "Ground floor", "level");
  add("st0-c0-ent", "st0", "st0-c0", "Main entrance and lobby", "room");
  add("st0-c0-plant", "st0", "st0-c0", "Plant room", "room");
  for (let lv = 1; lv <= 5; lv++) {
    add(`st0-c${lv}`, "st0", "st0-c", `Level ${lv}`, "level");
    add(`st0-c${lv}-cor`, "st0", `st0-c${lv}`, `Level ${lv} corridor and stair core`, "zone");
    add(`st0-c${lv}-r1`, "st0", `st0-c${lv}`, "Riser 1", "room");
    add(`st0-c${lv}-r2`, "st0", `st0-c${lv}`, "Riser 2", "room");
    for (let f = 1; f <= 4; f++) add(`st0-c${lv}-f0${f}`, "st0", `st0-c${lv}`, `Flat ${lv}.0${f}`, "room");
  }
  add("st0-c-roof", "st0", "st0-c", "Roof", "level");
  add("st0-ext", "st0", null, "Outside", "area");
  add("st0-scaf-e", "st0", "st0-ext", "Scaffold, east elevation", "area");
  add("st0-scaf-w", "st0", "st0-ext", "Scaffold, west elevation", "area");
  add("st0-compound", "st0", "st0-ext", "Site compound and welfare", "area");
  add("st0-gate1", "st0", "st0-ext", "Gate 1 and loading bay", "area");
  add("st1-hall", "st1", null, "Hall extension", "block");
  add("st1-ext-n", "st1", "st1-hall", "North side excavation", "zone");
  add("st1-beams", "st1", "st1-hall", "Ground beams and slab", "zone");
  add("st1-boundary", "st1", null, "School boundary and pupil route", "area");
  add("st1-compound", "st1", null, "Site compound and welfare", "area");

  const itps: Itp[] = ITP_TEMPLATES.map((tp) => ({
    id: `itp-${tp.id}`, siteId: "st0", name: tp.name, company: tp.company, certs: tp.certs,
    steps: tp.steps.map((s, i) => ({ ...s, id: `${tp.id}-${i}` })),
    locationIds: [2, 3, 4, 5].map((lv) => `st0-c${lv}`),
  }));
  const so = (itpId: string, stepId: string, locationId: string, daysAgo: number, result: ItpSignoff["result"] = "accepted", note = ""): ItpSignoffRec => ({ id: newId(), itpId, stepId, locationId, by: "Owen Price", at: ago(daysAgo, 11), result, note });
  const signoffs: ItpSignoffRec[] = [
    // Level 2: drylining complete, fire stopping and electrics done: ready for handover except one cert
    ...["drylining-0", "drylining-1", "drylining-2", "drylining-3", "drylining-4"].map((s, i) => so("itp-drylining", s, "st0-c2", 40 - i * 4)),
    ...["fire-stopping-0", "fire-stopping-1", "fire-stopping-2"].map((s, i) => so("itp-fire-stopping", s, "st0-c2", 30 - i * 3)),
    ...["electrical-0", "electrical-1", "electrical-2"].map((s, i) => so("itp-electrical", s, "st0-c2", 28 - i * 4)),
    ...["plumbing-0", "plumbing-1", "plumbing-2"].map((s, i) => so("itp-plumbing", s, "st0-c2", 27 - i * 4)),
    // Level 3: studwork accepted, services hold point rejected once (fire stopping missing), electrics first fix accepted
    so("itp-drylining", "drylining-0", "st0-c3", 14), so("itp-drylining", "drylining-1", "st0-c3", 9),
    so("itp-drylining", "drylining-2", "st0-c3", 6, "rejected", "Riser 2 fire stopping missing, see snag"),
    so("itp-electrical", "electrical-0", "st0-c3", 10), so("itp-plumbing", "plumbing-0", "st0-c3", 11),
    so("itp-fire-stopping", "fire-stopping-0", "st0-c3", 12),
    // Level 4: setting out only
    so("itp-drylining", "drylining-0", "st0-c4", 4),
  ];
  const certs: CertRec[] = [
    { id: newId(), itpId: "itp-drylining", locationId: "st0-c2", name: "Board manufacturer's installation certificate", at: ago(20), by: "Apex Interiors (demo)" },
    { id: newId(), itpId: "itp-fire-stopping", locationId: "st0-c2", name: "Installer's third-party certificate (FIRAS or similar)", at: ago(21), by: "Firewall Passive Protection (demo)" },
    { id: newId(), itpId: "itp-fire-stopping", locationId: "st0-c2", name: "Photo log for every penetration", at: ago(21), by: "Firewall Passive Protection (demo)" },
    { id: newId(), itpId: "itp-electrical", locationId: "st0-c2", name: "Electrical Installation Certificate (BS 7671)", at: ago(15), by: "Brightwire Electrical (demo)" },
    { id: newId(), itpId: "itp-plumbing", locationId: "st0-c2", name: "Pressure test certificate", at: ago(18), by: "ClearFlow Plumbing (demo)" },
    { id: newId(), itpId: "itp-plumbing", locationId: "st0-c2", name: "Water hygiene (chlorination) certificate", at: ago(16), by: "ClearFlow Plumbing (demo)" },
  ];

  const permits: Permit[] = [
    { id: newId(), siteId: "st0", typeId: "hot-works", locationId: "st0-c0-plant", holder: "Marcus Reid", company: "ClearFlow Plumbing (demo)", task: "Brazing copper pipework to the plant room manifold", from: rel(-2), to: rel(4), issuedBy: "Lucy Chen", checks: [true, true, true, true, true, true], closedAt: null, closedBy: "" },
    { id: newId(), siteId: "st0", typeId: "height", locationId: "st0-scaf-e", holder: "Sean Doyle", company: "Northway Scaffolding (demo)", task: "Adapting lift 4 handrails and toe boards", from: rel(-3), to: rel(3), issuedBy: "Rachel Okoro", checks: [true, true, true, true, true, true], closedAt: null, closedBy: "" },
    { id: newId(), siteId: "st0", typeId: "electrical-isolation", locationId: "st0-c2-cor", holder: "Piotr Nowak", company: "Brightwire Electrical (demo)", task: "Isolate DB-2B to make safe the exposed termination", from: rel(-2), to: rel(0.5), issuedBy: "Lucy Chen", checks: [true, true, true, true, true], closedAt: null, closedBy: "" },
    { id: newId(), siteId: "st1", typeId: "excavation", locationId: "st1-ext-n", holder: "Kwame Mensah", company: "Thames Groundworks (demo)", task: "Dig for the new drainage run to manhole 3", from: rel(-5), to: rel(-0.25), issuedBy: "David Mensah", checks: [true, true, true, true, true, true], closedAt: null, closedBy: "" },
    { id: newId(), siteId: "st0", typeId: "hot-works", locationId: "st0-c-roof", holder: "Ryan Clarke", company: "Roofline (demo)", task: "Torch-on felt to the roof plant upstand", from: ago(1, 8), to: ago(1, 15), issuedBy: "Lucy Chen", checks: [true, true, true, true, true, true], closedAt: ago(1, 15), closedBy: "Lucy Chen", fireWatchUntil: ago(1, 16) },
    { id: newId(), siteId: "st0", typeId: "lifting", locationId: "st0-gate1", holder: "Callum Hughes", company: "Direct", task: "Crane lift of window pallets to Level 4 and 5", from: ago(2, 10), to: ago(2, 14), issuedBy: "Steve Collins", checks: [true, true, true, true, true], closedAt: ago(2, 14), closedBy: "Steve Collins" },
  ];

  const incidents: Incident[] = [
    { id: newId(), siteId: "st0", locationId: "st0-c4-cor", kind: "near-miss", title: "Offcut of board dropped from Level 4 stair void", detail: "A 300mm offcut fell from Level 4 into the stair void and landed near an operative on Level 3. No one hurt.", at: ago(3, 10), reportedBy: "Anonymous", anonymous: true, photo: null, injured: "", specifiedInjury: false, daysOff: 0, status: "investigating", rootCause: "No toe board on the temporary void protection", actions: [{ id: newId(), text: "Fit toe boards to all stair void barriers", owner: "Paddy Byrne", due: inDays(-1), done: true }, { id: newId(), text: "Toolbox talk on housekeeping near voids", owner: "Lucy Chen", due: inDays(2), done: false }] },
    { id: newId(), siteId: "st0", locationId: "st0-c2-f03", kind: "first-aid", title: "Cut to hand from a metal stud", detail: "Small cut to the left palm while cutting stud, cleaned and dressed by first aider.", at: ago(6, 14), reportedBy: "Rachel Okoro", anonymous: false, photo: null, injured: "Dryliner, Apex Interiors (demo)", specifiedInjury: false, daysOff: 0, status: "closed", rootCause: "Cut-resistant gloves not worn", actions: [{ id: newId(), text: "Reissue cut level C gloves to the drylining gang", owner: "Apex Interiors (demo)", due: inDays(-4), done: true }] },
    { id: newId(), siteId: "st0", locationId: "st0-gate1", kind: "unsafe-act", title: "Delivery driver walked into the crane exclusion zone", detail: "Driver left the cab during a lift. Banksman stopped the lift.", at: ago(9, 11), reportedBy: "Steve Collins", anonymous: false, photo: null, injured: "", specifiedInjury: false, daysOff: 0, status: "closed", rootCause: "Driver not briefed at the gate", actions: [{ id: newId(), text: "Gate briefing card for every delivery driver", owner: "Steve Collins", due: inDays(-6), done: true }] },
    { id: newId(), siteId: "st0", locationId: "st0-c-roof", kind: "accident", title: "Twisted ankle stepping off roof access ladder", detail: "Roofer twisted their ankle stepping onto an uneven board at the top of the ladder. Went home, off work 5 days.", at: ago(16, 9), reportedBy: "Rachel Okoro", anonymous: false, photo: null, injured: "Roofer, Roofline (demo)", specifiedInjury: false, daysOff: 5, status: "closed", rootCause: "Loose landing board at the ladder head", actions: [{ id: newId(), text: "Replace and fix landing boards, add to scaffold inspection", owner: "Northway Scaffolding (demo)", due: inDays(-14), done: true }] },
    { id: newId(), siteId: "st1", locationId: "st1-boundary", kind: "unsafe-condition", title: "Gap in Heras fencing by the pupil drop-off", detail: "One panel clip missing, fence could be pushed open from the school side.", at: ago(1, 8), reportedBy: "David Mensah", anonymous: false, photo: null, injured: "", specifiedInjury: false, daysOff: 0, status: "open", rootCause: "", actions: [{ id: newId(), text: "Replace clips and add a sandbag foot to each panel", owner: "Thames Groundworks (demo)", due: inDays(0), done: false }] },
  ];

  const audits: AuditRec[] = [];
  const auditScores: [string, string, number, number, string][] = [["st0", "hs-monthly", 85, 88, "Lucy Chen"], ["st0", "hs-monthly", 55, 76, "Lucy Chen"], ["st0", "hs-monthly", 25, 82, "Gareth Lloyd"], ["st0", "quality-monthly", 40, 71, "Owen Price"], ["st0", "quality-monthly", 12, 79, "Owen Price"], ["st1", "hs-monthly", 20, 94, "Lucy Chen"], ["st0", "env-monthly", 30, 90, "Lucy Chen"]];
  for (const [siteId, templateId, daysAgo, target, by] of auditScores) {
    const qs = auditQuestions(templateId);
    const noCount = Math.round(qs.length * (1 - target / 100));
    const step = qs.length / Math.max(1, noCount);
    const misses = new Set(Array.from({ length: noCount }, (_, k) => Math.min(qs.length - 1, Math.floor(k * step + 1))));
    const answers: AuditAnswer[] = qs.map((_, i) => (misses.has(i) ? "no" : "yes"));
    const counted = answers.filter((a) => a !== "na");
    audits.push({ id: newId(), siteId, templateId, by, at: ago(daysAgo, 10), answers, score: Math.round((counted.filter((a) => a === "yes").length / counted.length) * 100), notes: "" });
  }

  const asset = (siteId: string, typeId: string, name: string, ref: string, locationId: string, owner: string): Asset => ({ id: newId(), siteId, typeId, name, ref, locationId, owner });
  const assets: Asset[] = [
    asset("st0", "scaffold", "Scaffold, east elevation", "SC-E-01", "st0-scaf-e", "Northway Scaffolding (demo)"),
    asset("st0", "scaffold", "Scaffold, west elevation", "SC-W-01", "st0-scaf-w", "Northway Scaffolding (demo)"),
    asset("st0", "hoist", "Passenger and goods hoist", "HO-01", "st0-ext", "Direct"),
    asset("st0", "crane", "Tower crane TC1", "TC-01", "st0-ext", "Direct"),
    asset("st0", "mewp", "Scissor lift 19ft", "MW-07", "st0-c0", "Apex Interiors (demo)"),
    asset("st0", "harness", "Harnesses, set of 6", "HR-01..06", "st0-compound", "Northway Scaffolding (demo)"),
    asset("st0", "lifting-accessory", "Chain slings and shackles", "LA-12", "st0-gate1", "Direct"),
    asset("st0", "pat", "110V tools, drylining gang", "PAT-APX", "st0-compound", "Apex Interiors (demo)"),
    asset("st0", "ladder", "Stepladders, Level 3 store", "LD-3", "st0-c3", "Direct"),
    asset("st0", "fire-alarm", "Wireless site fire alarm", "FA-01", "st0-c", "Direct"),
    asset("st0", "extinguisher", "Fire point FP2, Level 2", "FP-2", "st0-c2-cor", "Direct"),
    asset("st0", "extinguisher", "Fire point FP3, Level 3", "FP-3", "st0-c3-cor", "Direct"),
    asset("st0", "extinguisher", "Fire point FP4, Level 4", "FP-4", "st0-c4-cor", "Direct"),
    asset("st0", "emergency-light", "Temporary emergency lighting, stair core", "EL-01", "st0-c", "Brightwire Electrical (demo)"),
    asset("st0", "escape-route", "Escape routes and signs", "ER", "st0-c", "Direct"),
    asset("st0", "first-aid-kit", "First aid kit, site office", "FAK-1", "st0-compound", "Direct"),
    asset("st0", "first-aid-kit", "First aid kit, Level 3 welfare point", "FAK-3", "st0-c3-cor", "Direct"),
    asset("st0", "eyewash", "Eyewash station, cutting area", "EW-1", "st0-compound", "Direct"),
    asset("st0", "defib", "Defibrillator, site office", "AED-1", "st0-compound", "Direct"),
    asset("st1", "excavation", "North side drainage dig", "EX-1", "st1-ext-n", "Thames Groundworks (demo)"),
    asset("st1", "plant", "8 tonne excavator", "PL-14", "st1-hall", "Thames Groundworks (demo)"),
    asset("st1", "fire-alarm", "Wireless site fire alarm", "FA-11", "st1-compound", "Direct"),
    asset("st1", "first-aid-kit", "First aid kit, site cabin", "FAK-11", "st1-compound", "Direct"),
  ];
  // Days since the last check for each asset above: some overdue, some due soon, most fine.
  const lastDays = [8, 3, 40, 200, 175, 60, 120, 50, 2, 6, 33, 12, 20, 25, 0, 14, 29, 10, 3, 1, 2, 9, 31];
  const checks: CheckRec[] = assets.map((a, i) => ({ id: newId(), assetId: a.id, at: ago(lastDays[i] ?? 5, 8), by: a.owner === "Direct" ? "Rachel Okoro" : a.owner, result: "pass", note: "" }));

  const responders: Responder[] = [
    { id: newId(), siteId: "st0", name: "Rachel Okoro", role: "first-aider", certExpiry: inDays(410) },
    { id: newId(), siteId: "st0", name: "Paddy Byrne", role: "first-aider", certExpiry: inDays(25) },
    { id: newId(), siteId: "st0", name: "Steve Collins", role: "fire-marshal", certExpiry: inDays(300) },
    { id: newId(), siteId: "st0", name: "Imran Siddiqui", role: "fire-marshal", certExpiry: inDays(-10) },
    { id: newId(), siteId: "st1", name: "David Mensah", role: "first-aider", certExpiry: inDays(200) },
    { id: newId(), siteId: "st1", name: "David Mensah", role: "fire-marshal", certExpiry: inDays(200) },
  ];

  const ev = (at: string, by: string, siteId: string, locationId: string, area: HubEvent["area"], text: string): HubEvent => ({ id: newId(), at, by, siteId, locationId, ref: "", area, text });
  const events: HubEvent[] = [
    ev(ago(9, 11), "Owen Price", "st0", "st0-c3", "itp", "Accepted hold point: Studwork, pattresses and insulation complete (Level 3)"),
    ev(ago(6, 11), "Owen Price", "st0", "st0-c3", "itp", "Rejected hold point: M&E first fix signed off before boarding (Level 3)"),
    ev(ago(3, 10), "Anonymous", "st0", "st0-c4-cor", "incident", "Reported near miss: Offcut of board dropped from Level 4 stair void"),
    ev(ago(1, 15), "Lucy Chen", "st0", "st0-c-roof", "permit", "Closed hot works permit after fire watch"),
    ev(rel(-2), "Lucy Chen", "st0", "st0-c0-plant", "permit", "Issued hot works permit to Marcus Reid"),
    ev(rel(-3), "Rachel Okoro", "st0", "st0-scaf-e", "permit", "Issued working at height permit to Sean Doyle"),
  ];

  return { seeded: true, locations: L, itps, signoffs, certs, permits, incidents, audits, assets, checks, responders, talkSigns: {}, events, pending: [] };
}

export const GROUP_LABEL: Record<CheckGroup, string> = { equipment: "Equipment", fire: "Fire", "first-aid": "First aid" };
