import { test } from "node:test";
import assert from "node:assert/strict";
import { daysFrom, expiryState, worstExpiry, tradeCover, onSiteNow, rollCallCount, socialValue } from "./firm.ts";

const now = new Date(2026, 11, 18, 10, 0);

test("daysFrom counts whole days either side of today", () => {
  assert.equal(daysFrom("2026-12-18", now), 0);
  assert.equal(daysFrom("2026-12-25", now), 7);
  assert.equal(daysFrom("2026-12-17", now), -1);
});

test("expiryState flags expired, expiring within 60 days, fine and missing", () => {
  assert.equal(expiryState("2026-12-01", now), "expired");
  assert.equal(expiryState("2027-01-31", now), "expiring");
  assert.equal(expiryState("2027-06-01", now), "ok");
  assert.equal(expiryState("", now), "missing");
  assert.equal(worstExpiry(["ok", "expiring", "expired"]), "expired");
  assert.equal(worstExpiry([]), "ok");
});

test("tradeCover lists missing trades first, then short, covered and extra", () => {
  const rows = tradeCover(
    [{ trade: "Bricklayer", needed: 4 }, { trade: "Electrician", needed: 2 }, { trade: "Scaffolder", needed: 1 }],
    ["Bricklayer", "Bricklayer", "Scaffolder", "General labourer"],
  );
  assert.deepEqual(rows.map((r) => [r.trade, r.state, r.short]), [
    ["Electrician", "missing", 2],
    ["Bricklayer", "short", 2],
    ["Scaffolder", "covered", 0],
    ["General labourer", "extra", 0],
  ]);
});

test("onSiteNow keeps each person's latest check-in and drops those signed out", () => {
  const list = onSiteNow([
    { workerId: "a", inAt: "2026-12-18T07:00", outAt: "2026-12-18T09:00" },
    { workerId: "a", inAt: "2026-12-18T09:30", outAt: null },
    { workerId: "b", inAt: "2026-12-18T07:10", outAt: "2026-12-18T12:00" },
    { workerId: "c", inAt: "2026-12-18T06:50", outAt: null },
  ]);
  assert.deepEqual(list.map((c) => c.workerId), ["c", "a"]);
});

test("rollCallCount reports who is still unaccounted for", () => {
  assert.deepEqual(rollCallCount(["a", "b", "c"], ["b", "z"]), { total: 3, safe: 1, missing: ["a", "c"] });
});

test("socialValue counts local people, apprentices, new entrants and local firms", () => {
  const site = { lat: 51.5072, lng: -0.0198 }; // Canary Wharf
  const near = { homeLat: 51.53, homeLng: 0.05 }; // East Ham, about 3.5 miles
  const far = { homeLat: 51.88, homeLng: -0.42 }; // Luton, about 30 miles
  const r = socialValue(site, [
    { company: "A", ...near, apprentice: true, newEntrant: true, daysWorked: 50 },
    { company: "A", ...near, apprentice: false, newEntrant: false, daysWorked: 25 },
    { company: "B", ...far, apprentice: false, newEntrant: false, daysWorked: 25 },
    { company: "B", ...near, apprentice: true, newEntrant: false, daysWorked: 10 },
  ]);
  assert.equal(r.workers, 4);
  assert.equal(r.localWorkers, 3);
  assert.equal(r.localPercent, 75);
  assert.equal(r.localWeeks, 17);
  assert.equal(r.apprentices, 2);
  assert.equal(r.apprenticeWeeks, 12);
  assert.equal(r.newEntrants, 1);
  assert.equal(r.companies, 2);
  assert.equal(r.localCompanies, 1); // B is half local, which is not most
  assert.equal(r.totalWeeks, 22);
});
