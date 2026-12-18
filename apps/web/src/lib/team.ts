"use client";

// Demo-only storage for a principal contractor's team: staff seats, site visitors (freelance QC and H&S),
// the site diary, inspections and snags, ticket spot-checks, deliveries, toolbox talks and briefings.
// Seeded with made-up people for the demo sites in firm.ts. In the real build these are Postgres tables,
// and each staff member signs in with their own work email.
import { useSyncExternalStore } from "react";
import { newId, isoDay } from "./firm";

export interface StaffSeat {
  id: string;
  name: string;
  email: string;
  roleId: string; // STAFF_ROLES id
  siteIds: string[];
  status: "invited" | "active";
  invitedAt: string;
  /** Foremen: the trade of the gang they run. */
  gangTrade: string;
}

/** Someone from outside the company with access to some sites for a while, such as a freelance QC inspector. */
export interface Visitor {
  id: string;
  name: string;
  email: string;
  trade: string;
  company: string;
  memberId: string; // their Intrades profile, if they have one
  siteIds: string[];
  until: string;
  addedAt: string;
}

export type DiaryKind = "progress" | "delay" | "weather" | "visitor" | "incident" | "note";
export interface DiaryEntry { id: string; siteId: string; at: string; author: string; authorTitle: string; kind: DiaryKind; text: string }

export type Severity = "low" | "medium" | "high";
export interface Issue {
  id: string;
  siteId: string;
  title: string;
  location: string;
  company: string;
  severity: Severity;
  due: string;
  state: "open" | "fixed" | "closed";
  photo: string | null;
  raisedBy: string;
  raisedAt: string;
  source: "inspection" | "spot-check" | "snag" | "qr";
  history: { at: string; by: string; text: string; photo?: string | null; offline?: boolean }[];
  /** The QR location it was raised at (quality and safety hub). */
  locationId?: string;
  /** The operative asked to fix it, when it's one person's job. "__me__" in the demo seed is whoever is viewing. */
  assignee?: string;
  /** Photo of the finished fix, sent with "Mark fixed". */
  fixPhoto?: string | null;
  closedAt?: string | null;
  category?: "quality" | "safety";
}

export interface Inspection { id: string; siteId: string; templateId: string; by: string; at: string; passed: number; failed: number; na: number }

export interface Delivery { id: string; siteId: string; day: string; slot: string; supplier: string; what: string; vehicle: string; gate: string; status: "booked" | "arrived" | "turned-away" }

export interface ToolboxTalk { id: string; siteIds: string[]; topic: string; text: string; by: string; at: string; sentTo: number; acknowledged: number }

export interface Briefing { id: string; siteId: string; by: string; at: string; text: string; sentTo: number; read: number }

export interface SpotCheck { id: string; siteId: string; workerId: string; by: string; at: string; result: "pass" | "fail"; note: string }

export interface TeamState {
  seeded: boolean;
  companyName: string;
  domain: string;
  seats: StaffSeat[];
  visitors: Visitor[];
  diary: DiaryEntry[];
  issues: Issue[];
  inspections: Inspection[];
  deliveries: Delivery[];
  talks: ToolboxTalk[];
  briefings: Briefing[];
  spotChecks: SpotCheck[];
  /** Check-in ids whose hours a site manager has approved. */
  approved: string[];
}

/** Checklists for inspection mode. Each failed line can become an issue for the subcontractor to fix. */
export const INSPECTION_TEMPLATES: { id: string; name: string; kind: "H&S" | "Quality"; items: string[] }[] = [
  { id: "hs-weekly", name: "Weekly site safety inspection", kind: "H&S", items: ["Site boundary and hoarding secure", "Escape routes clear and signed", "Fire points and extinguishers in place", "Edge protection and handrails complete", "Scaffold tags in date", "Housekeeping: walkways clear of offcuts and trip hazards", "PPE worn by everyone seen", "Welfare clean and stocked", "Hot works permits in place where needed", "Dust controlled (on-tool extraction or wetting)"] },
  { id: "scaffold", name: "Scaffold inspection (7-day)", kind: "H&S", items: ["Scaffold tag shows inspection within 7 days", "Guardrails and toe boards on every working lift", "Boards complete, no gaps or trip edges", "Ties and bracing in place", "Ladder access secured and extended 1m above landing", "No unauthorised alterations"] },
  { id: "fire-stopping", name: "Fire stopping QC", kind: "Quality", items: ["Product matches the approved fire strategy", "Penetrations sealed on both faces", "Labels fixed and filled in", "Photos taken before boarding over", "No gaps around service bundles", "Installer's certificate received"] },
  { id: "drylining", name: "Drylining and ceilings QC", kind: "Quality", items: ["Stud centres and head track to drawing", "Acoustic insulation complete", "Pattress and fixings in before boarding", "Board type correct (fire, moisture, impact)", "Joints taped and finished to spec", "Access hatches in the right place"] },
  { id: "electrical", name: "Electrical first fix QC", kind: "Quality", items: ["Containment fixed and supported", "Cable routes match the drawings", "No exposed live terminations", "Fire-rated clips in escape routes", "Labelling started at boards", "Test sheets available"] },
];

export const TOOLBOX_TOPICS = ["Working at height", "Silica dust", "Manual handling", "Hot works", "Fire stopping and compartments", "Mental health and wellbeing", "Plant and pedestrian segregation", "Winter working: slips and cold", "Asbestos awareness", "Noise and vibration"];

const KEY = "intrades-team-v1";
const EMPTY: TeamState = {
  seeded: false, companyName: "", domain: "", seats: [], visitors: [], diary: [], issues: [], inspections: [], deliveries: [], talks: [], briefings: [], spotChecks: [], approved: [],
};

let cache: TeamState | null = null;
const listeners = new Set<() => void>();

function read(): TeamState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  let s: TeamState;
  try {
    s = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    s = EMPTY;
  }
  if (!s.seeded) s = seed();
  // Deliveries are a daily list: keep today's bookings fresh in the demo.
  const today = isoDay(new Date());
  if (!s.deliveries.some((d) => d.day === today)) s = { ...s, deliveries: [...s.deliveries.filter((d) => d.day > today), ...todaysDeliveries(today)] };
  cache = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* keep in memory */ }
  return cache;
}

export function updateTeam(fn: (s: TeamState) => TeamState) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Could not save (photos may be too large)", e);
  }
  listeners.forEach((l) => l());
}

export function resetTeam() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTeam(): TeamState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));
const ago = (days: number, hour = 9) => { const d = new Date(Date.now() - days * 86_400_000); d.setHours(hour, 15, 0, 0); return d.toISOString(); };

/** Demo: a CSCS card expiry for a site worker, spread so a few are expired or close. */
export function demoCardExpiry(workerId: string): string {
  const n = [...workerId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 997;
  const offsets = [-12, 18, 44, 160, 290, 420, 530, 610, 720, 880, 950, 1010];
  return inDays(offsets[n % offsets.length]);
}

function todaysDeliveries(day: string): Delivery[] {
  const rows: [string, string, string, string, string, Delivery["status"]][] = [
    ["07:30", "Builders merchant (demo)", "Plasterboard and metal stud, 6 pallets", "Rigid with crane arm", "Gate 1", "arrived"],
    ["08:30", "Ready-mix supplier (demo)", "Concrete, 8m³ for Level 5 slab edge", "Mixer", "Gate 2", "arrived"],
    ["10:00", "Brick supplier (demo)", "Facing bricks, 12 packs", "Artic, needs banksman", "Gate 1", "booked"],
    ["11:30", "Electrical wholesaler (demo)", "Cable drums and containment", "Van", "Gate 1", "booked"],
    ["13:30", "Skip hire (demo)", "Swap 2 skips (mixed waste, plasterboard)", "Skip lorry", "Gate 2", "booked"],
    ["14:30", "Window manufacturer (demo)", "Windows for Block C, levels 4 and 5", "Artic, needs crane slot", "Gate 1", "booked"],
  ];
  return rows.map(([slot, supplier, what, vehicle, gate, status]) => ({ id: newId(), siteId: "st0", day, slot, supplier, what, vehicle, gate, status }));
}

function seed(): TeamState {
  const seat = (name: string, roleId: string, siteIds: string[], status: StaffSeat["status"] = "active", gangTrade = ""): StaffSeat => ({
    id: newId(), name, email: `${name.toLowerCase().replace(/[^a-z ]/g, "").replace(" ", ".")}@harbourside-build.co.uk`, roleId, siteIds, status, invitedAt: ago(40), gangTrade,
  });
  const both = ["st0", "st1"];
  const seats = [
    seat("Alan Firth", "contracts-manager", both),
    seat("Rachel Okoro", "site-manager", ["st0"]),
    seat("David Mensah", "site-manager", ["st1"]),
    seat("Imran Siddiqui", "pm-interiors", ["st0"]),
    seat("Megan Hart", "pm-mep", ["st0"], "invited"),
    seat("Tom Ashworth", "pm-envelope", ["st0"]),
    seat("Steve Collins", "logistics-manager", ["st0"]),
    seat("Paddy Byrne", "general-foreman", ["st0"], "active", "General labourer"),
    seat("Lucy Chen", "hs-manager", both),
    seat("Owen Price", "qc-inspector", both),
    seat("Chloe Barnes", "quantity-surveyor", both),
  ];
  const issue = (siteId: string, title: string, location: string, company: string, severity: Severity, dueIn: number, state: Issue["state"], by: string, daysAgo: number, source: Issue["source"] = "inspection"): Issue => ({
    id: newId(), siteId, title, location, company, severity, due: inDays(dueIn), state, photo: null, raisedBy: by, raisedAt: ago(daysAgo), source,
    history: [{ at: ago(daysAgo), by, text: "Raised" }, ...(state !== "open" ? [{ at: ago(Math.max(0, daysAgo - 2), 15), by: company, text: "Marked fixed" }] : []), ...(state === "closed" ? [{ at: ago(Math.max(0, daysAgo - 3), 11), by, text: "Checked and closed" }] : [])],
  });
  return {
    seeded: true,
    companyName: "Harbourside Construction (demo)",
    domain: "harbourside-build.co.uk",
    seats,
    visitors: [
      { id: "v-nadia", name: "Nadia Rahman", email: "nadia@rahman-qc.co.uk", trade: "QC inspector", company: "Freelance", memberId: "nadia", siteIds: ["st0"], until: inDays(30), addedAt: ago(6) },
      { id: "v-gareth", name: "Gareth Lloyd", email: "gareth@lloydsafety.co.uk", trade: "Health and safety advisor", company: "Lloyd Safety Consulting (demo)", memberId: "gareth", siteIds: both, until: inDays(90), addedAt: ago(20) },
    ],
    diary: [
      { id: newId(), siteId: "st0", at: ago(0, 7), author: "Rachel Okoro", authorTitle: "Site manager", kind: "weather", text: "Dry, 4°C, light wind. Crane working from 07:30." },
      { id: newId(), siteId: "st0", at: ago(0, 8), author: "Steve Collins", authorTitle: "Logistics manager", kind: "progress", text: "Plasterboard delivery in at Gate 1, loaded out to levels 3 and 4 by hoist." },
      { id: newId(), siteId: "st0", at: ago(1, 16), author: "Imran Siddiqui", authorTitle: "Package manager, interiors", kind: "delay", text: "Drylining on Level 5 held back half a day waiting for M&E first fix sign-off in the corridor." },
      { id: newId(), siteId: "st0", at: ago(1, 11), author: "Gareth Lloyd", authorTitle: "Health and safety advisor (visitor)", kind: "visitor", text: "Monthly safety audit. Scaffold handrail issue raised with Northway, rest of site in good order." },
      { id: newId(), siteId: "st1", at: ago(0, 7), author: "David Mensah", authorTitle: "Site manager", kind: "progress", text: "Foundations for the hall extension poured. Steel fixers start on ground beams tomorrow." },
    ],
    issues: [
      issue("st0", "Fire stopping missing around service penetrations", "Level 3, riser 2", "Firewall Passive Protection (demo)", "high", -2, "open", "Owen Price", 6),
      issue("st0", "Scaffold handrail missing on working lift", "East elevation, lift 4", "Northway Scaffolding (demo)", "high", 0, "open", "Gareth Lloyd", 1),
      issue("st0", "Exposed live cable termination", "Level 2 corridor, by flat 2.06", "Brightwire Electrical (demo)", "high", 1, "open", "Lucy Chen", 0),
      issue("st0", "Board joints not taped to spec", "Flat 3.04, bedroom 1", "Apex Interiors (demo)", "medium", 2, "fixed", "Owen Price", 5),
      issue("st0", "Offcuts blocking escape route", "Level 4 stair core", "Apex Interiors (demo)", "low", -5, "closed", "Lucy Chen", 9),
      issue("st1", "Excavation edge protection incomplete", "Hall extension, north side", "Thames Groundworks (demo)", "high", 0, "open", "Lucy Chen", 2),
    ],
    inspections: [
      { id: newId(), siteId: "st0", templateId: "hs-weekly", by: "Lucy Chen", at: ago(7), passed: 9, failed: 1, na: 0 },
      { id: newId(), siteId: "st0", templateId: "fire-stopping", by: "Owen Price", at: ago(6), passed: 4, failed: 2, na: 0 },
      { id: newId(), siteId: "st1", templateId: "hs-weekly", by: "Lucy Chen", at: ago(2), passed: 8, failed: 1, na: 1 },
    ],
    deliveries: [],
    talks: [{ id: newId(), siteIds: ["st0"], topic: "Silica dust", text: "Cutting blocks, bricks or concrete makes silica dust. Use on-tool extraction or water every time, and wear an FFP3 mask that's been face-fit tested.", by: "Lucy Chen", at: ago(3, 7), sentTo: 28, acknowledged: 24 }],
    briefings: [],
    spotChecks: [],
    approved: [],
  };
}
