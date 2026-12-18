import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sharedSites, mutualConnections, degree, suggestConnections, networkAccess, outreachLeft, rankPeople,
  endorsementCounts, canEndorse, companyMatches, FREE_FIRM_OUTREACH_PER_MONTH, type Graph,
} from "./network.ts";

const site = (from: string, to: string, name = "Foss Basin", postcode = "LS11 9AT") => ({ site: name, postcode, from, to });

test("sharedSites finds overlapping time on the same site", () => {
  const s = sharedSites([site("2026-08-03", "2026-11-27")], [site("2026-09-01", "2026-12-20")]);
  assert.equal(s.length, 1);
  assert.equal(s[0].from, "2026-09-01");
  assert.equal(s[0].to, "2026-11-27");
  assert.equal(s[0].days, 88);
});

test("sharedSites ignores different sites and non-overlapping dates", () => {
  assert.equal(sharedSites([site("2026-01-01", "2026-02-01")], [site("2026-03-01", "2026-04-01")]).length, 0);
  assert.equal(sharedSites([site("2026-01-01", "2026-02-01")], [site("2026-01-01", "2026-02-01", "Other job")]).length, 0);
  assert.equal(sharedSites([site("2026-01-01", "2026-02-01")], [site("2026-01-01", "2026-02-01", "Foss Basin", "M1 1AA")]).length, 0);
});

test("sharedSites matches names regardless of case and punctuation", () => {
  assert.equal(sharedSites([site("2026-01-01", "2026-02-01", "NEA CDF Lot 2 - Foss Basin")], [site("2026-01-15", "2026-03-01", "nea cdf lot 2 foss basin")]).length, 1);
});

const graph: Graph = { me: ["a"], a: ["b"], b: ["c"] };

test("mutual connections and degree", () => {
  assert.deepEqual(mutualConnections(graph, "me", "b"), ["a"]);
  assert.equal(degree(graph, "me", "a"), 1);
  assert.equal(degree(graph, "a", "me"), 1);
  assert.equal(degree(graph, "me", "b"), 2);
  assert.equal(degree(graph, "me", "c"), 3);
});

test("suggestions put people you worked with first, then mutual connections", () => {
  const me = { id: "me", history: [site("2026-08-03", "2026-11-27")] };
  const members = [
    { id: "a", history: [] },
    { id: "b", history: [] },
    { id: "c", history: [site("2026-10-01", "2026-10-10")] },
    { id: "d", history: [site("2026-08-01", "2026-12-01")] },
    { id: "e", history: [] },
  ];
  const s = suggestConnections(me, members, graph, ["e"]);
  assert.deepEqual(s.map((x) => x.member.id), ["d", "c", "b"]);
  assert.equal(s[0].reason, "worked-together");
  assert.equal(s[2].reason, "mutual");
});

test("workers connect and message free with no limit", () => {
  const a = networkAccess("tradesperson", false);
  assert.equal(a.connectAndMessage, true);
  assert.equal(a.outreachLimit, null);
  assert.equal(a.searchBeyondNetwork, true);
  assert.equal(a.seeProfileViewers, false);
  assert.equal(a.priorityPlacement, false);
  assert.deepEqual(outreachLeft(a, 500), { allowed: true, remaining: null });
});

test("free firms get limited outreach and search; premium firms don't", () => {
  const free = networkAccess("contractor", false);
  assert.equal(free.outreachLimit, FREE_FIRM_OUTREACH_PER_MONTH);
  assert.equal(free.searchBeyondNetwork, false);
  assert.deepEqual(outreachLeft(free, 2), { allowed: true, remaining: FREE_FIRM_OUTREACH_PER_MONTH - 2 });
  assert.equal(outreachLeft(free, FREE_FIRM_OUTREACH_PER_MONTH).allowed, false);
  const paid = networkAccess("main-contractor", true);
  assert.equal(paid.outreachLimit, null);
  assert.equal(paid.searchBeyondNetwork, true);
  assert.equal(paid.priorityPlacement, false);
});

test("premium workers get the extras", () => {
  const a = networkAccess("tradesperson", true);
  assert.equal(a.seeProfileViewers, true);
  assert.equal(a.advancedFilters, true);
  assert.equal(a.priorityPlacement, true);
});

test("rankPeople shows premium workers first, then closer connections", () => {
  const people = [
    { id: "c", name: "Cara", role: "tradesperson" as const, premium: false },
    { id: "a", name: "Al", role: "tradesperson" as const, premium: false },
    { id: "b", name: "Bo", role: "tradesperson" as const, premium: true },
    { id: "f", name: "Firm", role: "contractor" as const, premium: true },
  ];
  assert.deepEqual(rankPeople(people, graph, "me").map((p) => p.id), ["b", "a", "c", "f"]);
});

test("endorsements count each person once per skill", () => {
  const list = [
    { from: "a", to: "me", skill: "Electrician" },
    { from: "a", to: "me", skill: "Electrician" },
    { from: "b", to: "me", skill: "Electrician" },
    { from: "b", to: "me", skill: "Cable puller" },
    { from: "b", to: "x", skill: "Electrician" },
  ];
  assert.deepEqual(endorsementCounts(list, "me").map((e) => [e.skill, e.count]), [["Electrician", 2], ["Cable puller", 1]]);
});

test("only connections can endorse, and only listed trades", () => {
  assert.equal(canEndorse(graph, "me", "a", "Electrician", ["Electrician"]), true);
  assert.equal(canEndorse(graph, "me", "a", "Plumber", ["Electrician"]), false);
  assert.equal(canEndorse(graph, "me", "b", "Electrician", ["Electrician"]), false);
});

test("companyMatches ignores case and punctuation", () => {
  assert.equal(companyMatches("BAM Nuttall Ltd", ["BAM Nuttall"]), true);
  assert.equal(companyMatches("Laing O'Rourke Delivery Limited", ["laing orourke"]), true);
  assert.equal(companyMatches("Kier Graham Defence", ["Willmott Dixon"]), false);
});
