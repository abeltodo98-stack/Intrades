"use client";

// Demo-only storage: the account and profile live in this browser's localStorage.
// In the real build this module is replaced by Supabase Auth + Postgres with the same shape.
import { useSyncExternalStore } from "react";
import { summariseShifts, type Hat, type Shift } from "@intrades/shared";

/** How sure a firm can be about a card, ticket or check. */
export type CheckStatus = "not-provided" | "self-declared" | "pending" | "verified";

export interface Ticket {
  name: string;
  number: string;
  expiry: string;
  photo: string | null;
  /** self-declared: no proof yet. pending: card photo uploaded, awaiting check. verified: checked against the issuer. */
  status: "self-declared" | "pending" | "verified";
}

export interface Reference {
  id: string;
  name: string;
  company: string;
  role: string;
  contact: string;
  status: "requested" | "received";
  quote: string;
  requestedAt: string;
}

export interface WorkHistoryEntry {
  site: string;
  contractor: string;
  postcode: string;
  trade: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  confirmed: boolean;
  confirmedBy: string;
  /** Set when the entry was built from Intrades timesheets rather than typed in. */
  siteId?: string;
  hours?: number;
  days?: number;
}

export type OperativeType = "construction" | "cleaner-cscs" | "cleaner-no-cscs";

export const OPERATIVE_TYPES: { id: OperativeType; title: string; text: string }[] = [
  { id: "construction", title: "Construction operative", text: "Trades, labourers and site staff" },
  { id: "cleaner-cscs", title: "Cleaner with CSCS card", text: "Builders' and site cleaning on live sites" },
  { id: "cleaner-no-cscs", title: "Cleaner with no CSCS card", text: "Cleaning jobs that don't need a card. Add one later for site work" },
];

export interface Profile {
  fullName: string;
  email: string;
  phone: string;
  role: "tradesperson" | "contractor" | "main-contractor";
  /** Operatives only: cleaners pick whether they hold a CSCS card. Without one they only see jobs that don't need it. */
  operativeType: OperativeType;
  photo: string | null; // data URL
  photoSource: "selfie" | "cscs" | null;
  trades: string[];
  mainTrade: string; // one of trades; the rest are secondary
  /** Self-rated 1 to 5 per trade. Firms see it labelled as self-rated. */
  tradeLevels: Record<string, number>;
  yearsExperience: number | null;
  cscs: { cardType: string; number: string; expiry: string; front: string | null; back: string | null; status: "pending" | "verified"; checkedAt: string } | null;
  ipaf: { palNumber: string; categories: string[]; expiry: string; photo: string | null; status: "pending" | "verified"; checkedAt: string } | null;
  rightToWork: { method: "" | "digital-id" | "share-code"; shareCode: string; /** Firms need it with the share code for the Home Office check. */ dateOfBirth: string; status: "not-provided" | "pending" | "verified"; checkedAt: string };
  otherTickets: Ticket[];
  cisStatus: "" | "gross" | "net" | "paye";
  availableFrom: string;
  /** Optional status. "" means the worker has chosen not to show one. */
  workStatus: { state: "" | "available-now" | "looking" | "working"; site: string; until: string };
  postcode: string;
  travelMiles: number;
  ownTools: boolean;
  ownTransport: boolean;
  ownVan: boolean;
  drivingLicence: string;
  dayRate: string;
  showDayRate: boolean;
  languages: { name: string; level: "native" | "fluent" | "conversational" | "basic" }[];
  workPhotos: string[]; // up to 6 data URLs
  references: Reference[];
  history: WorkHistoryEntry[];
}

/** A job applied for with one tap. The site details are copied so the list works without loading the map data. */
export interface Application {
  siteId: string;
  site: string;
  contractor: string;
  postcode: string;
  lat: number;
  lng: number;
  category: string;
  trade: string;
  appliedAt: string; // ISO time
  /** sent: with the firm. offered: the firm wants them, with a start date. withdrawn: the worker took it back. */
  status: "sent" | "offered" | "withdrawn";
  startDate: string; // YYYY-MM-DD, once offered
  /** What the firm sees, frozen at the moment of applying. */
  shared: string[];
}

export interface InductionRecord { completedAt: string; questions: number }

export interface AlertSettings {
  on: boolean;
  /** Where to search from. Empty means the home postcode on the profile. */
  postcode: string;
  centre: { lat: number; lng: number; label: string } | null;
  radiusMiles: number | null; // null: use the profile's travel distance
  trades: string[]; // empty: use the profile's trades
  seen: string[]; // site ids already shown
  phone: boolean; // browser notifications allowed
}

export interface DemoState {
  account: { email: string; passwordHash: string; createdAt: string } | null;
  profile: Profile | null;
  plan: { tier: "free" | "premium"; trialEndsAt: string | null };
  savedSites: string[];
  applications: Application[];
  inductions: Record<string, InductionRecord>;
  shifts: Shift[];
  alerts: AlertSettings;
  /** Subcontractors: their company, checked against Companies House (they're a current director). */
  company: CompanyLink | null;
  /** Which side of the account is showing: their own operative profile, or their company. null: the side they signed up as. */
  hat: Hat | null;
}

export interface CompanyLink {
  name: string;
  number: string;
  address: string;
  /** How directorship was proved. In the demo the Companies House reply is simulated. */
  checkedBy: "companies-house";
  checkedAt: string;
}

const KEY = "intrades-demo-v1";
const EMPTY: DemoState = {
  account: null, profile: null, plan: { tier: "free", trialEndsAt: null }, savedSites: [],
  applications: [], inductions: {}, shifts: [],
  alerts: { on: true, postcode: "", centre: null, radiusMiles: null, trades: [], seen: [], phone: false },
  company: null, hat: null,
};

let cache: DemoState | null = null;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } as DemoState;
    cache = { ...raw, alerts: { ...EMPTY.alerts, ...raw.alerts }, profile: raw.profile ? normalizeProfile(raw.profile) : null };
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

export function update(fn: (s: DemoState) => DemoState) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Could not save (photos may be too large)", e);
  }
  listeners.forEach((l) => l());
}

export function reset() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useDemo(): DemoState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

export async function hash(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function emptyProfile(fullName: string, email: string, role: Profile["role"]): Profile {
  return {
    fullName, email, phone: "", role, operativeType: "construction", photo: null, photoSource: null, trades: [], mainTrade: "", tradeLevels: {}, yearsExperience: null,
    cscs: null, ipaf: null, rightToWork: { method: "", shareCode: "", dateOfBirth: "", status: "not-provided", checkedAt: "" }, otherTickets: [],
    cisStatus: "", availableFrom: "", workStatus: { state: "", site: "", until: "" }, postcode: "", travelMiles: 25, ownTools: false, ownTransport: false, ownVan: false,
    drivingLicence: "", dayRate: "", showDayRate: false, languages: [{ name: "English", level: "fluent" }], workPhotos: [], references: [], history: [],
  };
}

/** Fills fields added after a profile was saved, so older demo data keeps working. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeProfile(raw: any): Profile {
  const p = { ...emptyProfile(raw.fullName ?? "", raw.email ?? "", raw.role ?? "tradesperson"), ...raw } as Profile;
  const fix = (st: string) => (st === "verified" ? "verified" : "pending") as "pending" | "verified";
  if (p.cscs) p.cscs = { ...p.cscs, status: fix(p.cscs.status), checkedAt: p.cscs.checkedAt ?? "" };
  if (p.ipaf) p.ipaf = { ...p.ipaf, status: fix(p.ipaf.status), checkedAt: p.ipaf.checkedAt ?? "" };
  const rtw = raw.rightToWork ?? {};
  p.rightToWork = {
    method: rtw.method ?? (rtw.shareCode ? "share-code" : ""), shareCode: rtw.shareCode ?? "", dateOfBirth: rtw.dateOfBirth ?? "", checkedAt: rtw.checkedAt ?? "",
    status: rtw.status === "verified" ? "verified" : rtw.status === "not-provided" || !rtw.status ? "not-provided" : "pending",
  };
  p.otherTickets = (raw.otherTickets ?? []).map((t: Partial<Ticket>) => ({ photo: null, status: "self-declared", ...t }));
  p.history = (raw.history ?? []).map((h: Partial<WorkHistoryEntry>) => ({ contractor: "", postcode: "", confirmedBy: "", ...h }));
  if (typeof raw.languages === "string")
    p.languages = raw.languages.split(",").map((n: string) => n.trim()).filter(Boolean).map((name: string) => ({ name, level: "fluent" as const }));
  p.tradeLevels = p.tradeLevels ?? {};
  if (p.operativeType === "cleaner-no-cscs" && p.cscs?.number) p.operativeType = "cleaner-cscs";
  if (p.mainTrade && !p.trades.includes(p.mainTrade)) p.mainTrade = "";
  if (!p.mainTrade && p.trades.length) p.mainTrade = p.trades[0];
  return p;
}

/** Shrinks a photo to fit localStorage (max 480px, JPEG). */
export function readImage(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.8));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function isPremium(s: DemoState): boolean {
  return s.plan.tier === "premium";
}

/**
 * One login, two sides for subcontractors: the company (crew, offers, compliance) and their own operative
 * profile (work history, applications, timesheets). Included in the Subcontractor plan at no extra charge.
 * Operatives have one side only.
 */
export function canSwitchHats(s: DemoState): boolean {
  return s.profile?.role === "contractor";
}

/** The role the app is acting as right now, after the hat switch. */
export function activeRole(s: DemoState): Profile["role"] {
  const role = s.profile?.role ?? "tradesperson";
  if (!canSwitchHats(s)) return role;
  if (role === "contractor" && s.hat === "operative") return "tradesperson";
  return role;
}

export function currentHat(s: DemoState): Hat {
  return activeRole(s) === "contractor" ? "subcontractor" : "operative";
}

export function switchHat(hat: Hat) {
  update((st) => ({ ...st, hat }));
}

export function profileStrength(p: Profile | null): { percent: number; missing: string[] } {
  if (!p) return { percent: 0, missing: [] };
  const checks: [boolean, string][] = [
    [!!p.photo, "Photo"],
    [p.trades.length > 0 && !!p.mainTrade, "Main trade"],
    [!!p.cscs?.number || isNoCscsCleaner(p), "CSCS card"],
    [p.rightToWork.status !== "not-provided", "Right to work"],
    [p.otherTickets.length > 0 || !!p.ipaf?.palNumber, "Tickets"],
    [!!p.postcode, "Home postcode"],
    [!!p.availableFrom || p.workStatus.state !== "", "Availability"],
    [!!p.cisStatus, "CIS status"],
    [p.workPhotos.length > 0, "Photos of your work"],
    [p.references.length > 0, "A reference"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, n]) => n) };
}

/** A cleaner who signed up without a CSCS card and hasn't added one since. */
export function isNoCscsCleaner(p: Profile | null): boolean {
  return !!p && p.operativeType === "cleaner-no-cscs" && !p.cscs?.number;
}

/**
 * Whether job posts that need a CSCS card are shown. Operatives without a card see only the jobs that don't need one;
 * firms see everything.
 */
export function seesCscsJobs(s: DemoState): boolean {
  if (activeRole(s) !== "tradesperson") return true;
  return !!s.profile?.cscs?.number;
}

/** UK right to work share codes: 9 letters and numbers, shown as three groups (e.g. W4X 7YZ 2AB). */
export function validShareCode(code: string): boolean {
  return /^[A-Z0-9]{9}$/.test(code.replace(/\s+/g, "").toUpperCase());
}

export function formatShareCode(code: string): string {
  const c = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 9);
  return c.replace(/(.{3})(?=.)/g, "$1 ");
}

export function daysUntil(date: string, today = new Date()): number {
  const d = new Date(date + "T00:00:00");
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

/** Cards and tickets that have expired or expire within 60 days. */
export function expiryAlerts(p: Profile): { label: string; expiry: string; days: number }[] {
  const items: { label: string; expiry: string }[] = [];
  if (p.cscs?.expiry) items.push({ label: "CSCS card", expiry: p.cscs.expiry });
  if (p.ipaf?.expiry) items.push({ label: "IPAF PAL card", expiry: p.ipaf.expiry });
  p.otherTickets.forEach((t) => t.expiry && items.push({ label: t.name, expiry: t.expiry }));
  return items.map((i) => ({ ...i, days: daysUntil(i.expiry) })).filter((i) => i.days <= 60).sort((a, b) => a.days - b.days);
}

/** Simple, factual stats from confirmed sites only. */
export function historyStats(history: WorkHistoryEntry[]) {
  const confirmed = history.filter((h) => h.confirmed);
  const weeks = confirmed.map((h) => Math.max(1, Math.round((daysUntil(h.to, new Date(h.from + "T00:00:00"))) / 7)));
  const total = weeks.reduce((a, b) => a + b, 0);
  return {
    sites: confirmed.length,
    totalWeeks: total,
    avgWeeks: confirmed.length ? Math.round(total / confirmed.length) : 0,
    firms: new Set(confirmed.map((h) => h.contractor).filter(Boolean)).size,
  };
}

/** Demo only: what the history looks like after a few jobs found through Intrades. Real sites from the map data. */
export function demoHistory(trade: string): WorkHistoryEntry[] {
  const t = trade || "General labourer";
  return [
    { site: "Disrepair and Complex Works", contractor: "Cavendish Construction", postcode: "W6 9JU", trade: t, from: "2026-03-02", to: "2026-07-24", confirmed: true, confirmedBy: "Site manager, Cavendish Construction" },
    { site: "DEOP Beacon Barracks Design and Build", contractor: "Lendlease Construction (Europe) Limited", postcode: "ST18 0AQ", trade: t, from: "2025-09-08", to: "2026-02-13", confirmed: true, confirmedBy: "Site manager, Lendlease" },
    { site: "NEA CDF Lot 2 Foss Basin", contractor: "BAM Nuttall Ltd", postcode: "LS11 9AT", trade: t, from: "2026-08-03", to: "2026-11-27", confirmed: true, confirmedBy: "Site manager, BAM Nuttall" },
  ];
}

export const TICKET_SUGGESTIONS = [
  "CPCS", "NPORS", "SMSTS", "SSSTS", "First aid at work", "Emergency first aid at work", "PASMA", "Asbestos awareness",
  "ECS card", "CISRS scaffolding", "Working at height", "Manual handling", "Abrasive wheels", "Confined spaces", "Street works (NRSWA)",
];

/**
 * Writes the timesheet into the work history: one entry per site, kept up to date as shifts are logged.
 * Entries stay unconfirmed until the site manager signs them off. Typed-in entries are left alone.
 */
export function historyWithShifts(history: WorkHistoryEntry[], shifts: Shift[]): WorkHistoryEntry[] {
  const fromShifts = summariseShifts(shifts);
  const kept = history.filter((h) => !h.siteId || !fromShifts.some((f) => f.siteId === h.siteId));
  const auto = fromShifts.map((f) => {
    const old = history.find((h) => h.siteId === f.siteId);
    return {
      site: f.site, contractor: f.contractor, postcode: f.postcode, trade: f.trade, from: f.from, to: f.to,
      confirmed: old?.confirmed ?? false, confirmedBy: old?.confirmedBy ?? "", siteId: f.siteId, hours: f.hours, days: f.days,
    };
  });
  return [...auto, ...kept];
}

/** Saves shifts and refreshes the work history from them in one step. */
export function saveShifts(fn: (shifts: Shift[]) => Shift[]) {
  update((st) => {
    const shifts = fn(st.shifts);
    return { ...st, shifts, profile: st.profile ? { ...st.profile, history: historyWithShifts(st.profile.history, shifts) } : st.profile };
  });
}
