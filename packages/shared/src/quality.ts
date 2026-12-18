// Quality and safety hub: site locations and their QR codes, inspection and test plans (ITPs) with hold points,
// permits to work, incidents and RIDDOR, scored audits, fire and first aid checks, equipment inspections,
// handover readiness and the weekly report. Pure rules, shared by web and the future app.
import { daysFrom, expiryState, type ExpiryState } from "./firm.ts";

const DAY = 86_400_000;

// ---------- Locations and QR codes ----------

export type LocationKind = "block" | "level" | "zone" | "room" | "area";

/** A place on site that gets a printed QR code: a block, a floor, a zone, a room or an outside area. */
export interface SiteLocation { id: string; siteId: string; parentId: string | null; name: string; kind: LocationKind }

/** "Block C › Level 3 › Riser 2", walking up from the location to the top of the tree. */
export function locationPath(locs: SiteLocation[], id: string | null | undefined, sep = " › "): string {
  const names: string[] = [];
  let cur = locs.find((l) => l.id === id);
  for (let guard = 0; cur && guard < 20; guard++) {
    names.unshift(cur.name);
    cur = cur.parentId ? locs.find((l) => l.id === cur!.parentId) : undefined;
  }
  return names.join(sep);
}

/** The location and everything inside it, so a floor's page also shows issues raised in its rooms. */
export function locationAndChildren(locs: SiteLocation[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) for (const l of locs) if (l.parentId === out[i] && !out.includes(l.id)) out.push(l.id);
  return out;
}

/** The location and the ones above it, so a permit for Level 3 also shows in each room on Level 3. */
export function locationAndParents(locs: SiteLocation[], id: string): string[] {
  const out: string[] = [];
  let cur = locs.find((l) => l.id === id);
  for (let guard = 0; cur && guard < 20; guard++) {
    out.push(cur.id);
    cur = cur.parentId ? locs.find((l) => l.id === cur!.parentId) : undefined;
  }
  return out;
}

/** True when two locations overlap: the same place, or one is inside the other. */
export function locationsOverlap(locs: SiteLocation[], a: string, b: string): boolean {
  return locationAndParents(locs, a).includes(b) || locationAndParents(locs, b).includes(a);
}

/** The web address a location's QR code opens. Phones open it straight from the camera app. */
export function qrUrl(origin: string, locationId: string): string {
  return `${origin.replace(/\/$/, "")}/q/${encodeURIComponent(locationId)}`;
}

/** The location id from a scanned code: a full Intrades link, a path, or the bare code printed under the QR. */
export function parseScan(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const m = t.match(/\/q\/([A-Za-z0-9_-]+)/);
  if (m) return decodeURIComponent(m[1]);
  if (/^[A-Za-z0-9_-]{2,40}$/.test(t)) return t;
  return null;
}

// ---------- Inspection and test plans (ITPs) ----------

/** Hold: work stops until it is signed. Witness: the inspector is told and may attend. Review: paperwork checked. */
export type ItpPointKind = "hold" | "witness" | "review";

export interface ItpStep { id: string; text: string; kind: ItpPointKind; by: "subcontractor" | "qc" | "client" }

export interface ItpSignoff { stepId: string; locationId: string; by: string; at: string; result: "accepted" | "rejected"; note: string; photo?: string | null }

/** Where each step stands in one location. The latest sign-off for that step and place wins. */
export function itpStatus(steps: ItpStep[], signoffs: ItpSignoff[], locationId: string): { step: ItpStep; state: "accepted" | "rejected" | "pending"; last?: ItpSignoff }[] {
  return steps.map((step) => {
    const mine = signoffs.filter((s) => s.stepId === step.id && s.locationId === locationId).sort((a, b) => a.at.localeCompare(b.at));
    const last = mine[mine.length - 1];
    return { step, state: last ? last.result : "pending", last };
  });
}

/**
 * Whether an area can be closed up (boarded, screeded, covered): every hold point up to and including the last
 * hold point must be accepted, in order. Returns the first hold point blocking it.
 */
export function canCloseUp(steps: ItpStep[], signoffs: ItpSignoff[], locationId: string): { ok: boolean; blockedBy: ItpStep | null } {
  for (const row of itpStatus(steps, signoffs, locationId)) {
    if (row.step.kind === "hold" && row.state !== "accepted") return { ok: false, blockedBy: row.step };
  }
  return { ok: true, blockedBy: null };
}

/** Accepted steps out of all steps, for a progress bar. */
export function itpProgress(steps: ItpStep[], signoffs: ItpSignoff[], locationId: string): { done: number; total: number; percent: number } {
  const done = itpStatus(steps, signoffs, locationId).filter((r) => r.state === "accepted").length;
  return { done, total: steps.length, percent: steps.length ? Math.round((done / steps.length) * 100) : 0 };
}

// ---------- Permits to work ----------

export type PermitTypeId = "hot-works" | "height" | "confined-space" | "excavation" | "electrical-isolation" | "lifting" | "roof-access";

export interface PermitType { id: PermitTypeId; name: string; icon: string; maxHours: number; checks: string[]; fireWatchMins?: number }

/**
 * Permit types and the checks before issuing, from HSE guidance (HSG250 permit-to-work systems, INDG258 confined
 * spaces, HSG47 underground services) and common UK principal contractor forms. A permit lasts one shift at most.
 */
export const PERMIT_TYPES: PermitType[] = [
  { id: "hot-works", name: "Hot works", icon: "🔥", maxHours: 10, fireWatchMins: 60, checks: ["Combustibles cleared or covered within 10m", "Fire extinguisher at the work point", "Fire alarm heads isolated only with the fire marshal's agreement", "Sprinklers and detection status agreed", "Fire watch arranged for 60 minutes after work stops", "Operative trained in the equipment used"] },
  { id: "height", name: "Working at height", icon: "🪜", maxHours: 10, checks: ["Rescue plan in place and briefed", "Edge protection or nets in place where possible", "Harness and lanyard inspected and in date", "Exclusion zone below set up", "Weather checked (wind limits for MEWPs)", "Operatives hold the right ticket (IPAF, PASMA)"] },
  { id: "confined-space", name: "Confined space entry", icon: "🕳️", maxHours: 8, checks: ["Atmosphere tested and logged (O₂, flammables, toxics)", "Gas monitor worn by every entrant", "Top person stationed at the entry throughout", "Rescue equipment and trained rescue team on standby", "Forced ventilation running", "Isolations in place and locked off"] },
  { id: "excavation", name: "Excavation and digging", icon: "⛏️", maxHours: 10, checks: ["Service drawings checked", "Area scanned with CAT and Genny before digging", "Services marked on the ground", "Hand dig within 500mm of known services", "Edge protection and safe access to the dig", "Inspection at the start of every shift recorded"] },
  { id: "electrical-isolation", name: "Electrical isolation", icon: "⚡", maxHours: 10, checks: ["Circuit identified on drawings and at the board", "Isolated and locked off with a personal lock", "Proved dead with an approved voltage indicator", "Warning notices fixed at the point of isolation", "Only competent persons working on the system"] },
  { id: "lifting", name: "Lifting operation", icon: "🏗️", maxHours: 10, checks: ["Lift plan written by an appointed person", "Crane or hoist thoroughly examined (in date)", "Slinger/signaller named and ticketed", "Lifting accessories in date and tagged", "Exclusion zone and wind speed checked"] },
  { id: "roof-access", name: "Roof access", icon: "🏠", maxHours: 10, checks: ["Fragile surfaces marked and covered", "Edge protection in place", "Safe access route agreed", "Weather checked"] },
];

export function permitType(id: string): PermitType | undefined {
  return PERMIT_TYPES.find((p) => p.id === id);
}

export interface PermitLike { id: string; typeId: PermitTypeId; locationId: string; from: string; to: string; closedAt: string | null; suspended?: boolean }

export type PermitState = "active" | "ending" | "expired" | "closed" | "suspended" | "not-started";

/** Where a permit stands now. "Ending" means less than an hour left, so the holder can close it out or ask to extend. */
export function permitState(p: PermitLike, now: Date = new Date()): PermitState {
  if (p.closedAt) return "closed";
  if (p.suspended) return "suspended";
  const t = now.getTime();
  if (t < new Date(p.from).getTime()) return "not-started";
  const end = new Date(p.to).getTime();
  if (t >= end) return "expired";
  if (end - t <= 60 * 60_000) return "ending";
  return "active";
}

/** Live permits: active, ending soon, or overdue for closing (expired but not closed out). */
export function livePermits<T extends PermitLike>(list: T[], now: Date = new Date()): T[] {
  return list.filter((p) => ["active", "ending", "expired", "not-started"].includes(permitState(p, now)));
}

/** Pairs of permit types that must never run in the same place at the same time. */
const INCOMPATIBLE: [PermitTypeId, PermitTypeId][] = [["hot-works", "confined-space"], ["hot-works", "excavation"], ["electrical-isolation", "hot-works"]];

/**
 * Clashes with live permits for a new permit: same or overlapping location and overlapping times. Incompatible
 * pairs (hot works in a confined space) are "stop"; any other overlap is "warn" so the permit issuer coordinates them.
 */
export function permitClashes<T extends PermitLike>(existing: T[], next: Omit<PermitLike, "id" | "closedAt">, locs: SiteLocation[], now: Date = new Date()): { permit: T; level: "stop" | "warn" }[] {
  const a0 = new Date(next.from).getTime();
  const a1 = new Date(next.to).getTime();
  return existing
    .filter((p) => !p.closedAt && permitState(p, now) !== "expired")
    .filter((p) => new Date(p.from).getTime() < a1 && a0 < new Date(p.to).getTime())
    .filter((p) => locationsOverlap(locs, p.locationId, next.locationId))
    .map((p) => ({ permit: p, level: INCOMPATIBLE.some(([x, y]) => (x === p.typeId && y === next.typeId) || (y === p.typeId && x === next.typeId)) ? "stop" as const : "warn" as const }));
}

/** Longest a permit may run: its type's limit, ending at most at the end of the given time. */
export function permitEnd(typeId: PermitTypeId, from: Date): Date {
  const t = permitType(typeId);
  return new Date(from.getTime() + (t?.maxHours ?? 8) * 3_600_000);
}

// ---------- Incidents and RIDDOR ----------

export type IncidentKind = "near-miss" | "unsafe-condition" | "unsafe-act" | "first-aid" | "accident" | "dangerous-occurrence" | "environmental";

export const INCIDENT_KINDS: { id: IncidentKind; label: string; icon: string; hint: string }[] = [
  { id: "near-miss", label: "Near miss", icon: "⚠️", hint: "Nobody hurt, but it could have been" },
  { id: "unsafe-condition", label: "Unsafe condition", icon: "🚧", hint: "Something on site that could hurt someone" },
  { id: "unsafe-act", label: "Unsafe act", icon: "🙅", hint: "Someone working in an unsafe way" },
  { id: "first-aid", label: "First aid", icon: "🩹", hint: "Minor injury treated on site" },
  { id: "accident", label: "Accident with injury", icon: "🚑", hint: "Injury needing more than first aid, or time off" },
  { id: "dangerous-occurrence", label: "Dangerous occurrence", icon: "💥", hint: "Such as a scaffold collapse, crane failure or hitting a live cable" },
  { id: "environmental", label: "Environmental", icon: "🌱", hint: "Spill, dust, noise or waste problem" },
];

export interface RiddorInput { kind: IncidentKind; fatal?: boolean; specifiedInjury?: boolean; daysOff?: number; occurredAt: string }

/**
 * Whether HSE must be told under RIDDOR 2013, and by when. Deaths, specified injuries (fractures other than
 * fingers and toes, amputations, serious burns, loss of sight and so on) and dangerous occurrences: without delay,
 * and the report within 10 days. Over 7 days off work: within 15 days. Over 3 days: record only, no report.
 */
export function riddorCheck(i: RiddorInput): { reportable: boolean; recordOnly: boolean; deadline: string | null; reason: string } {
  const by = (days: number) => new Date(new Date(i.occurredAt).getTime() + days * DAY).toISOString().slice(0, 10);
  if (i.fatal) return { reportable: true, recordOnly: false, deadline: by(10), reason: "A death at work: tell HSE without delay, report within 10 days." };
  if (i.kind === "dangerous-occurrence") return { reportable: true, recordOnly: false, deadline: by(10), reason: "Dangerous occurrence: tell HSE without delay, report within 10 days." };
  if (i.specifiedInjury) return { reportable: true, recordOnly: false, deadline: by(10), reason: "Specified injury: tell HSE without delay, report within 10 days." };
  const off = i.daysOff ?? 0;
  if (off > 7) return { reportable: true, recordOnly: false, deadline: by(15), reason: "Off work for more than 7 days: report to HSE within 15 days of the accident." };
  if (off > 3) return { reportable: false, recordOnly: true, deadline: null, reason: "Off work for more than 3 days: record it in the accident book, no report to HSE." };
  return { reportable: false, recordOnly: false, deadline: null, reason: "Not reportable under RIDDOR." };
}

// ---------- Audits ----------

export type AuditAnswer = "yes" | "no" | "na";

/** Percentage of "yes" answers, leaving out N/A. Unanswered questions count as not met. */
export function auditScore(answers: AuditAnswer[]): number {
  const counted = answers.filter((a) => a !== "na");
  if (!counted.length) return 100;
  return Math.round((counted.filter((a) => a === "yes").length / counted.length) * 100);
}

export function auditRating(score: number): { label: string; tone: "good" | "warn" | "bad" } {
  if (score >= 90) return { label: "Good", tone: "good" };
  if (score >= 75) return { label: "Satisfactory", tone: "warn" };
  if (score >= 60) return { label: "Needs improvement", tone: "bad" };
  return { label: "Poor", tone: "bad" };
}

// ---------- Equipment, fire and first aid checks ----------

export type CheckGroup = "equipment" | "fire" | "first-aid";

export interface CheckType { id: string; name: string; group: CheckGroup; intervalDays: number; basis: string; icon: string }

/**
 * Statutory and good-practice inspection intervals on a UK site. Scaffolds every 7 days (Work at Height
 * Regulations 2005), lifting equipment for people every 6 months and accessories every 6 months (LOLER 1998),
 * excavations each shift (CDM 2015 reg 22), weekly fire alarm tests (BS 5839-1), monthly extinguisher checks
 * (BS 5306-3), monthly emergency lighting (BS 5266-1), 110V tools every 3 months (HSE INDG236).
 */
export const CHECK_TYPES: CheckType[] = [
  { id: "scaffold", name: "Scaffold inspection", group: "equipment", intervalDays: 7, basis: "Work at Height Regs: every 7 days and after bad weather", icon: "🪜" },
  { id: "harness", name: "Harness and lanyard detailed inspection", group: "equipment", intervalDays: 182, basis: "BS 8437: detailed inspection every 6 months, pre-use check daily", icon: "🦺" },
  { id: "mewp", name: "MEWP thorough examination", group: "equipment", intervalDays: 182, basis: "LOLER: every 6 months (lifts people)", icon: "🏗️" },
  { id: "hoist", name: "Passenger hoist thorough examination", group: "equipment", intervalDays: 182, basis: "LOLER: every 6 months (lifts people)", icon: "🛗" },
  { id: "crane", name: "Crane thorough examination", group: "equipment", intervalDays: 365, basis: "LOLER: every 12 months (lifting goods only)", icon: "🏗️" },
  { id: "lifting-accessory", name: "Lifting accessories (chains, slings, shackles)", group: "equipment", intervalDays: 182, basis: "LOLER: every 6 months", icon: "⛓️" },
  { id: "pat", name: "110V tools and leads (PAT)", group: "equipment", intervalDays: 91, basis: "HSE INDG236: every 3 months on construction sites", icon: "🔌" },
  { id: "ladder", name: "Ladders and stepladders detailed check", group: "equipment", intervalDays: 7, basis: "HSE INDG455: pre-use daily, detailed check weekly", icon: "🪜" },
  { id: "excavation", name: "Excavation inspection", group: "equipment", intervalDays: 1, basis: "CDM 2015 reg 22: start of every shift", icon: "⛏️" },
  { id: "plant", name: "Plant weekly inspection", group: "equipment", intervalDays: 7, basis: "PUWER: weekly by a competent person, daily pre-use", icon: "🚜" },
  { id: "fire-alarm", name: "Fire alarm test", group: "fire", intervalDays: 7, basis: "BS 5839-1: weekly test from a different call point", icon: "🔔" },
  { id: "extinguisher", name: "Fire point and extinguisher check", group: "fire", intervalDays: 30, basis: "BS 5306-3: monthly visual check, yearly service", icon: "🧯" },
  { id: "emergency-light", name: "Emergency lighting test", group: "fire", intervalDays: 30, basis: "BS 5266-1: monthly flick test", icon: "💡" },
  { id: "escape-route", name: "Escape routes and signs walk", group: "fire", intervalDays: 1, basis: "JCoP Fire Prevention on Construction Sites: daily", icon: "🚪" },
  { id: "first-aid-kit", name: "First aid kit check", group: "first-aid", intervalDays: 30, basis: "HSE L74: check contents regularly (monthly is common)", icon: "🩹" },
  { id: "eyewash", name: "Eyewash station check", group: "first-aid", intervalDays: 30, basis: "Check seals and expiry monthly", icon: "👁️" },
  { id: "defib", name: "Defibrillator check", group: "first-aid", intervalDays: 7, basis: "Manufacturer: weekly status light, pads and battery in date", icon: "❤️" },
];

export function checkType(id: string): CheckType | undefined {
  return CHECK_TYPES.find((c) => c.id === id);
}

/** Next due date (YYYY-MM-DD) from the last check and the check's interval. */
export function nextDue(lastChecked: string, intervalDays: number): string {
  const d = new Date(lastChecked.slice(0, 10) + "T12:00:00Z");
  return new Date(d.getTime() + intervalDays * DAY).toISOString().slice(0, 10);
}

/**
 * Due state for an inspection: expired when overdue, expiring when due within the warning window. The window
 * scales with the interval (a day for daily checks, 2 days for weekly, 2 weeks for 6-monthly).
 */
export function checkDueState(lastChecked: string | null, intervalDays: number, now: Date = new Date()): { state: ExpiryState; due: string | null; days: number | null } {
  if (!lastChecked) return { state: "missing", due: null, days: null };
  const due = nextDue(lastChecked, intervalDays);
  const warn = intervalDays <= 1 ? 0 : intervalDays <= 7 ? 2 : intervalDays <= 31 ? 5 : 14;
  return { state: expiryState(due, now, warn), due, days: daysFrom(due, now) };
}

// ---------- Handover readiness ----------

export interface HandoverInput { openSnags: number; itpAccepted: number; itpTotal: number; holdPointsOpen: number; certsReceived: number; certsNeeded: number }

/** How ready an area is to hand over, and what's stopping it, in plain words. */
export function handoverReadiness(i: HandoverInput): { percent: number; ready: boolean; blockers: string[] } {
  const blockers: string[] = [];
  if (i.openSnags) blockers.push(`${i.openSnags} snag${i.openSnags === 1 ? "" : "s"} still open`);
  if (i.holdPointsOpen) blockers.push(`${i.holdPointsOpen} hold point${i.holdPointsOpen === 1 ? "" : "s"} not signed`);
  if (i.certsReceived < i.certsNeeded) blockers.push(`${i.certsNeeded - i.certsReceived} certificate${i.certsNeeded - i.certsReceived === 1 ? "" : "s"} missing`);
  const parts = [i.itpTotal ? i.itpAccepted / i.itpTotal : 1, i.certsNeeded ? i.certsReceived / i.certsNeeded : 1, i.openSnags ? Math.max(0, 1 - i.openSnags / 10) : 1];
  const percent = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
  return { percent: blockers.length ? Math.min(percent, 99) : 100, ready: !blockers.length, blockers };
}

// ---------- Weekly report and trends ----------

/** Monday to Sunday of the week containing `day` (YYYY-MM-DD). */
export function weekOf(day: string): { from: string; to: string } {
  const d = new Date(day + "T12:00:00Z");
  const back = (d.getUTCDay() + 6) % 7;
  const from = new Date(d.getTime() - back * DAY);
  return { from: from.toISOString().slice(0, 10), to: new Date(from.getTime() + 6 * DAY).toISOString().slice(0, 10) };
}

const inRange = (iso: string | null | undefined, from: string, to: string) => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;

export interface TrendIssue { raisedAt: string; closedAt?: string | null; state: string }

/** Raised and closed counts for each of the last `weeks` weeks, oldest first, for a trend chart. */
export function issueTrend(issues: TrendIssue[], today: string, weeks = 6): { week: string; raised: number; closed: number }[] {
  const out: { week: string; raised: number; closed: number }[] = [];
  const { from } = weekOf(today);
  for (let w = weeks - 1; w >= 0; w--) {
    const start = new Date(new Date(from + "T12:00:00Z").getTime() - w * 7 * DAY).toISOString().slice(0, 10);
    const end = new Date(new Date(start + "T12:00:00Z").getTime() + 6 * DAY).toISOString().slice(0, 10);
    out.push({ week: start, raised: issues.filter((i) => inRange(i.raisedAt, start, end)).length, closed: issues.filter((i) => inRange(i.closedAt, start, end)).length });
  }
  return out;
}

export interface WeeklyInput {
  from: string;
  to: string;
  issues: (TrendIssue & { severity: string; company: string })[];
  incidents: { at: string; kind: IncidentKind }[];
  permits: { from: string }[];
  audits: { at: string; score: number }[];
  inspections: { at: string }[];
  talks: { at: string; sentTo: number; acknowledged: number }[];
}

/** The numbers for the weekly client report. */
export function weeklyStats(i: WeeklyInput) {
  const r = <T,>(list: T[], key: (x: T) => string | null | undefined) => list.filter((x) => inRange(key(x), i.from, i.to));
  const audits = r(i.audits, (a) => a.at);
  const talks = r(i.talks, (t) => t.at);
  const incidents = r(i.incidents, (x) => x.at);
  const open = i.issues.filter((x) => x.state !== "closed" && x.raisedAt.slice(0, 10) <= i.to);
  return {
    raised: r(i.issues, (x) => x.raisedAt).length,
    closed: r(i.issues, (x) => x.closedAt).length,
    openAtEnd: open.length,
    highOpen: open.filter((x) => x.severity === "high").length,
    nearMisses: incidents.filter((x) => x.kind === "near-miss" || x.kind === "unsafe-condition" || x.kind === "unsafe-act").length,
    accidents: incidents.filter((x) => x.kind === "accident" || x.kind === "dangerous-occurrence").length,
    firstAid: incidents.filter((x) => x.kind === "first-aid").length,
    permits: r(i.permits, (p) => p.from).length,
    inspections: r(i.inspections, (x) => x.at).length,
    auditAvg: audits.length ? Math.round(audits.reduce((a, b) => a + b.score, 0) / audits.length) : null,
    talkReadRate: talks.length ? Math.round((talks.reduce((a, b) => a + b.acknowledged, 0) / Math.max(1, talks.reduce((a, b) => a + b.sentTo, 0))) * 100) : null,
  };
}

// ---------- Offline queue ----------

export interface Queued { id: string; at: string; text: string }

/** Adds a change made with no signal to the queue, oldest first, without duplicates. */
export function enqueue(queue: Queued[], item: Queued): Queued[] {
  return queue.some((q) => q.id === item.id) ? queue : [...queue, item].sort((a, b) => a.at.localeCompare(b.at));
}
