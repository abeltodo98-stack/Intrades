import { test } from "node:test";
import assert from "node:assert/strict";
import {
  firmSlug, jobOpen, isUrgent, startLabel, missingTickets, describeSearch, matchesSearch, searchResults,
  shortNoticeAudience, shortNoticeAccess, gatePassBlockers, needsCscs, jobsForCard, passCode, passValidity, reliability,
  type JobPost, type SavedSearch,
} from "./jobs.ts";

const now = new Date("2026-12-14T12:00:00");
const job = (o: Partial<JobPost> = {}): JobPost => ({
  id: "j1", firm: "BuildCo Ltd", firmId: "buildco", siteId: null, site: "School block", postcode: "W6 9JU", lat: 51.49, lng: -0.23,
  trade: "Electrician", title: "Electrician", dayRate: 220, startDate: "2026-12-15", startTime: "07:00", weeks: 4, headcount: 2, filled: 0,
  tickets: ["CSCS", "ECS card"], parking: "street", parkingNote: "", station: null, shortNotice: false, postedAt: "2026-12-14T11:00:00", note: "", ...o,
});
const search = (o: Partial<SavedSearch> = {}): SavedSearch => ({
  id: "s1", trade: "Electrician", centre: { lat: 51.5, lng: -0.2, label: "W12" }, radiusMiles: 15,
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

test("describeSearch and matchesSearch", () => {
  assert.equal(describeSearch(search()), "Electrician, 15 miles of W12, £200+ a day");
  assert.equal(describeSearch(search({ radiusMiles: null, trade: "" })), "Any trade, near W12, £200+ a day");
  assert.equal(matchesSearch(job(), search(), now), true);
  assert.equal(matchesSearch(job({ dayRate: 180 }), search(), now), false);
  assert.equal(matchesSearch(job({ trade: "Plumber" }), search(), now), false);
  assert.equal(matchesSearch(job({ lat: 53.48, lng: -2.24 }), search(), now), false);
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

test("reliability is the turn-up record firms see", () => {
  assert.deepEqual(reliability(12, 11), { percent: 92, label: "Turned up 11 of 12 booked shifts" });
});

test("cleaners without a CSCS card only see posts that don't need one", () => {
  const withCard = job({ id: "a", tickets: ["CSCS", "IPAF"] });
  const noCard = job({ id: "b", tickets: [] });
  const lower = job({ id: "c", tickets: ["cscs"] });
  assert.equal(needsCscs(withCard), true);
  assert.equal(needsCscs(noCard), false);
  assert.equal(needsCscs(lower), true);
  assert.deepEqual(jobsForCard([withCard, noCard, lower], false).map((j) => j.id), ["b"]);
  assert.deepEqual(jobsForCard([withCard, noCard, lower], true).map((j) => j.id), ["a", "b", "c"]);
});

test("a job that doesn't need CSCS issues a gate pass without a card", () => {
  const c = { cscsNumber: "", cscsExpiry: "", rightToWork: "verified" as const, inducted: true, missingTickets: [], needsCscs: false };
  assert.deepEqual(gatePassBlockers(c, "2026-12-20"), []);
  assert.deepEqual(gatePassBlockers({ ...c, needsCscs: true }, "2026-12-20"), ["Add your CSCS card"]);
});
