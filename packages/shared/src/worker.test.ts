import { test } from "node:test";
import assert from "node:assert/strict";
import { leadFirm, applyBlockers, tradeForSite, alertSites, inductionFor, inductionPassed, locationCheck, shiftHours, summariseShifts, nextMonday, type Shift } from "./worker.ts";
import type { Site } from "./types.ts";

const now = new Date("2026-12-14T12:00:00Z");
const site = (o: Partial<Site>): Site => ({
  id: "x", name: "New school block", description: "", category: "building", client: "Council", contractor: "BuildCo",
  postcode: "W6 9JU", lat: 51.49, lng: -0.23, region: "London", startDate: "2026-11-01", endDate: "2028-01-01",
  valueGbp: null, source: "contracts-finder", sourceUrl: "", ...o,
});

test("applyBlockers lists what is missing before one-tap apply", () => {
  assert.deepEqual(applyBlockers({ photo: null, mainTrade: "", trades: [], cscsNumber: "", rightToWork: "not-provided" }), ["Photo", "Main trade", "CSCS card", "Right to work"]);
  assert.deepEqual(applyBlockers({ photo: "data:", mainTrade: "Bricklayer", trades: ["Bricklayer"], cscsNumber: "123", rightToWork: "pending" }), []);
});

test("tradeForSite prefers a trade the site needs", () => {
  const s = site({ category: "roads", name: "A40 resurfacing" });
  assert.equal(tradeForSite(s, { mainTrade: "Electrician", trades: ["Electrician", "General labourer"] }), "General labourer");
  assert.equal(tradeForSite(s, { mainTrade: "Electrician", trades: ["Electrician"] }), "Electrician");
});

test("alertSites keeps nearby, likely hiring sites that need the trade", () => {
  const near = site({ id: "near" });
  const far = site({ id: "far", lat: 53.48, lng: -2.24 });
  const old = site({ id: "old", startDate: "2024-01-01" });
  const res = alertSites([near, far, old], { centre: { lat: 51.5, lng: -0.2 }, radiusMiles: 10, trades: ["General labourer"] }, now);
  assert.deepEqual(res.map((r) => r.id), ["near"]);
  assert.deepEqual(alertSites([near], { centre: null, radiusMiles: 10, trades: ["General labourer"] }, now), []);
});

test("inductionFor adds hazards for the type of work, and the quiz must be all correct", () => {
  const roads = inductionFor(site({ category: "roads", name: "A40 carriageway resurfacing" }));
  assert.ok(roads.sections.some((s) => s.points.some((p) => p.startsWith("Live traffic"))));
  assert.ok(roads.quiz.length >= 4);
  const right = roads.quiz.map((q) => q.answer);
  assert.equal(inductionPassed(roads, right), true);
  assert.equal(inductionPassed(roads, right.map((a, i) => (i === 0 ? a + 1 : a))), false);
  const refurb = inductionFor(site({ category: "refurbishment", name: "Disrepair works" }));
  assert.ok(refurb.quiz.some((q) => /asbestos/i.test(q.q)));
});

test("locationCheck and shiftHours", () => {
  assert.equal(locationCheck({ lat: 51.4901, lng: -0.2301 }, { lat: 51.49, lng: -0.23 }).location, "matched");
  assert.equal(locationCheck({ lat: 52.5, lng: -0.23 }, { lat: 51.49, lng: -0.23 }).location, "far");
  assert.equal(locationCheck(null, { lat: 51.49, lng: -0.23 }).location, "unknown");
  assert.equal(shiftHours({ clockIn: "2026-12-14T07:30:00Z", clockOut: "2026-12-14T16:00:00Z" }), 8);
  assert.equal(shiftHours({ clockIn: "2026-12-14T08:00:00Z", clockOut: "2026-12-14T12:10:00Z" }), 4.25);
});

test("summariseShifts groups finished shifts by site", () => {
  const sh = (id: string, day: string, out: string | null = `${day}T16:00:00`): Shift => ({
    id, siteId: "s1", site: "School", contractor: "BuildCo", postcode: "W6", trade: "Labourer",
    clockIn: `${day}T07:30:00`, clockOut: out, location: "matched", distanceMiles: 0.1,
  });
  const [s] = summariseShifts([sh("a", "2026-12-07"), sh("b", "2026-12-08"), sh("c", "2026-12-09", null)]);
  assert.equal(s.days, 2);
  assert.equal(s.hours, 16);
  assert.equal(s.from, "2026-12-07");
  assert.equal(s.to, "2026-12-08");
});

test("nextMonday is always in the future", () => {
  assert.equal(nextMonday(new Date(2026, 11, 14)), "2026-12-21"); // a Monday
  assert.equal(nextMonday(new Date(2026, 11, 18)), "2026-12-21");
});

test("leadFirm shortens joint awards", () => {
  assert.equal(leadFirm("BuildCo Ltd"), "BuildCo Ltd");
  assert.equal(leadFirm("E. Manton Limited,JG Construction Group Ltd - t/a DMR,ELEVATE HOMES LTD"), "E. Manton Limited and 2 other firms");
  assert.equal(leadFirm("Smith, Jones & Co"), "Smith and 1 other firm");
});

test("cleaners who signed up without a CSCS card can still apply", () => {
  assert.deepEqual(applyBlockers({ photo: "data:", mainTrade: "Site cleaner", trades: ["Site cleaner"], cscsNumber: "", rightToWork: "pending", noCscsCleaner: true }), []);
});
