import { test } from "node:test";
import assert from "node:assert/strict";
import { timeLeft, hasLongRunway, distanceMiles, categoriseCpv, filterSites } from "./sites.ts";
import type { Site } from "./types.ts";

const now = new Date("2026-12-14T12:00:00Z");

test("timeLeft for an active site", () => {
  const t = timeLeft({ startDate: "2026-01-01", endDate: "2029-03-14" }, now);
  assert.equal(t.status, "active");
  assert.ok(t.daysLeft > 800);
  assert.match(t.label, /^2 years 3 months left$/);
});

test("timeLeft for upcoming and finished sites", () => {
  assert.equal(timeLeft({ startDate: "2027-02-01", endDate: "2027-06-01" }, now).status, "upcoming");
  assert.equal(timeLeft({ startDate: "2025-02-01", endDate: "2026-06-01" }, now).status, "finished");
});

test("hasLongRunway needs two years left", () => {
  assert.equal(hasLongRunway({ startDate: "2026-01-01", endDate: "2029-01-01" }, now), true);
  assert.equal(hasLongRunway({ startDate: "2026-01-01", endDate: "2028-06-01" }, now), false);
});

test("distanceMiles London to Birmingham is about 100 miles", () => {
  const d = distanceMiles({ lat: 51.5074, lng: -0.1278 }, { lat: 52.4862, lng: -1.8904 });
  assert.ok(d > 95 && d < 105, String(d));
});

test("categoriseCpv", () => {
  assert.equal(categoriseCpv(["45233000"]), "roads");
  assert.equal(categoriseCpv(["45210000"]), "building");
  assert.equal(categoriseCpv(["45310000"]), "mechanical-electrical");
  assert.equal(categoriseCpv(["45453000"]), "refurbishment");
});

test("filterSites applies radius and sorts by distance", () => {
  const base: Omit<Site, "id" | "lat" | "lng"> = {
    name: "x", description: "", category: "building", client: "", contractor: "", postcode: "", region: "",
    startDate: "2026-01-01", endDate: "2027-01-01", valueGbp: null, source: "contracts-finder", sourceUrl: "",
  };
  const sites: Site[] = [
    { ...base, id: "far", lat: 52.4862, lng: -1.8904 },
    { ...base, id: "near", lat: 51.51, lng: -0.13 },
  ];
  const r = filterSites(sites, { centre: { lat: 51.5074, lng: -0.1278 }, radiusMiles: 10 }, now);
  assert.deepEqual(r.map((s) => s.id), ["near"]);
  assert.equal(filterSites(sites, { centre: { lat: 51.5074, lng: -0.1278 }, radiusMiles: null }, now)[0].id, "near");
});
