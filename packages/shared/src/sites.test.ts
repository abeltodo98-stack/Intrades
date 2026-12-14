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

import { likelyTrades, siteTags, ALL_TRADES, TRADE_GROUPS } from "./trades.ts";

test("every trade appears once", () => {
  assert.equal(new Set(ALL_TRADES).size, ALL_TRADES.length);
  assert.ok(TRADE_GROUPS.length >= 8);
});

test("likelyTrades uses type and keywords, and every suggestion is a listed trade", () => {
  const t = likelyTrades({ category: "refurbishment", name: "Tower block cladding and fire door replacement", description: "" });
  for (const x of ["Cladder", "Fire door installer", "Dryliner"]) assert.ok(t.includes(x), x);
  for (const x of t) assert.ok(ALL_TRADES.includes(x), `${x} missing from TRADE_GROUPS`);
  assert.ok(likelyTrades({ category: "roads", name: "A6 resurfacing", description: "" }).includes("Traffic marshal"));
});

test("siteTags", () => {
  assert.deepEqual(siteTags({ name: "Primary school roof replacement", description: "" }).sort(), ["Refurbishment", "Roofing", "Schools and education"]);
});

test("filterSites by trade", () => {
  const base = { id: "a", description: "", client: "", contractor: "", postcode: "", region: "", lat: 51, lng: 0, startDate: "2026-01-01", endDate: "2027-12-01", valueGbp: null, source: "contracts-finder" as const, sourceUrl: "" };
  const sites = [{ ...base, id: "roof", name: "Roof works", category: "refurbishment" as const }, { ...base, id: "road", name: "A1 resurfacing", category: "roads" as const }];
  assert.deepEqual(filterSites(sites, { trades: ["Roofer"] }, now).map((s) => s.id), ["roof"]);
  assert.deepEqual(filterSites(sites, { trades: ["Traffic marshal"] }, now).map((s) => s.id), ["road"]);
});
