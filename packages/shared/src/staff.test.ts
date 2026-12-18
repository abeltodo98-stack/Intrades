import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STAFF_ROLES, STAFF_VIEWS, staffRole, inPackage, checkWorkEmail, seatsLeft, normaliseCompanyNumber, sameName, isDirector,
  issueSummary, shortfallAlerts, visitorAllowed,
} from "./staff.ts";
import { ALL_TRADES } from "./trades.ts";

test("every staff title has a unique id and a view with tools", () => {
  assert.equal(new Set(STAFF_ROLES.map((r) => r.id)).size, STAFF_ROLES.length);
  for (const r of STAFF_ROLES) assert.ok(STAFF_VIEWS[r.view].tools.length > 0, r.id);
  assert.equal(staffRole("site-manager")?.view, "site");
  assert.equal(staffRole("qc-inspector")?.view, "inspector");
});

test("QC and H&S titles are also operative trades, for freelancers", () => {
  for (const t of ["QC inspector", "Health and safety advisor", "Health and safety manager"]) assert.ok(ALL_TRADES.includes(t), t);
  assert.equal(new Set(ALL_TRADES).size, ALL_TRADES.length);
});

test("package managers only see trades in their package", () => {
  const people = [{ trade: "Dryliner" }, { trade: "Electrician" }, { trade: "Bricklayer" }];
  assert.deepEqual(inPackage("pm-interiors", people).map((p) => p.trade), ["Dryliner"]);
  assert.deepEqual(inPackage("pm-mep", people).map((p) => p.trade), ["Electrician"]);
  assert.equal(inPackage("site-manager", people).length, 3);
});

test("staff invites need a work email on the company's domain", () => {
  assert.equal(checkWorkEmail("sam@gmail.com").ok, false);
  assert.equal(checkWorkEmail("not an email").ok, false);
  assert.equal(checkWorkEmail("sam@acme-build.co.uk").ok, true);
  assert.equal(checkWorkEmail("sam@acme-build.co.uk", "acme-build.co.uk").ok, true);
  assert.equal(checkWorkEmail("sam@other.co.uk", "acme-build.co.uk").ok, false);
  assert.equal(seatsLeft(2, false), 1);
  assert.equal(seatsLeft(5, false), 0);
  assert.equal(seatsLeft(50, true), Infinity);
});

test("company numbers are normalised to Companies House format", () => {
  assert.equal(normaliseCompanyNumber("1234567"), "01234567");
  assert.equal(normaliseCompanyNumber("sc 123456"), "SC123456");
  assert.equal(normaliseCompanyNumber("OC401234"), "OC401234");
  assert.equal(normaliseCompanyNumber("ABC"), "");
  assert.equal(normaliseCompanyNumber("123456789"), "");
});

test("director check matches Companies House officer names", () => {
  assert.ok(sameName("Tomasz Nowak", "NOWAK, Tomasz Piotr"));
  assert.ok(sameName("T Nowak", "NOWAK, Tomasz"));
  assert.ok(!sameName("Tomasz Nowak", "KOWALSKI, Tomasz"));
  const officers = [
    { name: "NOWAK, Tomasz", role: "director" },
    { name: "SMITH, Jane", role: "secretary" },
    { name: "REID, Connor", role: "director", resignedOn: "2025-01-01" },
  ];
  assert.ok(isDirector("Tomasz Nowak", officers));
  assert.ok(!isDirector("Jane Smith", officers), "a secretary is not a director");
  assert.ok(!isDirector("Connor Reid", officers), "a resigned director no longer counts");
});

test("issueSummary counts open, overdue, awaiting check and per company", () => {
  const s = issueSummary([
    { state: "open", due: "2026-12-10", severity: "high", company: "Apex" },
    { state: "open", due: "2026-12-30", severity: "low", company: "Apex" },
    { state: "open", due: "2026-12-30", severity: "medium", company: "Brightwire" },
    { state: "fixed", due: "2026-12-12", severity: "medium", company: "Brightwire" },
    { state: "closed", due: "2026-12-01", severity: "low", company: "Apex" },
  ], "2026-12-18");
  assert.deepEqual([s.open, s.overdue, s.awaitingCheck, s.closed, s.high], [3, 1, 1, 1, 1]);
  assert.deepEqual(s.byCompany, [{ company: "Apex", open: 2 }, { company: "Brightwire", open: 1 }]);
});

test("shortfall alerts read naturally", () => {
  assert.deepEqual(shortfallAlerts([{ trade: "Dryliner", short: 3 }, { trade: "Electrician", short: 1 }, { trade: "Plumber", short: 0 }], "tomorrow"),
    ["3 dryliners short tomorrow", "1 electrician short tomorrow"]);
  assert.deepEqual(shortfallAlerts([{ trade: "Gateman / Banksman", short: 2 }]), ["2 gatemen / banksmen short today"]);
});

test("visitors can only use the sites they were added to, until their end date", () => {
  const v = { siteIds: ["st0"], until: "2026-12-31" };
  assert.ok(visitorAllowed(v, "st0", "2026-12-18"));
  assert.ok(!visitorAllowed(v, "st1", "2026-12-18"));
  assert.ok(!visitorAllowed(v, "st0", "2027-01-02"));
});
