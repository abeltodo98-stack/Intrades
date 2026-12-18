"use client";

// Demo-only storage for running the site: the daily plan and 6am briefing, gate, crane and hoist bookings, labour
// forecasts, daywork sheets and variations, payment applications, welfare ratings and concerns. In the real build
// these are Postgres tables synced to phones, the briefing is a scheduled push, and weather comes from a paid feed.
import { useSyncExternalStore } from "react";
import {
  addDays, nextWorkWeek, workWeek, type Booking, type CisStatus, type ConcernKind, type DayworkSheet, type LabourForecast, type LabourNeed,
  type PlanItem, type Variation, type WelfareRating, type WorkTag, type ApplicationStatus, type ValuationInput,
} from "@intrades/shared";
import { isoDay, newId } from "./firm";
import type { LangCode } from "./i18n";

export interface Resource { id: string; siteId: string; kind: "gate" | "crane" | "hoist"; name: string; open: string; close: string }

export interface PaymentApp extends Omit<ValuationInput, "cis"> {
  id: string;
  siteId: string;
  company: string;
  period: number;
  appliedOn: string;
  /** What the subcontractor asked for (cumulative); grossToDate is what the QS valued. */
  appliedGross: number;
  /** The materials part of what they asked for (no CIS on it). */
  appliedMaterials?: number;
  status: ApplicationStatus;
  noticeSent: boolean;
  payLessReason?: string;
  paidOn?: string;
}

export interface ConcernReply { at: string; by: string; text: string }
export interface Concern { id: string; code: string; siteId: string; kind: ConcernKind; text: string; at: string; name: string | null; status: "new" | "looking" | "closed"; replies: ConcernReply[] }

export interface BriefingDay { sentAt: string | null; note: string; acks: string[] }

export interface OpsState {
  seeded: boolean;
  seedDay: string;
  resources: Resource[];
  plan: PlanItem[];
  bookings: Booking[];
  needs: LabourNeed[];
  forecasts: LabourForecast[];
  dayworks: DayworkSheet[];
  variations: Variation[];
  apps: PaymentApp[];
  cis: Record<string, CisStatus>;
  ratings: WelfareRating[];
  concerns: Concern[];
  /** `${siteId}|${day}` → when the briefing was sent early, the manager's note and who has read it. */
  briefings: Record<string, BriefingDay>;
  lang: LangCode | null;
  /** Demo: show a stormy, freezing day instead of the live forecast. */
  demoStorm: boolean;
}

const KEY = "intrades-ops-v1";
const EMPTY: OpsState = { seeded: false, seedDay: "", resources: [], plan: [], bookings: [], needs: [], forecasts: [], dayworks: [], variations: [], apps: [], cis: {}, ratings: [], concerns: [], briefings: {}, lang: null, demoStorm: true };

let cache: OpsState | null = null;
const listeners = new Set<() => void>();

function read(): OpsState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  let s: OpsState;
  try { s = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { s = EMPTY; }
  if (!s.seeded) s = seed();
  const today = isoDay(new Date());
  if (s.seedDay !== today) s = refreshDays(s, today);
  cache = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* keep in memory */ }
  return cache;
}

export function updateOps(fn: (s: OpsState) => OpsState) {
  cache = fn(read());
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { console.warn("Could not save (photos may be too large)", e); }
  listeners.forEach((l) => l());
}

export function resetOps() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useOps(): OpsState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

export const briefingKey = (siteId: string, day: string) => `${siteId}|${day}`;
export const briefingOf = (s: OpsState, siteId: string, day: string): BriefingDay => s.briefings[briefingKey(siteId, day)] ?? { sentAt: null, note: "", acks: [] };
export function setBriefing(siteId: string, day: string, patch: Partial<BriefingDay>) {
  updateOps((s) => ({ ...s, briefings: { ...s.briefings, [briefingKey(siteId, day)]: { ...briefingOf(s, siteId, day), ...patch } } }));
}

export const PC_COMPANY = "Harbourside Construction (demo)";

/** Subcontractors on each demo site, with the trades they supply. */
export const SITE_COMPANIES: Record<string, { company: string; trades: string[] }[]> = {
  st0: [
    { company: "Apex Interiors (demo)", trades: ["Dryliner", "Ceiling fixer"] },
    { company: "Brightwire Electrical (demo)", trades: ["Electrician"] },
    { company: "ClearFlow Plumbing (demo)", trades: ["Plumber"] },
    { company: "Keystone Brickwork (demo)", trades: ["Bricklayer"] },
    { company: "Northway Scaffolding (demo)", trades: ["Scaffolder"] },
    { company: "Firewall Passive Protection (demo)", trades: ["Fire stopping installer"] },
    { company: "Skyline Roofing (demo)", trades: ["Roofer"] },
  ],
  st1: [
    { company: "Thames Groundworks (demo)", trades: ["Groundworker", "Steel fixer", "Plant operator"] },
    { company: "Keystone Brickwork (demo)", trades: ["Bricklayer"] },
  ],
};

// ---------- Day-relative demo data: today's plan and bookings, next week's forecast ----------

type PlanSeed = [zone: string, company: string, activity: string, start: string, end: string, heads: number, tags: WorkTag[]];

const PLAN_ST0: PlanSeed[] = [
  ["Level 5", "Apex Interiors (demo)", "Metal stud partitions, flats 5.01 to 5.04", "07:30", "16:30", 4, []],
  ["Level 4", "Apex Interiors (demo)", "Boarding and taping, corridor", "07:30", "16:30", 3, []],
  ["Level 4", "Firewall Passive Protection (demo)", "Fire stopping in risers 1 and 2", "08:00", "15:00", 2, ["hot-works"]],
  ["Level 3", "Brightwire Electrical (demo)", "Second fix, flats 3.01 to 3.04", "07:30", "16:30", 4, []],
  ["Level 3", "ClearFlow Plumbing (demo)", "Bathroom pods connections", "07:30", "16:00", 2, []],
  ["Roof", "Skyline Roofing (demo)", "Single-ply membrane, north side", "08:00", "15:30", 3, ["roofing", "external"]],
  ["Roof", "Harbourside Construction (demo)", "Lift AHU onto roof plinth (TC1)", "10:00", "11:00", 4, ["crane"]],
  ["Outside", "Keystone Brickwork (demo)", "Brickwork, east elevation lift 3", "07:30", "16:30", 4, ["brickwork", "external"]],
  ["Outside", "Northway Scaffolding (demo)", "Adapt scaffold, west elevation", "07:30", "12:00", 2, ["external"]],
  ["Ground floor", "Harbourside Construction (demo)", "Pour slab for bin store", "13:00", "15:00", 3, ["concrete"]],
];

const PLAN_ST1: PlanSeed[] = [
  ["Hall extension", "Thames Groundworks (demo)", "Excavate and blind strip footings", "07:30", "16:30", 4, []],
  ["Hall extension", "Thames Groundworks (demo)", "Concrete pour, footings grid A to C", "11:00", "14:00", 3, ["concrete"]],
  ["Hall extension", "Keystone Brickwork (demo)", "Blockwork below DPC", "08:00", "16:00", 3, ["brickwork", "external"]],
];

type BookSeed = [start: string, end: string, kind: Booking["kind"], resource: string, company: string, what: string, vehicle: string, status: Booking["status"], alsoGate?: string];

const BOOK_ST0: BookSeed[] = [
  ["07:30", "08:00", "delivery", "st0-g1", "Apex Interiors (demo)", "Plasterboard, 2 packs to L5 by hoist", "Rigid, 18t, HIAB", "arrived"],
  ["08:00", "08:30", "delivery", "st0-g1", "Keystone Brickwork (demo)", "Facing bricks, 6 pallets", "Flatbed with crane", "arrived"],
  ["08:30", "09:30", "crane", "st0-tc1", "Keystone Brickwork (demo)", "Lift brick pallets to scaffold loading bay", "", "approved"],
  ["09:00", "09:30", "delivery", "st0-g2", "ClearFlow Plumbing (demo)", "Pipework and fittings", "Van", "approved"],
  ["10:00", "11:00", "crane", "st0-tc1", "Harbourside Construction (demo)", "AHU lift to roof plinth, 3.2t", "Low loader", "approved", "st0-g1"],
  ["10:30", "11:00", "delivery", "st0-g1", "Brightwire Electrical (demo)", "Consumer units and cable drums", "7.5t box", "requested"],
  ["12:30", "13:00", "delivery", "st0-g1", "Harbourside Construction (demo)", "Ready-mix concrete, 6m³", "Mixer", "approved"],
  ["13:00", "14:00", "crane", "st0-tc1", "Skyline Roofing (demo)", "Lift membrane rolls to roof", "", "requested"],
  ["14:00", "15:00", "hoist", "st0-h1", "Apex Interiors (demo)", "Move boards from L1 to L5", "", "approved"],
  ["15:00", "15:30", "delivery", "st0-g2", "Northway Scaffolding (demo)", "Collect spare tube and fittings", "Flatbed", "requested"],
];

const NEEDS_ST0: [string, number][] = [["Dryliner", 8], ["Electrician", 5], ["Plumber", 3], ["Bricklayer", 5], ["Scaffolder", 2], ["Fire stopping installer", 3], ["Roofer", 3]];

function planFor(siteId: string, day: string, rows: PlanSeed[]): PlanItem[] {
  return rows.map(([zone, company, activity, start, end, heads, tags]) => ({ id: newId(), siteId, day, zone, company, activity, start, end, heads, tags }));
}

function bookingsFor(siteId: string, day: string, rows: BookSeed[], tomorrow = false): Booking[] {
  return rows.map(([start, end, kind, resource, company, what, vehicle, status, alsoGate]) => ({
    id: newId(), siteId, day, start, end, kind, resource, alsoGate, company, bookedBy: company.replace(" (demo)", "") + " office", what, vehicle, status: tomorrow && (status === "arrived") ? "approved" : status,
  }));
}

/** Keeps today's plan, bookings and next week's forecast fresh. Anything people added for later days stays. */
function refreshDays(s: OpsState, today: string): OpsState {
  const tomorrow = addDays(today, new Date(today + "T12:00:00").getDay() === 5 ? 3 : 1);
  const keepPlan = s.plan.filter((p) => p.day > today && p.day !== tomorrow);
  const keepBook = s.bookings.filter((b) => b.day > today && b.day !== tomorrow);
  const next = nextWorkWeek(today);
  const r = (i: number) => ((i * 7919) % 13) / 13;
  const needs: LabourNeed[] = next.flatMap((day, d) => NEEDS_ST0.map(([trade, heads]) => ({ siteId: "st0", day, trade, heads: trade === "Roofer" && d > 2 ? 0 : heads })));
  const forecasts: LabourForecast[] = [];
  SITE_COMPANIES.st0.forEach((c, ci) => {
    if (c.company === "Skyline Roofing (demo)") return; // hasn't forecast yet
    for (const trade of c.trades) {
      const need = NEEDS_ST0.find((n) => n[0] === trade)?.[1] ?? 0;
      next.forEach((day, d) => {
        const short = trade === "Bricklayer" ? (d >= 2 ? 2 : 0) : trade === "Fire stopping installer" ? 1 : trade === "Electrician" && d === 4 ? 2 : 0;
        const heads = trade === "Ceiling fixer" ? 2 : Math.max(0, need - short + (r(ci + d) > 0.85 ? 1 : 0));
        forecasts.push({ siteId: "st0", day, trade, company: c.company, heads });
      });
    }
  });
  const thisWeek = workWeek(today);
  return {
    ...s,
    seedDay: today,
    plan: [...keepPlan, ...planFor("st0", today, PLAN_ST0), ...planFor("st1", today, PLAN_ST1), ...planFor("st0", tomorrow, PLAN_ST0.filter((p) => !p[6].includes("concrete")))],
    bookings: [...keepBook, ...bookingsFor("st0", today, BOOK_ST0), ...bookingsFor("st0", tomorrow, BOOK_ST0.slice(0, 5), true)],
    needs: [...s.needs.filter((n) => n.siteId !== "st0" || !next.includes(n.day)), ...needs].filter((n) => n.day >= thisWeek[0]),
    forecasts: [...s.forecasts.filter((f) => f.siteId !== "st0" || !next.includes(f.day) || !SITE_COMPANIES.st0.some((c) => c.company === f.company)), ...forecasts].filter((f) => f.day >= thisWeek[0]),
  };
}

// ---------- One-off seed ----------

function seed(): OpsState {
  const now = Date.now();
  const inDays = (n: number) => isoDay(new Date(now + n * 86_400_000));
  const ago = (days: number, hour = 9) => { const d = new Date(now - days * 86_400_000); d.setHours(hour, 10, 0, 0); return d.toISOString(); };
  const resources: Resource[] = [
    { id: "st0-g1", siteId: "st0", kind: "gate", name: "Gate 1, loading bay", open: "07:30", close: "17:00" },
    { id: "st0-g2", siteId: "st0", kind: "gate", name: "Gate 2, small vehicles", open: "07:30", close: "17:00" },
    { id: "st0-tc1", siteId: "st0", kind: "crane", name: "Tower crane TC1", open: "07:30", close: "17:00" },
    { id: "st0-h1", siteId: "st0", kind: "hoist", name: "Goods hoist, east core", open: "07:30", close: "17:00" },
    { id: "st1-g1", siteId: "st1", kind: "gate", name: "Gate A, school side road", open: "09:30", close: "14:30" },
  ];
  const lab = (name: string, trade: string, hours: number, rate: number) => ({ name, trade, hours, rate });
  const variations: Variation[] = [
    { id: "v1", siteId: "st0", ref: "VO-014", title: "Extra pattresses for grab rails, accessible flats", company: "Apex Interiors (demo)", instructedBy: "Rachel Okoro", at: ago(9), status: "agreed", quote: 1850, agreed: 1720 },
    { id: "v2", siteId: "st0", ref: "VO-015", title: "Re-route drainage around new lift pit", company: "ClearFlow Plumbing (demo)", instructedBy: "Rachel Okoro", at: ago(5), status: "quoted", quote: 3400, agreed: null },
    { id: "v3", siteId: "st0", ref: "VO-016", title: "Make good brickwork after scaffold tie removal, east", company: "Keystone Brickwork (demo)", instructedBy: "Tom Ashworth", at: ago(3), status: "instructed", quote: null, agreed: null },
  ];
  const dayworks: DayworkSheet[] = [
    { id: "dw1", siteId: "st0", ref: "DW-031", day: inDays(-3), company: "Keystone Brickwork (demo)", zone: "Outside", description: "Cut out and rebuild 4 courses where scaffold ties removed, east elevation", instructedBy: "Tom Ashworth", labour: [lab("Piotr Nowak", "Bricklayer", 6, 32), lab("Sean Doyle", "General labourer", 6, 19)], materials: [{ text: "Facing bricks (120)", cost: 108 }, { text: "Mortar", cost: 24 }], plant: [], photos: ["demo"], status: "signed", signedBy: "Tom Ashworth", signedAt: ago(3, 16), variationId: "v3" },
    { id: "dw2", siteId: "st0", ref: "DW-032", day: inDays(-1), company: "Keystone Brickwork (demo)", zone: "Outside", description: "Continue make good, east elevation lift 2", instructedBy: "Tom Ashworth", labour: [lab("Piotr Nowak", "Bricklayer", 4, 32)], materials: [{ text: "Facing bricks (60)", cost: 54 }], plant: [], photos: ["demo"], status: "submitted", variationId: "v3" },
    { id: "dw3", siteId: "st0", ref: "DW-033", day: inDays(-1), company: "Apex Interiors (demo)", zone: "Level 2", description: "Strip out and re-board wall damaged by plumber's leak, flat 2.03", instructedBy: "Imran Siddiqui", labour: [lab("Tomasz Kowalski", "Dryliner", 5, 28), lab("Daniel Reid", "Taper and jointer", 3, 26)], materials: [{ text: "Moisture board (4 sheets)", cost: 86 }], plant: [{ text: "Skip share", cost: 40 }], photos: ["demo"], status: "submitted" },
    { id: "dw4", siteId: "st0", ref: "DW-029", day: inDays(-12), company: "Brightwire Electrical (demo)", zone: "Level 1", description: "Temporary lighting to stair core after power cut", instructedBy: "Rachel Okoro", labour: [lab("Sana Iqbal", "Electrician", 3, 34)], materials: [{ text: "Festoon lighting", cost: 65 }], plant: [], photos: [], status: "rejected", rejectReason: "Covered by the temporary services package, not extra work" },
  ];
  const app = (id: string, company: string, period: number, appliedOn: string, appliedGross: number, grossToDate: number, materialsToDate: number, prevGrossToDate: number, prevMaterialsToDate: number, status: ApplicationStatus, noticeSent: boolean, extra: Partial<PaymentApp> = {}): PaymentApp =>
    ({ id, siteId: "st0", company, period, appliedOn, appliedGross, grossToDate, materialsToDate, prevGrossToDate, prevMaterialsToDate, retentionPct: 5, status, noticeSent, ...extra });
  const apps: PaymentApp[] = [
    app("pa1", "Apex Interiors (demo)", 7, inDays(-4), 412_500, 398_200, 121_000, 351_000, 104_000, "submitted", false),
    app("pa2", "Brightwire Electrical (demo)", 7, inDays(-19), 288_000, 281_400, 98_000, 246_300, 86_000, "valued", true),
    app("pa3", "ClearFlow Plumbing (demo)", 6, inDays(-16), 164_000, 151_000, 61_000, 139_500, 57_000, "pay-less", true, { payLessReason: "£8,400 held: bathroom pod connections on L2 failed pressure test, retest due" }),
    app("pa4", "Keystone Brickwork (demo)", 7, inDays(-2), 236_800, 0, 0, 205_000, 58_000, "submitted", false),
    app("pa5", "Northway Scaffolding (demo)", 6, inDays(-33), 96_000, 94_000, 0, 81_000, 0, "paid", true, { paidOn: inDays(-5) }),
    app("pa6", "Apex Interiors (demo)", 6, inDays(-34), 360_000, 351_000, 104_000, 298_000, 90_000, "paid", true, { paidOn: inDays(-6) }),
  ];
  const ratings: WelfareRating[] = [
    ["Kwame Mensah", 4, 2, 4, 5, 4, 3], ["Andrei Popescu", 4, 2, 3, 4, 4, 2], ["Liam Walsh", 5, 3, 4, 5, 5, 3], ["Grace Osei", 3, 2, 4, 4, 3, 3], ["Mateusz Wisniewski", 4, 1, 3, 4, 4, 2],
  ].map(([by, a, b, c, d, e, f], i) => ({ siteId: "st0", by: by as string, at: ago(i + 1), scores: { Toilets: a as number, "Drying room": b as number, "Canteen and hot food": c as number, "Hot water and handwash": d as number, Cleanliness: e as number, "Somewhere quiet to rest": f as number } }));
  const concerns: Concern[] = [
    { id: "c1", code: "K7MX2Q", siteId: "st0", kind: "welfare", text: "Drying room heater has been broken for a week, gear is still wet in the morning.", at: ago(2, 7), name: null, status: "looking", replies: [{ at: ago(1, 11), by: "Rachel Okoro, site manager", text: "Thanks for flagging. Electrician booked for Thursday, two portable dryers in the room from today." }] },
    { id: "c2", code: "P3RT9H", siteId: "st0", kind: "safety", text: "Gate marshal not always there when lorries reverse in at gate 1 around 8am.", at: ago(4, 8), name: null, status: "closed", replies: [{ at: ago(3, 10), by: "Steve Collins, logistics", text: "Second marshal now on from 7:30 to 9:30 on the busiest days. Please tell us if it happens again." }] },
    { id: "c3", code: "W8NA4C", siteId: "st0", kind: "wellbeing", text: "One of the lads on level 3 seems really low lately, not himself. Don't know who to tell.", at: ago(0, 7), name: null, status: "new", replies: [] },
  ];
  const s: OpsState = {
    ...EMPTY, seeded: true, seedDay: "", resources, variations, dayworks, apps, ratings, concerns,
    cis: { "Apex Interiors (demo)": "gross", "Brightwire Electrical (demo)": "gross", "ClearFlow Plumbing (demo)": "net", "Keystone Brickwork (demo)": "net", "Northway Scaffolding (demo)": "gross", "Firewall Passive Protection (demo)": "net", "Skyline Roofing (demo)": "unverified" },
  };
  return s;
}
