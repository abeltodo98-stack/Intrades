import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditRating, auditScore, canCloseUp, checkDueState, enqueue, handoverReadiness, issueTrend, itpProgress, itpStatus, locationAndChildren,
  locationPath, locationsOverlap, nextDue, parseScan, permitClashes, permitState, qrUrl, riddorCheck, weekOf, weeklyStats,
  type ItpSignoff, type ItpStep, type SiteLocation,
} from "./quality.ts";

const locs: SiteLocation[] = [
  { id: "c", siteId: "s", parentId: null, name: "Block C", kind: "block" },
  { id: "c3", siteId: "s", parentId: "c", name: "Level 3", kind: "level" },
  { id: "c3r2", siteId: "s", parentId: "c3", name: "Riser 2", kind: "room" },
  { id: "c4", siteId: "s", parentId: "c", name: "Level 4", kind: "level" },
];

test("location path and children", () => {
  assert.equal(locationPath(locs, "c3r2"), "Block C › Level 3 › Riser 2");
  assert.equal(locationPath(locs, "missing"), "");
  assert.deepEqual(locationAndChildren(locs, "c").sort(), ["c", "c3", "c3r2", "c4"]);
  assert.equal(locationsOverlap(locs, "c3", "c3r2"), true);
  assert.equal(locationsOverlap(locs, "c4", "c3r2"), false);
});

test("QR links round trip", () => {
  const url = qrUrl("https://intrades.app/", "c3r2");
  assert.equal(url, "https://intrades.app/q/c3r2");
  assert.equal(parseScan(url), "c3r2");
  assert.equal(parseScan("/q/c3r2?x=1"), "c3r2");
  assert.equal(parseScan(" c3r2 "), "c3r2");
  assert.equal(parseScan("hello world"), null);
  assert.equal(parseScan(""), null);
});

test("hold points block closing up until accepted in order", () => {
  const steps: ItpStep[] = [
    { id: "a", text: "Studs to drawing", kind: "witness", by: "qc" },
    { id: "b", text: "Services before boarding", kind: "hold", by: "qc" },
    { id: "c", text: "Board finish", kind: "review", by: "qc" },
  ];
  const s: ItpSignoff[] = [];
  assert.equal(canCloseUp(steps, s, "c3").blockedBy?.id, "b");
  s.push({ stepId: "b", locationId: "c3", by: "QC", at: "2026-12-01T10:00:00Z", result: "rejected", note: "" });
  assert.equal(itpStatus(steps, s, "c3")[1].state, "rejected");
  assert.equal(canCloseUp(steps, s, "c3").ok, false);
  s.push({ stepId: "b", locationId: "c3", by: "QC", at: "2026-12-02T10:00:00Z", result: "accepted", note: "" });
  assert.equal(canCloseUp(steps, s, "c3").ok, true);
  assert.equal(canCloseUp(steps, s, "c4").ok, false, "sign-offs are per location");
  assert.deepEqual(itpProgress(steps, s, "c3"), { done: 1, total: 3, percent: 33 });
});

test("permit states", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const p = { id: "1", typeId: "hot-works" as const, locationId: "c3", from: "2026-12-18T08:00:00Z", to: "2026-12-18T16:00:00Z", closedAt: null };
  assert.equal(permitState(p, now), "active");
  assert.equal(permitState({ ...p, to: "2026-12-18T12:30:00Z" }, now), "ending");
  assert.equal(permitState({ ...p, to: "2026-12-18T11:00:00Z" }, now), "expired");
  assert.equal(permitState({ ...p, closedAt: "x" }, now), "closed");
  assert.equal(permitState({ ...p, suspended: true }, now), "suspended");
  assert.equal(permitState({ ...p, from: "2026-12-18T13:00:00Z" }, now), "not-started");
});

test("permit clashes: incompatible pairs stop, overlaps warn, other places pass", () => {
  const now = new Date("2026-12-18T09:00:00Z");
  const live = [{ id: "cs", typeId: "confined-space" as const, locationId: "c3r2", from: "2026-12-18T08:00:00Z", to: "2026-12-18T16:00:00Z", closedAt: null }];
  const hot = { typeId: "hot-works" as const, locationId: "c3", from: "2026-12-18T10:00:00Z", to: "2026-12-18T12:00:00Z" };
  assert.equal(permitClashes(live, hot, locs, now)[0].level, "stop");
  assert.equal(permitClashes(live, { ...hot, typeId: "height" }, locs, now)[0].level, "warn");
  assert.equal(permitClashes(live, { ...hot, locationId: "c4" }, locs, now).length, 0);
  assert.equal(permitClashes(live, { ...hot, from: "2026-12-18T17:00:00Z", to: "2026-12-18T18:00:00Z" }, locs, now).length, 0);
});

test("RIDDOR", () => {
  const at = "2026-12-01T10:00:00Z";
  assert.deepEqual(riddorCheck({ kind: "near-miss", occurredAt: at }).reportable, false);
  assert.equal(riddorCheck({ kind: "accident", specifiedInjury: true, occurredAt: at }).deadline, "2026-12-11");
  assert.equal(riddorCheck({ kind: "accident", daysOff: 8, occurredAt: at }).deadline, "2026-12-16");
  const four = riddorCheck({ kind: "accident", daysOff: 4, occurredAt: at });
  assert.equal(four.reportable, false);
  assert.equal(four.recordOnly, true);
  assert.equal(riddorCheck({ kind: "dangerous-occurrence", occurredAt: at }).reportable, true);
});

test("audit score ignores N/A", () => {
  assert.equal(auditScore(["yes", "yes", "no", "na"]), 67);
  assert.equal(auditScore(["na"]), 100);
  assert.equal(auditRating(92).label, "Good");
  assert.equal(auditRating(80).label, "Satisfactory");
  assert.equal(auditRating(40).label, "Poor");
});

test("check due dates", () => {
  const now = new Date("2026-12-18T09:00:00");
  assert.equal(nextDue("2026-12-11", 7), "2026-12-18");
  assert.equal(checkDueState("2026-12-10", 7, now).state, "expired");
  assert.equal(checkDueState("2026-12-12", 7, now).state, "expiring");
  assert.equal(checkDueState("2026-12-17", 7, now).state, "ok");
  assert.equal(checkDueState(null, 7, now).state, "missing");
  assert.equal(checkDueState("2026-12-17", 1, now).state, "expiring", "a daily check is due today");
});

test("handover readiness", () => {
  assert.deepEqual(handoverReadiness({ openSnags: 0, itpAccepted: 4, itpTotal: 4, holdPointsOpen: 0, certsReceived: 2, certsNeeded: 2 }), { percent: 100, ready: true, blockers: [] });
  const r = handoverReadiness({ openSnags: 1, itpAccepted: 2, itpTotal: 4, holdPointsOpen: 1, certsReceived: 1, certsNeeded: 2 });
  assert.equal(r.ready, false);
  assert.deepEqual(r.blockers, ["1 snag still open", "1 hold point not signed", "1 certificate missing"]);
  assert.ok(r.percent < 100);
});

test("weeks, trends and weekly stats", () => {
  assert.deepEqual(weekOf("2026-12-18"), { from: "2026-12-14", to: "2026-12-20" });
  assert.deepEqual(weekOf("2026-12-14"), { from: "2026-12-14", to: "2026-12-20" });
  const issues = [
    { raisedAt: "2026-12-15T09:00:00Z", closedAt: null, state: "open", severity: "high", company: "A" },
    { raisedAt: "2026-12-08T09:00:00Z", closedAt: "2026-12-16T09:00:00Z", state: "closed", severity: "low", company: "B" },
  ];
  const t = issueTrend(issues, "2026-12-18", 2);
  assert.deepEqual(t, [{ week: "2026-12-07", raised: 1, closed: 0 }, { week: "2026-12-14", raised: 1, closed: 1 }]);
  const w = weeklyStats({ from: "2026-12-14", to: "2026-12-20", issues, incidents: [{ at: "2026-12-15T10:00:00Z", kind: "near-miss" }], permits: [], audits: [{ at: "2026-12-16", score: 80 }, { at: "2026-12-17", score: 90 }], inspections: [], talks: [{ at: "2026-12-15", sentTo: 10, acknowledged: 8 }] });
  assert.equal(w.raised, 1);
  assert.equal(w.closed, 1);
  assert.equal(w.openAtEnd, 1);
  assert.equal(w.highOpen, 1);
  assert.equal(w.nearMisses, 1);
  assert.equal(w.auditAvg, 85);
  assert.equal(w.talkReadRate, 80);
});

test("offline queue keeps order and skips duplicates", () => {
  let q = enqueue([], { id: "b", at: "2026-12-18T10:00:00Z", text: "B" });
  q = enqueue(q, { id: "a", at: "2026-12-18T09:00:00Z", text: "A" });
  q = enqueue(q, { id: "a", at: "2026-12-18T09:00:00Z", text: "A" });
  assert.deepEqual(q.map((x) => x.id), ["a", "b"]);
});
