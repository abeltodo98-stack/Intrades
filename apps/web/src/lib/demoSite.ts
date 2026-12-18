"use client";
// Demo only: puts whoever is using the demo onto the live Canary Wharf site (st0), so every on-site tool has
// something to show: an accepted job there, the induction done, clocked in this morning with last week's shifts,
// on the site's people list and checked in (so they appear in the roll call). Safe to run more than once.
import { DEMO_SITE, isoDay, newId, updateFirm } from "./firm";
import { saveShifts, update, type DemoState } from "./store";
import type { Shift } from "@intrades/shared";

export const DEMO_SITE_ID = "st0";
const ME_WORKER = "me-worker";

export function putMeOnDemoSite(s: DemoState) {
  const p = s.profile;
  if (!p) return;
  const trade = p.mainTrade || "Dryliner";
  const today = isoDay(new Date());
  const at = (daysBack: number, h: number, m: number) => { const d = new Date(); d.setDate(d.getDate() - daysBack); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const contractor = "Apex Interiors (demo)";

  update((st) => ({
    ...st,
    applications: st.applications.some((a) => a.siteId === DEMO_SITE_ID) ? st.applications.map((a) => (a.siteId === DEMO_SITE_ID ? { ...a, status: "offered" } : a)) : [
      ...st.applications,
      { siteId: DEMO_SITE_ID, site: DEMO_SITE.name, contractor, postcode: DEMO_SITE.postcode, lat: DEMO_SITE.lat, lng: DEMO_SITE.lng, category: "residential", trade, appliedAt: at(14, 9, 0), status: "offered", startDate: isoDay(new Date(Date.now() - 12 * 864e5)), shared: ["Profile", "CSCS card", "Work history"] },
    ],
    inductions: st.inductions[DEMO_SITE_ID] ? st.inductions : { ...st.inductions, [DEMO_SITE_ID]: { completedAt: at(12, 7, 10), questions: 8 } },
  }));

  // Today's shift starts at 7:28, or 45 minutes ago when the demo is opened in the evening, so it still looks live.
  const lateStart = new Date().getHours() >= 17 ? new Date(Date.now() - 45 * 60_000).toISOString() : null;
  const shift = (daysBack: number, out: boolean): Shift => ({
    id: newId(), siteId: DEMO_SITE_ID, site: DEMO_SITE.name, contractor, postcode: DEMO_SITE.postcode, trade,
    clockIn: daysBack === 0 && lateStart ? lateStart : at(daysBack, 7, 28), clockOut: out ? at(daysBack, 16, 32) : null, location: "matched", distanceMiles: 0.1,
  });
  saveShifts((list) => {
    const have = new Set(list.filter((x) => x.siteId === DEMO_SITE_ID).map((x) => x.clockIn.slice(0, 10)));
    const past = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => { const d = new Date(); d.setDate(d.getDate() - n); return [n, d] as const; })
      .filter(([, d]) => d.getDay() !== 0 && d.getDay() !== 6).map(([n]) => shift(n, true)).filter((x) => !have.has(x.clockIn.slice(0, 10)));
    const started = new Date().getHours() * 60 + new Date().getMinutes() >= 7 * 60 + 28;
    const openNow = list.some((x) => !x.clockOut) || have.has(today) || !started ? [] : [shift(0, false)];
    return [...list, ...past, ...openNow];
  });

  updateFirm((f) => ({
    ...f,
    workers: f.workers.some((w) => w.id === ME_WORKER) ? f.workers.map((w) => (w.id === ME_WORKER ? { ...w, name: p.fullName, trade } : w)) : [
      ...f.workers,
      { id: ME_WORKER, siteId: DEMO_SITE_ID, name: p.fullName, trade, company: contractor, homePostcode: p.postcode || "E14 3AA", lat: DEMO_SITE.lat + 0.01, lng: DEMO_SITE.lng - 0.01, apprentice: false, newEntrant: false, startedOn: isoDay(new Date(Date.now() - 12 * 864e5)), daysWorked: 8, phone: "07700 900123" },
    ],
    checkIns: f.checkIns.some((c) => c.workerId === ME_WORKER) ? f.checkIns : [...f.checkIns, { id: newId(), siteId: DEMO_SITE_ID, workerId: ME_WORKER, inAt: lateStart ?? at(0, 7, 28), outAt: null }],
  }));
}

/** True once the demo user is on the Canary Wharf site. */
export const onDemoSite = (s: DemoState) => s.applications.some((a) => a.siteId === DEMO_SITE_ID && a.status === "offered");
