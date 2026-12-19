import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bookingClashes, canSignDaywork, clashesFor, concernCode, dayworkTotals, freeSlots, nextWorkWeek,
  planConflicts, rangesOverlap, slotsBetween, variationValue, workWeek,
  type Booking, type DayworkSheet, type PlanItem,
} from "./siteops.ts";

const bk = (id: string, start: string, end: string, resource: string, extra: Partial<Booking> = {}): Booking =>
  ({ id, siteId: "s", day: "2026-12-18", start, end, kind: "delivery", resource, company: "A", bookedBy: "x", what: "y", status: "approved", ...extra });

test("time ranges and slots", () => {
  assert.equal(rangesOverlap({ start: "08:00", end: "09:00" }, { start: "08:30", end: "09:30" }), true);
  assert.equal(rangesOverlap({ start: "08:00", end: "09:00" }, { start: "09:00", end: "09:30" }), false);
  assert.deepEqual(slotsBetween("07:30", "09:00"), ["07:30", "08:00", "08:30"]);
});

test("bookings clash on the same gate or crane, including a crane lift that also holds a gate", () => {
  const list = [bk("a", "08:00", "08:30", "g1"), bk("b", "08:15", "08:45", "g1"), bk("c", "08:00", "09:00", "g2"), bk("d", "10:00", "11:00", "tc1", { kind: "crane", alsoGate: "g1" }), bk("e", "10:30", "11:00", "g1")];
  const ids = bookingClashes(list).map(([x, y]) => x.id + y.id).sort();
  assert.deepEqual(ids, ["ab", "de"]);
  assert.equal(bookingClashes([bk("a", "08:00", "08:30", "g1"), bk("b", "08:00", "08:30", "g1", { status: "declined" })]).length, 0);
  const { id: _id, status: _s, ...req } = bk("n", "08:20", "08:50", "g1");
  assert.deepEqual(clashesFor(req, list).map((b) => b.id).sort(), ["a", "b"]);
  assert.deepEqual(freeSlots(list, "s", "2026-12-18", "g1", "07:30", "09:30", 30), ["07:30", "09:00"]);
});

test("plan conflicts: hot works or crane lifts over another company's gang", () => {
  const p = (id: string, company: string, tags: PlanItem["tags"], zone = "L4"): PlanItem => ({ id, siteId: "s", day: "d", zone, company, activity: id, start: "08:00", end: "12:00", heads: 2, tags });
  assert.equal(planConflicts([p("a", "X", ["hot-works"]), p("b", "Y", [])]).length, 1);
  assert.equal(planConflicts([p("a", "X", []), p("b", "Y", [])]).length, 0);
  assert.equal(planConflicts([p("a", "X", ["hot-works"]), p("b", "Y", [], "L5")]).length, 0);
});

test("work weeks", () => {
  assert.deepEqual(workWeek("2026-12-18"), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  assert.equal(nextWorkWeek("2026-12-18")[0], "2026-12-21");
  assert.equal(workWeek("2026-12-20")[0], "2026-12-14");
});

test("daywork totals, signing rules and variation value", () => {
  const s: DayworkSheet = { id: "1", siteId: "s", ref: "DW1", day: "2026-12-15", company: "A", zone: "L1", description: "x", instructedBy: "R", labour: [{ name: "a", trade: "t", hours: 6, rate: 32 }, { name: "b", trade: "t", hours: 6, rate: 19 }], materials: [{ text: "bricks", cost: 100 }], plant: [{ text: "skip", cost: 50 }], photos: ["p"], status: "submitted" };
  assert.deepEqual(dayworkTotals(s), { hours: 12, labour: 306, materials: 115, plant: 55, total: 476 });
  assert.equal(canSignDaywork(s, "2026-12-18").ok, true);
  assert.equal(canSignDaywork({ ...s, photos: [] }, "2026-12-18").ok, false);
  assert.equal(canSignDaywork(s, "2026-12-30").ok, false);
  assert.equal(canSignDaywork({ ...s, status: "signed" }, "2026-12-18").ok, false);
  const vo = { id: "v", siteId: "s", ref: "VO1", title: "t", company: "A", instructedBy: "R", at: "", status: "instructed" as const, quote: null, agreed: null };
  assert.deepEqual(variationValue(vo, [{ ...s, status: "signed", variationId: "v" }]), { value: 476, basis: "daywork" });
  assert.deepEqual(variationValue({ ...vo, quote: 900 }, []), { value: 900, basis: "quote" });
  assert.deepEqual(variationValue({ ...vo, quote: 900, agreed: 850 }, []), { value: 850, basis: "agreed" });
});

test("concern codes are short and differ", () => {
  assert.match(concernCode(123456), /^[A-Z2-9]{6}$/);
  assert.notEqual(concernCode(1), concernCode(2));
});
