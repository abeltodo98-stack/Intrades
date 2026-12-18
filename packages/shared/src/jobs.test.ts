import { test } from "node:test";
import assert from "node:assert/strict";
import {
  firmSlug, jobOpen, isUrgent, startLabel, missingTickets, travelMinutes, describeSearch, matchesSearch, searchResults,
  shortNoticeAudience, shortNoticeAccess, gatePassBlockers, passCode, passValidity, payReputation, canRateFirm, reliability,
  type JobPost, type SavedSearch, type PayRating,
} from "./jobs.ts";

const now = new Date("2026-12-14T12:00:00");
const job = (o: Partial<JobPost> = {}): JobPost => ({
  id: "j1", firm: "BuildCo Ltd", firmId: "buildco", siteId: null, site: "School block", postcode: "W6 9JU", lat: 51.49, lng: -0.23,
  trade: "Electrician", title: "Electrician", dayRate: 220, startDate: "2026-12-15", startTime: "07:00", weeks: 4, headcount: 2, filled: 0,
  tickets: ["CSCS", "ECS card"], parking: "street", parkingNote: "", station: null, shortNotice: false, postedAt: "2026-12-14T11:00:00", note: "", ...o,
});
const search = (o: Partial<SavedSearch> = {}): SavedSearch => ({
  id: "s1", trade: "Electrician", centre: { lat: 51.5, lng: -0.2, label: "W12" }, radiusMiles: 15, maxMinutes: null, mode: "car",
  minDayRate: 200, shortNoticeOnly: false, alerts: true, createdAt: "", seen: [], ...o,
});

test("firmSlug strips company suffixes", () => {
  assert.equal(firmSlug("BAM Nuttall Ltd"), "bam-nuttall");
  assert.equal(firmSlug("Lendlease Construction (Europe) Limited"), "lendlease-construction");
});

test("jobOpen and isUrgent", () => {
  assert.equal(jobOpen(job(), now), true);
  assert.equal(jobOpen(job({ filled: 2 }), now), false);
  assert.equal(jobOpen(job({ startDate: "2026-11-01" }), now), false);
  assert.equal(isUrgent(job({ shortNotice: true }), now), true);
  assert.equal(isUrgent(job({ shortNotice: true, startDate: "2026-12-20" }), now), false);
  assert.equal(isUrgent(job({ shortNotice: false }), now), false);
});

test("startLabel reads like a person would say it", () => {
  assert.equal(startLabel(job(), now), "Tomorrow 7am");
  assert.equal(startLabel(job({ startDate: "2026-12-14", startTime: "13:30" }), now), "Today 1:30pm");
});

test("missingTickets matches loosely", () => {
  assert.deepEqual(missingTickets(["CSCS", "IPAF 3a", "SMSTS"], ["cscs", "IPAF"]), ["SMSTS"]);
  assert.deepEqual(missingTickets([], []), []);
});

test("travelMinutes: car is quicker than public transport, and longer trips take longer", () => {
  const a = { lat: 51.5, lng: -0.12 }, near = { lat: 51.52, lng: -0.1 }, far = { lat: 51.75, lng: -0.34 };
  assert.ok(travelMinutes(a, near, "car") < travelMinutes(a, far, "car"));
  assert.ok(travelMinutes(a, far, "car") < travelMinutes(a, far, "transit"));
  assert.ok(travelMinutes(a, near, "transit", { walkMinutes: 3 }) < travelMinutes(a, near, "transit", null));
});

test("describeSearch and matchesSearch", () => {
  assert.equal(describeSearch(search()), "Electrician, 15 miles of W12, £200+ a day");
  assert.equal(describeSearch(search({ maxMinutes: 30, trade: "" })), "Any trade, 30 min by car from W12, £200+ a day");
  assert.equal(matchesSearch(job(), search(), now), true);
  assert.equal(matchesSearch(job({ dayRate: 180 }), search(), now), false);
  assert.equal(matchesSearch(job({ trade: "Plumber" }), search(), now), false);
  assert.equal(matchesSearch(job({ lat: 53.48, lng: -2.24 }), search(), now), false);
  assert.equal(matchesSearch(job({ lat: 53.48, lng: -2.24 }), search({ maxMinutes: 45 }), now), false);
  assert.equal(matchesSearch(job(), search({ shortNoticeOnly: true }), now), false);
});

test("searchResults splits out unseen matches", () => {
  const r = searchResults([job({ id: "a" }), job({ id: "b", dayRate: 260 }), job({ id: "c", dayRate: 100 })], search({ seen: ["a"] }), now);
  assert.deepEqual(r.matches.map((j) => j.id), ["b", "a"]);
  assert.deepEqual(r.fresh.map((j) => j.id), ["b"]);
});

test("short-notice posts go to available operatives nearby first", () => {
  const people = [
    { id: "far", trades: ["Electrician"], lat: 52.5, lng: -1.9, available: true },
    { id: "busy", trades: ["Electrician"], lat: 51.49, lng: -0.22, available: false },
    { id: "near", trades: ["Electrician"], lat: 51.5, lng: -0.25, available: true },
    { id: "plumber", trades: ["Plumber"], lat: 51.49, lng: -0.23, available: true },
  ];
  const a = shortNoticeAudience(job(), people);
  assert.deepEqual(a.first.map((p) => p.id), ["near"]);
  assert.deepEqual(a.later.map((p) => p.id), ["busy", "far"]);
  const j = job({ postedAt: "2026-12-14T11:50:00" });
  assert.deepEqual(shortNoticeAccess(j, { lat: 51.5, lng: -0.25, available: true }, now), { canSee: true, firstDibs: true, minutesToPublic: 20 });
  assert.equal(shortNoticeAccess(j, { lat: 52.5, lng: -1.9, available: true }, now).canSee, false);
  assert.equal(shortNoticeAccess(job(), null, now).canSee, true);
});

test("gate pass needs a valid CSCS card, right to work, the induction and the tickets", () => {
  const ok = { cscsNumber: "123", cscsExpiry: "2028-01-01", rightToWork: "verified" as const, inducted: true, missingTickets: [] };
  assert.deepEqual(gatePassBlockers(ok, "2026-12-15"), []);
  assert.deepEqual(gatePassBlockers({ ...ok, cscsExpiry: "2026-12-01", inducted: false, missingTickets: ["IPAF"] }, "2026-12-15"),
    ["Your CSCS card expires before the start date", "Do the site induction", "Add your IPAF ticket"]);
  assert.match(passCode("hire-1"), /^IT-[A-Z2-9]{4}-[A-Z2-9]{2}$/);
  assert.equal(passCode("hire-1"), passCode("hire-1"));
  assert.deepEqual(passValidity({ startDate: "2026-12-15", weeks: 2 }), { from: "2026-12-15", to: "2026-12-28" });
});

test("payReputation gives a badge only with three or more verified recent ratings", () => {
  const r = (paid: PayRating["paid"], o: Partial<PayRating> = {}): PayRating => ({ id: Math.random().toString(), firmId: "f", paid, again: paid === "on-time", at: "2026-10-01T00:00:00", verified: true, ...o });
  assert.equal(payReputation([], now).badge, "too-few");
  assert.equal(payReputation([r("on-time"), r("on-time")], now).badge, "too-few");
  const good = payReputation([r("on-time"), r("on-time"), r("on-time"), r("on-time"), r("late")], now);
  assert.equal(good.onTimePercent, 80);
  assert.equal(good.badge, "mostly-on-time");
  assert.equal(good.score, 4.6);
  assert.equal(payReputation([r("on-time"), r("on-time"), r("on-time"), r("late", { verified: false })], now).badge, "pays-on-time");
  assert.equal(payReputation([r("on-time"), r("on-time"), r("on-time"), r("on-time", { at: "2024-01-01T00:00:00" })], now).count, 3);
  assert.equal(payReputation([r("late"), r("very-late"), r("not-paid")], now).badge, "often-late");
});

test("canRateFirm needs confirmed work and one rating a month", () => {
  assert.equal(canRateFirm("f", [], [], now).ok, false);
  assert.equal(canRateFirm("f", ["f"], [], now).ok, true);
  assert.equal(canRateFirm("f", ["f"], [{ firmId: "f", at: "2026-12-01T00:00:00" }], now).ok, false);
  assert.deepEqual(reliability(12, 11), { percent: 92, label: "Turned up 11 of 12 booked shifts" });
});
