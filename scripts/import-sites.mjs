#!/usr/bin/env node
// Imports active UK construction contracts from Contracts Finder (Open Government Licence v3.0)
// and writes them to apps/web/public/data/sites.json for the map.
//
// Usage: node scripts/import-sites.mjs [--from 2020-01] [--out path]
// Only contracts with CPV 45* (construction work), a location, and an end date in the future are kept.

import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const API = "https://www.contractsfinder.service.gov.uk/api/rest/2/search_notices/json";
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const fromMonth = args.from ?? "2019-01";
const out = resolve(args.out ?? "apps/web/public/data/sites.json");

const ENTITIES = { "&amp;": "&", "&#039;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
const clean = (s = "") =>
  s.replace(/&amp;|&#039;|&quot;|&lt;|&gt;|&nbsp;/g, (m) => ENTITIES[m]).replace(/\s+/g, " ").trim();

// Keep in step with categoriseSite in packages/shared/src/sites.ts.
function categorise(codes, name) {
  if (/\bclean(ing|s|se|sing)?\b/i.test(name) && !/clean ?room/i.test(name)) return "cleaning";
  const has = (p) => codes.some((c) => c.startsWith(p));
  if (has("4523") || has("4524")) return "roads";
  if (has("4511") || has("4512")) return "groundworks";
  if (has("453")) return "mechanical-electrical";
  if (has("4545") || has("4526") || has("4544") || has("4542") || has("4543")) return "refurbishment";
  if (has("4521") || has("4522")) return "building";
  return "other";
}

const NOT_A_SITE = /framework|dynamic purchasing|\bdps\b|call[- ]off|term contract|reactive|responsive repairs|consultan|design services|approved list|select list|term maintenance|maintenance contract|joint venture|leasing|bulk sampling|surveys?\b|strategy|action plan|adaptation plan|design support|feasibility|inspection|legionella|water hygiene|gigabit|supplier contract|subsidy|cleaning services/i;

async function fetchWindow(from, to) {
  const body = {
    searchCriteria: { types: ["Contract"], statuses: ["Awarded"], cpvCodes: ["45000000"], publishedFrom: from, publishedTo: to },
    size: 1000,
  };
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
    if (res.ok) {
      const json = await res.json();
      if (json.hitCount > 1000) console.warn(`  ${from}..${to}: ${json.hitCount} hits, only 1000 returned; narrow the window`);
      return json.noticeList.map((n) => n.item);
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  throw new Error(`Contracts Finder failed for ${from}..${to}`);
}

function* halfMonths(startMonth) {
  const [y0, m0] = startMonth.split("-").map(Number);
  const now = new Date();
  for (let d = new Date(Date.UTC(y0, m0 - 1, 1)); d <= now; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const last = new Date(Date.UTC(y, d.getUTCMonth() + 1, 0)).getUTCDate();
    yield [`${y}-${m}-01`, `${y}-${m}-15`];
    yield [`${y}-${m}-16`, `${y}-${m}-${last}`];
  }
}

const today = new Date().toISOString().slice(0, 10);
const byKey = new Map();
let seen = 0;

for (const [from, to] of halfMonths(fromMonth)) {
  const items = await fetchWindow(from, to);
  seen += items.length;
  for (const it of items) {
    const end = it.end?.slice(0, 10);
    const start = it.start?.slice(0, 10);
    if (!end || !start || start.startsWith("0001") || end < today) continue;
    if (!it.coordinates || !it.postcode) continue;
    // Longer than 10 years is almost always a placeholder end date or a long lease, not a build.
    if ((Date.parse(end) - Date.parse(start)) / 86_400_000 > 3650) continue;
    if ((it.region ?? "").includes(",")) continue; // spread across several regions: not one site
    const name = clean(it.title).replace(/\s*(-\s*AWARD|\[CONSTRUCTOR\])\s*$/i, "").replace(/\s*(-\s*AWARD|\[CONSTRUCTOR\])\s*$/i, "");
    const description = clean(it.description);
    if (NOT_A_SITE.test(name) || NOT_A_SITE.test(description.slice(0, 300))) continue;
    const codes = `${it.cpvCodes ?? ""} ${it.cpvCodesExtended ?? ""}`.split(/\s+/).filter(Boolean);
    if (!codes.some((c) => c.startsWith("45"))) continue;
    const [lat, lng] = it.coordinates.split(",").map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const site = {
      id: it.id,
      name,
      description: description.slice(0, 600),
      category: categorise(codes, name),
      client: clean(it.organisationName),
      contractor: clean(it.awardedSupplier),
      postcode: it.postcode.toUpperCase(),
      lat,
      lng,
      region: !clean(it.region) || clean(it.region) === "Any region" ? "Not stated" : clean(it.region),
      startDate: start,
      endDate: end,
      valueGbp: it.awardedValue || it.valueLow || null,
      source: "contracts-finder",
      sourceUrl: `https://www.contractsfinder.service.gov.uk/Notice/${it.id}`,
    };
    const key = it.parentId || it.id;
    const prev = byKey.get(key);
    if (!prev || prev.endDate < site.endDate) byKey.set(key, site);
  }
  process.stdout.write(`\r${to}: ${seen} notices read, ${byKey.size} active sites kept`);
}

const sites = [...byKey.values()].sort((a, b) => a.id.localeCompare(b.id));
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ importedAt: new Date().toISOString(), source: "Contracts Finder, Open Government Licence v3.0", sites }));
console.log(`\nWrote ${sites.length} sites to ${out}`);
