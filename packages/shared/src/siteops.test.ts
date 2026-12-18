import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bookingClashes, canSignDaywork, clashesFor, concernCode, dayworkTotals, freeSlots, labourGaps, missingForecasts, nextPaymentStep, nextWorkWeek,
  paymentDates, planConflicts, rangesOverlap, shortfalls, slotsBetween, valuation, variationValue, weatherRisks, welfareScores, workAtRisk, workWeek,
  type Booking, type DayworkSheet, type PlanItem, type WeatherHour,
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

test("labour gaps and shortfalls", () => {
  const needs = [{ siteId: "s", day: "d1", trade: "Dryliner", heads: 6 }, { siteId: "s", day: "d2", trade: "Dryliner", heads: 6 }, { siteId: "s", day: "d1", trade: "Electrician", heads: 3 }];
  const fc = [{ siteId: "s", day: "d1", trade: "Dryliner", company: "A", heads: 4 }, { siteId: "s", day: "d1", trade: "Dryliner", company: "B", heads: 1 }, { siteId: "s", day: "d2", trade: "Dryliner", company: "A", heads: 6 }, { siteId: "s", day: "d1", trade: "Electrician", company: "C", heads: 4 }];
  const g = labourGaps(needs, fc);
  assert.deepEqual(g.find((x) => x.day === "d1" && x.trade === "Dryliner"), { day: "d1", trade: "Dryliner", needed: 6, forecast: 5, gap: -1 });
  assert.deepEqual(shortfalls(g), [{ trade: "Dryliner", worst: -1, days: ["d1"] }]);
  assert.deepEqual(missingForecasts(["A", "B", "C", "D"], fc, ["d1", "d2"]), ["D"]);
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

test("valuation: retention, previous certificates and CIS on labour only", () => {
  const v = valuation({ grossToDate: 100_000, materialsToDate: 30_000, prevGrossToDate: 80_000, prevMaterialsToDate: 25_000, retentionPct: 5, cis: "net" });
  assert.equal(v.retentionHeld, 5000);
  assert.equal(v.thisPeriod, 19_000);
  assert.equal(v.materials, 4750);
  assert.equal(v.cisDeduction, 2850);
  assert.equal(v.payable, 16_150);
  assert.equal(valuation({ grossToDate: 100_000, materialsToDate: 30_000, prevGrossToDate: 80_000, prevMaterialsToDate: 25_000, retentionPct: 5, cis: "gross" }).payable, 19_000);
  assert.equal(valuation({ grossToDate: 10_000, materialsToDate: 0, prevGrossToDate: 0, prevMaterialsToDate: 0, retentionPct: 0, cis: "unverified" }).cisDeduction, 3000);
});

test("Construction Act dates and next step", () => {
  assert.deepEqual(paymentDates("2026-12-01"), { due: "2026-12-08", paymentNoticeBy: "2026-12-13", payLessBy: "2026-12-22", finalDate: "2026-12-29" });
  assert.deepEqual(nextPaymentStep({ appliedOn: "2026-12-01", status: "submitted", noticeSent: false }, "2026-12-10"), { text: "Payment notice", by: "2026-12-13", overdue: false });
  assert.equal(nextPaymentStep({ appliedOn: "2026-12-01", status: "submitted", noticeSent: false }, "2026-12-14")?.overdue, true);
  assert.equal(nextPaymentStep({ appliedOn: "2026-12-01", status: "valued", noticeSent: true }, "2026-12-15")?.text, "Last day for a pay-less notice");
  assert.equal(nextPaymentStep({ appliedOn: "2026-12-01", status: "valued", noticeSent: true }, "2026-12-23")?.text, "Final date for payment");
  assert.equal(nextPaymentStep({ appliedOn: "2026-12-01", status: "paid", noticeSent: true }, "2026-12-23"), null);
});

test("weather risks group hours and flag planned work", () => {
  const h = (hr: number, gust: number, temp = 8, rain = 0): WeatherHour => ({ time: `2026-12-18T${String(hr).padStart(2, "0")}:00`, gustMph: gust, windMph: gust / 2, tempC: temp, rainMm: rain });
  const hours = [h(6, 50), h(7, 20), h(8, 31), h(9, 40), h(10, 33), h(11, 20), h(12, 20, 1)];
  const crane = weatherRisks(hours).filter((r) => r.rule.id === "crane");
  assert.equal(crane.length, 1);
  assert.equal(crane[0].level, "stop");
  assert.equal(crane[0].peak, 40);
  assert.equal(crane[0].from, "2026-12-18T08:00");
  assert.equal(crane[0].to, "2026-12-18T10:00");
  const lift = { id: "l", day: "2026-12-18", start: "10:30", end: "11:00", tags: ["crane" as const] };
  const late = { id: "m", day: "2026-12-18", start: "11:00", end: "12:00", tags: ["crane" as const] };
  assert.deepEqual(workAtRisk([lift, late], crane).map((x) => x.item.id), ["l"]);
  assert.equal(weatherRisks(hours).some((r) => r.rule.id === "concrete"), true);
});

test("welfare scores use each person's latest rating", () => {
  const r = welfareScores([
    { siteId: "s", by: "a", at: "1", scores: { Toilets: 1 } }, { siteId: "s", by: "a", at: "2", scores: { Toilets: 4 } }, { siteId: "s", by: "b", at: "1", scores: { Toilets: 2, Cleanliness: 5 } }, { siteId: "t", by: "c", at: "1", scores: { Toilets: 5 } },
  ], "s");
  assert.equal(r.count, 2);
  assert.equal(r.byFacility.find((f) => f.facility === "Toilets")?.avg, 3);
  assert.equal(r.overall, 4);
  assert.match(concernCode(123456), /^[A-Z2-9]{6}$/);
  assert.notEqual(concernCode(1), concernCode(2));
});
