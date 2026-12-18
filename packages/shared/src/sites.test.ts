import { test } from "node:test";
import assert from "node:assert/strict";
import { workGroup } from "./types.ts";
import { timeLeft, hasLongRunway, isLikelyHiring, distanceMiles, categoriseCpv, categoriseSite, buildingType, filterSites } from "./sites.ts";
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

test("isLikelyHiring flags sites about to start or recently started", () => {
  assert.equal(isLikelyHiring({ startDate: "2027-02-01", endDate: "2028-01-01" }, now), true);
  assert.equal(isLikelyHiring({ startDate: "2027-09-01", endDate: "2028-01-01" }, now), false);
  assert.equal(isLikelyHiring({ startDate: "2026-10-01", endDate: "2028-01-01" }, now), true);
  assert.equal(isLikelyHiring({ startDate: "2025-01-01", endDate: "2028-01-01" }, now), false);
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

test("categoriseSite gives cleaning contracts their own category", () => {
  assert.equal(categoriseSite(["45453000"], "Window Cleaning and Gutter Clearance"), "cleaning");
  assert.equal(categoriseSite(["45210000"], "Aseptic cleanroom fit-out"), "building");
  assert.equal(categoriseSite(["45233000"], "A38 resurfacing"), "roads");
});

test("buildingType reads what is being built", () => {
  const t = (name: string, category: Site["category"] = "building", description = "") => buildingType({ name, category, description });
  assert.equal(t("Woodlands Primary School expansion"), "public");
  assert.equal(t("New ward block at St Mary's Hospital"), "public");
  assert.equal(t("Design and build of 24 dwellings"), "homes");
  assert.equal(t("Tower block cladding replacement", "refurbishment"), "homes");
  assert.equal(t("Steeton footbridge"), "bridge");
  assert.equal(t("Lower Witham embankments", "roads"), "water");
  assert.equal(t("Union Street car park"), "civils");
  assert.equal(t("Package 3", "roads"), "civils");
  assert.equal(t("Package 3", "mechanical-electrical"), "commercial");
  assert.equal(t("Package 3", "other", "Works to the council depot"), "commercial");
  assert.equal(t("Green Park sports hub"), "leisure");
  assert.equal(t("Cleaning and jetting of drains", "cleaning"), "cleaning");
});

test("workGroup combines similar categories", () => {
  assert.equal(workGroup("mechanical-electrical"), "refurb");
  assert.equal(workGroup("groundworks"), "civils");
  assert.equal(workGroup("building"), "new-build");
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
