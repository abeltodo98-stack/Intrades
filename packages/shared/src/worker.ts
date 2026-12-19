// Worker tools: one-tap apply, alerts for nearby sites, site inductions and timesheets.
// Pure functions so the web app and the future Expo app share the same rules.
import type { Site } from "./types.ts";
import { buildingType, distanceMiles, isLikelyHiring } from "./sites.ts";
import { likelyTrades } from "./trades.ts";

const DAY = 86_400_000;

/** A readable firm name: notices for joint awards list every firm, comma separated. */
export function leadFirm(name: string): string {
  const parts = name.split(/\s*,\s*(?=[A-Z])/).filter(Boolean);
  return parts.length > 1 ? `${parts[0]} and ${parts.length - 1} other firm${parts.length > 2 ? "s" : ""}` : name.trim();
}

/* ---------- One-tap apply ---------- */

/** The parts of a profile that decide whether a firm can take an application seriously. */
export interface ApplyProfile {
  photo: string | null;
  mainTrade: string;
  trades: string[];
  cscsNumber: string;
  rightToWork: "not-provided" | "pending" | "verified";
  /** Cleaners who signed up without a CSCS card: they only apply for work that doesn't need one. */
  noCscsCleaner?: boolean;
}

/** What has to be on a profile before one tap can send it. Empty means ready. */
export function applyBlockers(p: ApplyProfile): string[] {
  const missing: string[] = [];
  if (!p.photo) missing.push("Photo");
  if (!p.mainTrade) missing.push("Main trade");
  if (!p.cscsNumber && !p.noCscsCleaner) missing.push("CSCS card");
  if (p.rightToWork === "not-provided") missing.push("Right to work");
  return missing;
}

/** The trade to apply as: the main trade if the site needs it, else another of the worker's trades it needs, else the main trade. */
export function tradeForSite(site: Pick<Site, "category" | "name" | "description">, p: Pick<ApplyProfile, "mainTrade" | "trades">): string {
  const need = likelyTrades(site);
  if (p.mainTrade && need.includes(p.mainTrade)) return p.mainTrade;
  return p.trades.find((t) => need.includes(t)) ?? p.mainTrade;
}

/* ---------- Alerts ---------- */

export interface AlertPrefs {
  centre: { lat: number; lng: number } | null;
  radiusMiles: number;
  trades: string[];
}

/**
 * Sites worth an alert: within the worker's travel distance, likely to need one of their trades,
 * and in the phase when crews are taken on. Newest start first.
 */
export function alertSites(sites: Site[], prefs: AlertPrefs, now: Date = new Date()): (Site & { distance: number; matched: string[] })[] {
  if (!prefs.centre || !prefs.trades.length) return [];
  const out: (Site & { distance: number; matched: string[] })[] = [];
  for (const s of sites) {
    if (!isLikelyHiring(s, now)) continue;
    const distance = distanceMiles(prefs.centre, s);
    if (distance > prefs.radiusMiles) continue;
    const need = likelyTrades(s);
    const matched = prefs.trades.filter((t) => need.includes(t));
    if (!matched.length) continue;
    out.push({ ...s, distance, matched });
  }
  return out.sort((a, b) => b.startDate.localeCompare(a.startDate) || a.distance - b.distance);
}

/* ---------- Site induction ---------- */

export interface InductionSection { title: string; points: string[] }
export interface InductionQuestion { q: string; options: string[]; answer: number }
export interface Induction { sections: InductionSection[]; quiz: InductionQuestion[] }

/**
 * A standard pre-start induction built from what the site is: PPE, emergencies, welfare, and the hazards
 * that come with its type of work. The principal contractor's own induction replaces this once they list the site.
 */
export function inductionFor(site: Pick<Site, "category" | "name" | "description" | "contractor" | "postcode">): Induction {
  const type = buildingType(site);
  const text = `${site.name} ${site.description}`;
  const firm = site.contractor ? leadFirm(site.contractor) : "the principal contractor";
  const hazards: string[] = [];
  const quiz: InductionQuestion[] = [
    { q: "What must you wear on site at all times?", options: ["Hard hat, safety boots and hi-vis", "Hi-vis only", "Whatever is comfortable"], answer: 0 },
    { q: "You hear the fire alarm. What do you do?", options: ["Finish what you are doing first", "Stop work, leave by the nearest safe route and go to the assembly point", "Go back to the cabin for your bag"], answer: 1 },
    { q: "You have a near miss but nobody was hurt. What now?", options: ["Forget it", "Report it to the site manager or supervisor", "Mention it at the end of the week"], answer: 1 },
  ];

  if (type === "civils" || site.category === "roads")
    hazards.push("Live traffic: stay inside the barriers and never cross the coned area without the traffic marshal.", "Plant and vehicles: make eye contact with drivers and keep out of the swing radius.");
  if (type === "bridge" || /height|roof|scaffold/i.test(text))
    hazards.push("Working at height: only use scaffold or platforms with a green tag. Harness clipped on in MEWPs.");
  if (type === "water")
    hazards.push("Working near water: life jacket within 2 metres of the edge, and never work alone near water.");
  if (site.category === "refurbishment" || site.category === "mechanical-electrical" || /refurb|repair|disrepair|void/i.test(text))
    hazards.push("Asbestos: older buildings can contain it. If you find material you are unsure of, stop, leave the area and tell the supervisor.");
  if (type === "homes" && /void|occupied|tenant|resident|disrepair|repair/i.test(text))
    hazards.push("Occupied homes: residents may be in. Be polite, keep walkways clear and never leave tools unattended.");
  if (type === "public" && /school|academy|nursery|college|hospital|nhs|care/i.test(text))
    hazards.push("Live school or hospital: stay inside the site boundary, sign in at reception, and do not talk to pupils or patients. A DBS check may be required.");
  if (site.category === "groundworks" || /excavat|trench|demoli|ground/i.test(text))
    hazards.push("Excavations: never enter an unsupported trench. Underground services must be scanned before digging (CAT and Genny).");
  if (site.category === "cleaning")
    hazards.push("Chemicals: read the COSHH sheet before using any product and wear the gloves and eye protection it lists.");
  if (!hazards.length) hazards.push("Plant and deliveries: use the marked pedestrian routes and keep out of exclusion zones.");

  if (hazards.some((h) => h.startsWith("Live traffic")))
    quiz.push({ q: "Can you cross the coned area to reach the other side?", options: ["Yes, if it looks clear", "Only with the traffic marshal", "Yes, at lunchtime"], answer: 1 });
  if (hazards.some((h) => h.startsWith("Asbestos")))
    quiz.push({ q: "You find old lagging you think could be asbestos. What do you do?", options: ["Carry on carefully", "Stop, leave the area and tell the supervisor", "Bag it up yourself"], answer: 1 });
  if (hazards.some((h) => h.startsWith("Working at height")))
    quiz.push({ q: "Which scaffold can you use?", options: ["Any scaffold", "One with a green tag", "One with a red tag if you are quick"], answer: 1 });

  return {
    sections: [
      { title: "Before you arrive", points: [
        `Bring your CSCS card and photo ID. ${firm} will check them at the gate.`,
        "PPE: hard hat, safety boots, hi-vis vest or jacket, gloves and safety glasses. Some tasks need more.",
        `Sign in at the site office on arrival at ${site.postcode}. The pin is the notice postcode, so check the gate location with your contact.`,
      ] },
      { title: "Emergencies", points: [
        "Fire alarm: stop work, leave by the nearest safe route and go to the assembly point shown on the site board.",
        "Accidents and first aid: find the first aiders listed on the site board. Report every accident and near miss.",
        "Check in and out with the Intrades timesheet so the site knows who is on site for the roll call.",
      ] },
      { title: "Hazards on this site", points: hazards },
      { title: "Site rules", points: [
        "No drugs or alcohol. Testing can be carried out at any time.",
        "Smoking and vaping only in the marked area.",
        "Keep your work area tidy and walkways clear.",
        "Welfare: toilets, drying room and canteen are in the cabins. Do not eat in work areas.",
      ] },
    ],
    quiz,
  };
}

/** True when every question has the right answer. */
export function inductionPassed(induction: Induction, answers: (number | null)[]): boolean {
  return induction.quiz.every((q, i) => answers[i] === q.answer);
}

/* ---------- Timesheets ---------- */

/** A pin within this many miles of the worker counts as being on site. Pins are postcode level, so this is generous. */
export const ON_SITE_MILES = 0.5;

export interface Shift {
  id: string;
  siteId: string;
  site: string;
  contractor: string;
  postcode: string;
  trade: string;
  clockIn: string; // ISO time
  clockOut: string | null;
  /** matched: clocked in near the site pin. far: clocked in somewhere else. unknown: location was not shared. */
  location: "matched" | "far" | "unknown";
  distanceMiles: number | null;
}

export function locationCheck(pos: { lat: number; lng: number } | null, site: { lat: number; lng: number }): { location: Shift["location"]; distanceMiles: number | null } {
  if (!pos) return { location: "unknown", distanceMiles: null };
  const d = distanceMiles(pos, site);
  return { location: d <= ON_SITE_MILES ? "matched" : "far", distanceMiles: Math.round(d * 10) / 10 };
}

/** Paid hours for a shift: time on site less a 30 minute unpaid break on shifts over 6 hours. */
export function shiftHours(shift: Pick<Shift, "clockIn" | "clockOut">, now: Date = new Date()): number {
  const end = shift.clockOut ? Date.parse(shift.clockOut) : now.getTime();
  let h = Math.max(0, (end - Date.parse(shift.clockIn)) / 3_600_000);
  if (h > 6) h -= 0.5;
  return Math.round(h * 4) / 4; // nearest quarter hour
}

/** Monday of the week a date falls in, as YYYY-MM-DD (local time). */
export function weekStart(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7;
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}-${String(m.getDate()).padStart(2, "0")}`;
}

const localDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export interface SiteSummary {
  siteId: string;
  site: string;
  contractor: string;
  postcode: string;
  trade: string;
  from: string; // YYYY-MM-DD
  to: string;
  days: number;
  hours: number;
  matchedDays: number;
}

/** One line per site from finished shifts: first and last day, days worked, paid hours. Feeds the work history. */
export function summariseShifts(shifts: Shift[]): SiteSummary[] {
  const by = new Map<string, Shift[]>();
  for (const s of shifts) if (s.clockOut) by.set(s.siteId, [...(by.get(s.siteId) ?? []), s]);
  return [...by.values()].map((list) => {
    const sorted = [...list].sort((a, b) => a.clockIn.localeCompare(b.clockIn));
    const days = new Set(sorted.map((s) => localDate(s.clockIn)));
    const matched = new Set(sorted.filter((s) => s.location === "matched").map((s) => localDate(s.clockIn)));
    const last = sorted[sorted.length - 1];
    return {
      siteId: last.siteId, site: last.site, contractor: last.contractor, postcode: last.postcode, trade: last.trade,
      from: localDate(sorted[0].clockIn), to: localDate(last.clockIn), days: days.size, matchedDays: matched.size,
      hours: sorted.reduce((a, s) => a + shiftHours(s), 0),
    };
  }).sort((a, b) => b.to.localeCompare(a.to));
}

/** Days from today to a date (negative when past). */
export function daysFromToday(date: string, now: Date = new Date()): number {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((new Date(date + "T00:00:00").getTime() - t) / DAY);
}

/** Next Monday after today, as YYYY-MM-DD: the demo start date when a firm makes an offer. */
export function nextMonday(now: Date = new Date()): string {
  const add = ((8 - now.getDay()) % 7) || 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

