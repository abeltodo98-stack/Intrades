// Rules for running a site day to day: the daily plan and 6am briefing, gate and crane bookings and their clashes,
// labour forecasts against what the programme needs, daywork sheets, subcontractor valuations with retention and
// CIS, Construction Act payment dates, weather that puts work at risk, and welfare ratings.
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

// ---------- Labour forecasting ----------

export interface LabourNeed { siteId: string; day: string; trade: string; heads: number }
export interface LabourForecast { siteId: string; day: string; trade: string; company: string; heads: number }

export interface LabourGap { day: string; trade: string; needed: number; forecast: number; gap: number }

/** For each day and trade the programme needs: how many subcontractors have forecast, and the shortfall (negative = short). */
export function labourGaps(needs: LabourNeed[], forecasts: LabourForecast[]): LabourGap[] {
  const keys = [...new Set([...needs, ...forecasts].map((x) => `${x.day}|${x.trade}`))];
  return keys.map((k) => {
    const [day, trade] = k.split("|");
    const needed = needs.filter((n) => n.day === day && n.trade === trade).reduce((a, n) => a + n.heads, 0);
    const forecast = forecasts.filter((f) => f.day === day && f.trade === trade).reduce((a, f) => a + f.heads, 0);
    return { day, trade, needed, forecast, gap: forecast - needed };
  }).sort((a, b) => a.day.localeCompare(b.day) || a.trade.localeCompare(b.trade));
}

/** Trades short on at least one day, worst first, with the days they are short. */
export function shortfalls(gaps: LabourGap[]): { trade: string; worst: number; days: string[] }[] {
  const by = new Map<string, { worst: number; days: string[] }>();
  for (const g of gaps) if (g.gap < 0) {
    const cur = by.get(g.trade) ?? { worst: 0, days: [] };
    by.set(g.trade, { worst: Math.min(cur.worst, g.gap), days: [...cur.days, g.day] });
  }
  return [...by].map(([trade, v]) => ({ trade, ...v })).sort((a, b) => a.worst - b.worst);
}

/** Subcontractors who have not forecast next week yet. */
export function missingForecasts(companies: string[], forecasts: LabourForecast[], days: string[]): string[] {
  return companies.filter((c) => !forecasts.some((f) => f.company === c && days.includes(f.day)));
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

// ---------- Payments: applications, valuations, retention and CIS ----------

/** CIS status from HMRC's verification: gross payment 0%, registered 20%, not verified 30%. */
export type CisStatus = "gross" | "net" | "unverified";
export const CIS_RATE: Record<CisStatus, number> = { gross: 0, net: 0.2, unverified: 0.3 };
export const CIS_LABEL: Record<CisStatus, string> = { gross: "Gross payment (0%)", net: "Registered (20%)", unverified: "Not verified (30%)" };

export interface ValuationInput {
  /** Cumulative value of work done to date, as valued by the principal contractor. */
  grossToDate: number;
  /** The part of it that is materials the subcontractor bought (no CIS on these). */
  materialsToDate: number;
  prevGrossToDate: number;
  prevMaterialsToDate: number;
  retentionPct: number;
  cis: CisStatus;
}

/**
 * This period's payment: cumulative value less retention, less what was certified before, less CIS on the labour part.
 * CIS is taken off the payment after VAT and the subcontractor's own materials are removed.
 */
export function valuation(v: ValuationInput) {
  const r = (n: number) => Math.round(n * 100) / 100;
  const keep = 1 - v.retentionPct / 100;
  const retentionHeld = r(v.grossToDate * (v.retentionPct / 100));
  const netToDate = r(v.grossToDate * keep);
  const prevNet = r(v.prevGrossToDate * keep);
  const thisPeriod = r(netToDate - prevNet);
  const materials = r(Math.max(0, (v.materialsToDate - v.prevMaterialsToDate) * keep));
  const cisBase = r(Math.max(0, thisPeriod - materials));
  const cisDeduction = r(cisBase * CIS_RATE[v.cis]);
  return { retentionHeld, netToDate, prevNet, thisPeriod, materials, cisBase, cisDeduction, payable: r(thisPeriod - cisDeduction) };
}

export interface PaymentTerms { dueDays: number; finalDays: number; payLessDays: number; noticeDays: number }
/** Common subcontract terms: due 7 days after the application, paid within 28 days of due, pay-less notice 7 days before. */
export const DEFAULT_TERMS: PaymentTerms = { dueDays: 7, finalDays: 21, payLessDays: 7, noticeDays: 5 };

/** Construction Act dates from the application date. */
export function paymentDates(appliedOn: string, t: PaymentTerms = DEFAULT_TERMS) {
  const due = addDays(appliedOn, t.dueDays);
  const finalDate = addDays(due, t.finalDays);
  return { due, paymentNoticeBy: addDays(due, t.noticeDays), payLessBy: addDays(finalDate, -t.payLessDays), finalDate };
}

export type ApplicationStatus = "draft" | "submitted" | "valued" | "pay-less" | "paid";

/** What needs doing next on an application, and by when. */
export function nextPaymentStep(a: { appliedOn: string; status: ApplicationStatus; noticeSent: boolean }, today: string, t: PaymentTerms = DEFAULT_TERMS): { text: string; by: string; overdue: boolean } | null {
  if (a.status === "paid" || a.status === "draft") return null;
  const d = paymentDates(a.appliedOn, t);
  const step = a.status === "submitted" && !a.noticeSent ? { text: "Payment notice", by: d.paymentNoticeBy } : a.status === "submitted" || a.status === "valued" ? { text: "Last day for a pay-less notice", by: d.payLessBy } : { text: "Final date for payment", by: d.finalDate };
  if (a.status === "valued" && today > d.payLessBy) return { text: "Final date for payment", by: d.finalDate, overdue: today > d.finalDate };
  return { ...step, overdue: today > step.by };
}

// ---------- Weather ----------

export interface WeatherHour { time: string; tempC: number; windMph: number; gustMph: number; rainMm: number }

export interface WeatherRule { id: string; label: string; tags: WorkTag[]; measure: "gustMph" | "windMph" | "tempC" | "rainMm"; caution: number; stop: number; below?: boolean; advice: string }

/**
 * Default limits. They are starting points: each site sets its own from the lift plan, the crane and MEWP makers'
 * limits and the concrete or mortar specification.
 * MEWPs: 12.5 m/s (28 mph) is the usual design limit under BS EN 280.
 */
export const WEATHER_RULES: WeatherRule[] = [
  { id: "crane", label: "Crane lifts", tags: ["crane"], measure: "gustMph", caution: 30, stop: 38, advice: "Check the anemometer before each lift. Large panels and sheets catch the wind first." },
  { id: "mewp", label: "MEWPs and cherry pickers", tags: ["mewp"], measure: "gustMph", caution: 22, stop: 28, advice: "28 mph (12.5 m/s) is the usual design limit. Wind is stronger higher up." },
  { id: "roofing", label: "Roofing and cladding sheets", tags: ["roofing"], measure: "gustMph", caution: 20, stop: 26, advice: "Secure loose sheets and materials on the roof." },
  { id: "concrete", label: "Concrete pours", tags: ["concrete"], measure: "tempC", caution: 5, stop: 2, below: true, advice: "Protect fresh concrete from frost. Check the mix and curing plan." },
  { id: "brickwork", label: "Brickwork and mortar", tags: ["brickwork"], measure: "tempC", caution: 5, stop: 3, below: true, advice: "Don't lay below 3°C and falling. Cover new work overnight." },
  { id: "rain", label: "External painting, screeds and roofing", tags: ["external", "roofing"], measure: "rainMm", caution: 0.5, stop: 2, advice: "Cover materials and reschedule finishes that need a dry day." },
  { id: "ice", label: "Slips on access routes", tags: [], measure: "tempC", caution: 2, stop: 0, below: true, advice: "Grit walkways, ramps and scaffold boards before the 7:30 start." },
];

export interface WeatherRisk { rule: WeatherRule; level: "caution" | "stop"; from: string; to: string; peak: number }

const levelOf = (rule: WeatherRule, v: number): "caution" | "stop" | null =>
  rule.below ? (v <= rule.stop ? "stop" : v <= rule.caution ? "caution" : null) : (v >= rule.stop ? "stop" : v >= rule.caution ? "caution" : null);

/** Runs of hours where a rule is breached, each with its worst level and peak value. Working hours only by default. */
export function weatherRisks(hours: WeatherHour[], rules: WeatherRule[] = WEATHER_RULES, workFrom = 7, workTo = 18): WeatherRisk[] {
  const out: WeatherRisk[] = [];
  const work = hours.filter((h) => { const hr = new Date(h.time).getHours(); return hr >= workFrom && hr < workTo; });
  for (const rule of rules) {
    let cur: WeatherRisk | null = null;
    let prev: string | null = null;
    for (const h of work) {
      const v = h[rule.measure];
      const lv = levelOf(rule, v);
      const contiguous = prev && new Date(h.time).getTime() - new Date(prev).getTime() <= 3_600_000;
      if (lv && cur && contiguous) {
        cur.to = h.time;
        if (lv === "stop") cur.level = "stop";
        cur.peak = rule.below ? Math.min(cur.peak, v) : Math.max(cur.peak, v);
      } else if (lv) {
        if (cur) out.push(cur);
        cur = { rule, level: lv, from: h.time, to: h.time, peak: v };
      } else if (cur) { out.push(cur); cur = null; }
      prev = h.time;
    }
    if (cur) out.push(cur);
  }
  return out;
}

/** Planned work or bookings that fall inside a weather risk window, so they can be flagged or moved. */
export function workAtRisk<T extends { day: string; start: string; end: string; tags: WorkTag[] }>(items: T[], risks: WeatherRisk[]): { item: T; risk: WeatherRisk }[] {
  const out: { item: T; risk: WeatherRisk }[] = [];
  for (const item of items) for (const risk of risks) {
    if (!risk.rule.tags.some((t) => item.tags.includes(t))) continue;
    const f = new Date(risk.from), to = new Date(risk.to);
    const day = iso(f);
    const win = { start: fromMin(f.getHours() * 60), end: fromMin(to.getHours() * 60 + 60) };
    if (item.day === day && rangesOverlap(item, win)) out.push({ item, risk });
  }
  return out;
}

/** Tags a booking implies: crane lifts are crane work, deliveries are deliveries. */
export const bookingTags = (b: Pick<Booking, "kind">): WorkTag[] => (b.kind === "crane" ? ["crane"] : b.kind === "hoist" ? [] : ["deliveries"]);

export const mph = (ms: number) => Math.round(ms * 2.23694);

// ---------- Welfare ----------

export const WELFARE_FACILITIES = ["Toilets", "Drying room", "Canteen and hot food", "Hot water and handwash", "Cleanliness", "Somewhere quiet to rest"] as const;
export type Facility = (typeof WELFARE_FACILITIES)[number];
export interface WelfareRating { siteId: string; by: string; at: string; scores: Partial<Record<Facility, number>> }

/** Average stars per facility and overall, from the latest rating by each person. */
export function welfareScores(ratings: WelfareRating[], siteId: string): { overall: number | null; count: number; byFacility: { facility: Facility; avg: number | null }[] } {
  const latest = new Map<string, WelfareRating>();
  for (const r of ratings.filter((x) => x.siteId === siteId).sort((a, b) => a.at.localeCompare(b.at))) latest.set(r.by, r);
  const rs = [...latest.values()];
  const avg = (ns: number[]) => (ns.length ? Math.round((ns.reduce((a, n) => a + n, 0) / ns.length) * 10) / 10 : null);
  const byFacility = WELFARE_FACILITIES.map((facility) => ({ facility, avg: avg(rs.map((r) => r.scores[facility]).filter((n): n is number => typeof n === "number")) }));
  return { overall: avg(byFacility.map((f) => f.avg).filter((n): n is number => n != null)), count: rs.length, byFacility };
}

export type ConcernKind = "safety" | "bullying" | "welfare" | "pay" | "wellbeing" | "other";
/** A short code the reporter keeps, so they can see replies without giving their name. */
export function concernCode(seed: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let n = Math.abs(Math.floor(seed)) || 1, out = "";
  for (let i = 0; i < 6; i++) { out += chars[n % chars.length]; n = Math.floor(n / chars.length) + (i + 1) * 7919; }
  return out;
}
