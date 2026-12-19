// Rules for running a site day to day: the daily plan and 6am briefing, gate and crane bookings and their clashes,
// daywork sheets and variations, and codes for anonymous concerns.
// Pure functions only, shared by the web app and the future phone app.

// ---------- Time helpers ----------

/** "07:30" → 450 minutes after midnight. */
export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMin(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Two time ranges on the same day overlap (touching ends do not count). */
export function rangesOverlap(a: { start: string; end: string }, b: { start: string; end: string }): boolean {
  return toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
}

/** Every slot start between opening and closing, e.g. gate slots every 30 minutes from 07:30 to 17:00. */
export function slotsBetween(open: string, close: string, stepMin = 30): string[] {
  const out: string[] = [];
  for (let t = toMin(open); t + stepMin <= toMin(close); t += stepMin) out.push(fromMin(t));
  return out;
}

const dayMs = 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseDay = (day: string) => new Date(day + "T12:00:00");
export const addDays = (day: string, n: number) => iso(new Date(parseDay(day).getTime() + n * dayMs));

/** Monday to Friday of the week a day falls in. */
export function workWeek(day: string): string[] {
  const d = parseDay(day);
  const monday = addDays(day, -((d.getDay() + 6) % 7));
  return [0, 1, 2, 3, 4].map((n) => addDays(monday, n));
}

/** The next working day's Monday to Friday, for next week's forecast. */
export const nextWorkWeek = (day: string) => workWeek(addDays(workWeek(day)[0], 7));

// ---------- Daily plan and briefing ----------

/** Tags on plan items and bookings that weather rules and the briefing look at. */
export type WorkTag = "crane" | "concrete" | "roofing" | "mewp" | "external" | "hot-works" | "brickwork" | "deliveries";

export interface PlanItem { id: string; siteId: string; day: string; zone: string; company: string; activity: string; start: string; end: string; heads: number; tags: WorkTag[] }

/** The briefing goes out at 6am on the day it covers. */
export const BRIEFING_HOUR = 6;

export function briefingSendAt(day: string): Date {
  const d = parseDay(day);
  d.setHours(BRIEFING_HOUR, 0, 0, 0);
  return d;
}

export function briefingSent(day: string, now: Date, sentNowAt?: string | null): boolean {
  return !!sentNowAt || now.getTime() >= briefingSendAt(day).getTime();
}

/** Plan items grouped by zone, each zone's items in start order; zones in the order given, then any others. */
export function planByZone(items: PlanItem[], zoneOrder: string[] = []): { zone: string; items: PlanItem[] }[] {
  const zones = [...new Set([...zoneOrder.filter((z) => items.some((i) => i.zone === z)), ...items.map((i) => i.zone)])];
  return zones.map((zone) => ({ zone, items: items.filter((i) => i.zone === zone).sort((a, b) => toMin(a.start) - toMin(b.start)) }));
}

/** Two activities in the same zone at the same time, where one is hot works or a crane lift over the other's gang. */
export function planConflicts(items: PlanItem[]): [PlanItem, PlanItem][] {
  const out: [PlanItem, PlanItem][] = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.day !== b.day || a.zone !== b.zone || a.company === b.company || !rangesOverlap(a, b)) continue;
    const risky = (x: PlanItem) => x.tags.includes("hot-works") || x.tags.includes("crane");
    if (risky(a) || risky(b)) out.push([a, b]);
  }
  return out;
}

// ---------- Delivery, crane and hoist bookings ----------

export type BookingKind = "delivery" | "crane" | "hoist";
export type BookingStatus = "requested" | "approved" | "declined" | "arrived" | "turned-away";

export interface Booking {
  id: string;
  siteId: string;
  day: string;
  start: string;
  end: string;
  kind: BookingKind;
  /** Gate, crane or hoist id. A crane lift that needs the gate books both via `alsoGate`. */
  resource: string;
  alsoGate?: string;
  company: string;
  bookedBy: string;
  what: string;
  vehicle?: string;
  status: BookingStatus;
  note?: string;
}

const live = (b: Booking) => b.status !== "declined" && b.status !== "turned-away";

/** Bookings that hold the same gate, crane or hoist at the same time. */
export function bookingClashes(bookings: Booking[]): [Booking, Booking][] {
  const out: [Booking, Booking][] = [];
  const holds = (b: Booking) => [b.resource, ...(b.alsoGate ? [b.alsoGate] : [])];
  const xs = bookings.filter(live);
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
    const a = xs[i], b = xs[j];
    if (a.siteId === b.siteId && a.day === b.day && holds(a).some((r) => holds(b).includes(r)) && rangesOverlap(a, b)) out.push([a, b]);
  }
  return out;
}

/** The bookings a new request would clash with, so the form can warn before it is sent. */
export function clashesFor(req: Omit<Booking, "id" | "status">, bookings: Booking[]): Booking[] {
  const probe: Booking = { ...req, id: "__new__", status: "requested" };
  return bookingClashes([probe, ...bookings]).filter(([a, b]) => a.id === "__new__" || b.id === "__new__").map(([a, b]) => (a.id === "__new__" ? b : a));
}

/** Free slots for one resource on a day. */
export function freeSlots(bookings: Booking[], siteId: string, day: string, resource: string, open: string, close: string, lengthMin: number): string[] {
  const taken = bookings.filter((b) => live(b) && b.siteId === siteId && b.day === day && (b.resource === resource || b.alsoGate === resource));
  return slotsBetween(open, close, 30).filter((s) => toMin(s) + lengthMin <= toMin(close) && !taken.some((b) => rangesOverlap(b, { start: s, end: fromMin(toMin(s) + lengthMin) })));
}

// ---------- Daywork sheets and variations ----------

export interface DayworkLabour { name: string; trade: string; hours: number; rate: number }
export interface DayworkItem { text: string; cost: number }

export interface DayworkSheet {
  id: string;
  siteId: string;
  ref: string;
  day: string;
  company: string;
  zone: string;
  description: string;
  instructedBy: string;
  labour: DayworkLabour[];
  materials: DayworkItem[];
  plant: DayworkItem[];
  photos: string[];
  status: "draft" | "submitted" | "signed" | "rejected" | "valued";
  signedBy?: string;
  signedAt?: string;
  rejectReason?: string;
  variationId?: string;
}

/** Totals with the agreed percentage additions on materials and plant (e.g. 15% on materials). */
export function dayworkTotals(s: Pick<DayworkSheet, "labour" | "materials" | "plant">, add = { materials: 0.15, plant: 0.1 }) {
  const r = (n: number) => Math.round(n * 100) / 100;
  const hours = s.labour.reduce((a, l) => a + l.hours, 0);
  const labour = r(s.labour.reduce((a, l) => a + l.hours * l.rate, 0));
  const materials = r(s.materials.reduce((a, m) => a + m.cost, 0) * (1 + add.materials));
  const plant = r(s.plant.reduce((a, m) => a + m.cost, 0) * (1 + add.plant));
  return { hours, labour, materials, plant, total: r(labour + materials + plant) };
}

/** A sheet can only be signed on site within 7 days, with at least one photo and one labour line. */
export function canSignDaywork(s: DayworkSheet, today: string): { ok: boolean; why?: string } {
  if (s.status !== "submitted") return { ok: false, why: "Only submitted sheets can be signed" };
  if (!s.labour.length) return { ok: false, why: "Add who did the work and their hours" };
  if (!s.photos.length) return { ok: false, why: "Add at least one photo of the work" };
  if (parseDay(today).getTime() - parseDay(s.day).getTime() > 7 * dayMs) return { ok: false, why: "Sheets must be signed within 7 days of the work" };
  return { ok: true };
}

export type VariationStatus = "instructed" | "quoted" | "agreed" | "rejected";
export interface Variation { id: string; siteId: string; ref: string; title: string; company: string; instructedBy: string; at: string; status: VariationStatus; quote: number | null; agreed: number | null }

/** A variation's value: what's agreed, else the quote, else the signed daywork against it. */
export function variationValue(v: Variation, sheets: DayworkSheet[]): { value: number; basis: "agreed" | "quote" | "daywork" | "none" } {
  if (v.agreed != null) return { value: v.agreed, basis: "agreed" };
  if (v.quote != null) return { value: v.quote, basis: "quote" };
  const dw = sheets.filter((s) => s.variationId === v.id && (s.status === "signed" || s.status === "valued")).reduce((a, s) => a + dayworkTotals(s).total, 0);
  return dw ? { value: Math.round(dw * 100) / 100, basis: "daywork" } : { value: 0, basis: "none" };
}

// ---------- Anonymous concerns ----------

export type ConcernKind = "safety" | "bullying" | "welfare" | "pay" | "wellbeing" | "other";
/** A short code the reporter keeps, so they can see replies without giving their name. */
export function concernCode(seed: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let n = Math.abs(Math.floor(seed)) || 1, out = "";
  for (let i = 0; i < 6; i++) { out += chars[n % chars.length]; n = Math.floor(n / chars.length) + (i + 1) * 7919; }
  return out;
}
