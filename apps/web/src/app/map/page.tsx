"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BUILDING_TYPE_LABELS, CATEGORY_LABELS, WORK_GROUPS, JOB_TAGS, buildingType, isLikelyHiring, filterSites, timeLeft, hasLongRunway, jobOpen, isUrgent, distanceMiles, type Site, type SiteCategory } from "@intrades/shared";
import { TradePicker } from "@/components/TradePicker";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { SiteDetail } from "@/components/SiteDetail";
import { MapLegend, PinIcon } from "@/components/MapLegend";
import { CATEGORY_COLOURS, GROUP_COLOURS, type Highlight } from "@/lib/pins";
import { useDemo, isPremium, activeRole } from "@/lib/store";
import { lookupPostcode, currentPosition, type Place } from "@/lib/geo";
import { useJobs } from "@/lib/jobs";
import { JobCard, JobDetail } from "@/components/JobsUI";

const SitesMap = dynamic(() => import("@/components/SitesMap").then((m) => m.SitesMap), { ssr: false });
const RADII = [5, 10, 15, 25, 50, 100];

// The user's map choices, kept on this device so the map opens as they left it.
const SAVED_KEY = "intrades-map-filters-v1";
interface SavedFilters { place: Place | null; radius: number | null; postcode: string; cats: SiteCategory[]; longOnly: boolean; trades: string[]; tags: string[]; highlight: Highlight; showJobs?: boolean }
function loadSaved(): Partial<SavedFilters> {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) ?? "{}"); } catch { return {}; }
}

export default function MapPage() {
  return <RequireAccount><NavBar /><Finder /></RequireAccount>;
}

function Finder() {
  const s = useDemo();
  const premium = isPremium(s);
  const [all, setAll] = useState<Site[]>([]);
  const [loadError, setLoadError] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [radius, setRadius] = useState<number | null>(s.profile?.travelMiles ?? 25);
  const [postcode, setPostcode] = useState(s.profile?.postcode ?? "");
  const [cats, setCats] = useState<SiteCategory[]>([]);
  const [longOnly, setLongOnly] = useState(false);
  const [trades, setTrades] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<"map" | "list">("map");
  const [highlight, setHighlight] = useState<Highlight>(null);
  const [restored, setRestored] = useState(false);
  const [showJobs, setShowJobs] = useState(true);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const { jobs, hiddenForCscs } = useJobs();
  // Cleaners without a CSCS card: only cleaning sites and sites with a job they can take, never site work that needs a card.
  const cardless = activeRole(s) === "tradesperson" && !s.profile?.cscs?.number;

  // Restore the last filters and area once, then save every change.
  useEffect(() => {
    const v = loadSaved();
    /* eslint-disable react-hooks/set-state-in-effect -- one-off restore from localStorage after mount */
    if (v.place !== undefined) setPlace(v.place);
    if (v.radius !== undefined) setRadius(v.radius);
    if (v.postcode !== undefined) setPostcode(v.postcode);
    if (v.cats) setCats(v.cats);
    if (v.longOnly !== undefined) setLongOnly(v.longOnly);
    if (v.trades) setTrades(v.trades);
    if (v.tags) setTags(v.tags);
    if (v.highlight !== undefined) setHighlight(v.highlight);
    if (v.showJobs !== undefined) setShowJobs(v.showJobs);
    // Links from a job or a site elsewhere in the app: /map?job=… or /map?site=…
    const q = new URLSearchParams(window.location.search);
    if (q.get("job")) { setSelectedJob(q.get("job")); setShowJobs(true); }
    else if (q.get("site")) setSelected(q.get("site"));
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (!restored) return;
    const v: SavedFilters = { place, radius, postcode, cats, longOnly, trades, tags, highlight, showJobs };
    localStorage.setItem(SAVED_KEY, JSON.stringify(v));
  }, [restored, place, radius, postcode, cats, longOnly, trades, tags, highlight, showJobs]);

  useEffect(() => {
    fetch("/data/sites.json").then((r) => r.json()).then((d) => setAll(d.sites)).catch(() => setLoadError("Couldn't load sites."));
  }, []);

  const openToMe = useMemo(() => (cardless && jobs ? new Set(jobs.filter((j) => jobOpen(j) && j.siteId).map((j) => j.siteId!)) : null), [cardless, jobs]);
  const live = useMemo(() => all.filter((x) => timeLeft(x).status !== "finished" && (!openToMe || x.category === "cleaning" || openToMe.has(x.id))), [all, openToMe]);
  const results = useMemo(
    () => filterSites(live, { centre: place, radiusMiles: place ? radius : null, categories: cats, longRunwayOnly: premium && longOnly, trades, tags }),
    [live, place, radius, cats, longOnly, premium, trades, tags],
  );
  const resultIds = useMemo(() => new Set(results.map((x) => x.id)), [results]);
  // Job posts on the sites shown, plus firms' own posts in the same area and trades.
  const shownJobs = useMemo(() => {
    if (!showJobs || !jobs) return [];
    return jobs.filter((j) => {
      if (!jobOpen(j)) return false;
      if (j.siteId) return resultIds.has(j.siteId);
      if (trades.length && !trades.includes(j.trade)) return false;
      return !place || radius == null || distanceMiles(place, j) <= radius;
    }).map((j) => ({ ...j, distance: place ? distanceMiles(place, j) : null }))
      .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || (a.distance ?? 0) - (b.distance ?? 0) || b.dayRate - a.dayRate);
  }, [showJobs, jobs, resultIds, trades, place, radius]);
  const jobPins = useMemo(() => shownJobs.map((j) => ({ id: j.id, lat: j.lat, lng: j.lng, dayRate: j.dayRate, urgent: isUrgent(j), title: j.title })), [shownJobs]);
  const currentJob = shownJobs.find((j) => j.id === selectedJob) ?? (selectedJob ? jobs?.find((j) => j.id === selectedJob) : undefined) ?? null;
  const pickSite = (id: string | null) => { setSelected(id); setSelectedJob(null); };
  const pickJob = (id: string | null) => { setSelectedJob(id); setSelected(null); };
  const longCount = useMemo(() => live.filter((x) => hasLongRunway(x)).length, [live]);
  const current = results.find((x) => x.id === selected) ?? null;
  const sharing = current ? live.filter((x) => x.postcode === current.postcode).length - 1 : 0;

  async function go(fn: () => Promise<Place>) {
    setBusy(true); setMsg("");
    try { setPlace(await fn()); if (radius == null) setRadius(25); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div className="z-20 space-y-2.5 border-b border-slate-200/80 bg-white px-3 py-3 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)] sm:px-5">
        <form className="flex flex-wrap gap-2 max-md:[&>*]:text-sm" onSubmit={(e) => { e.preventDefault(); go(() => lookupPostcode(postcode)); }}>
          <input className="input max-w-32 uppercase sm:max-w-44" placeholder="Postcode" aria-label="Postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} />
          <button className="btn-primary" disabled={busy} type="submit">Search</button>
          <button className="btn-ghost" disabled={busy} type="button" onClick={() => go(currentPosition)}>📍 Use my location</button>
          <select className="input w-auto" aria-label="Distance" value={place ? String(radius) : "all"} disabled={!place}
            onChange={(e) => setRadius(e.target.value === "all" ? null : Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>Within {r} miles</option>)}
            <option value="all">Any distance</option>
          </select>
          <button className="btn-ghost" type="button" onClick={() => { setPlace(null); setSelected(null); }}>🇬🇧 All UK</button>
        </form>
        <div className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 md:mx-0 md:flex-wrap md:px-0 [&>*]:shrink-0">
          <button type="button" onClick={() => setPanel(true)}
            className={`chip text-xs font-semibold ${trades.length + tags.length ? "border-amber-500 bg-amber-400 text-slate-900" : "border-slate-900 bg-white"}`}>
            🛠 Trades{trades.length + tags.length ? ` (${trades.length + tags.length})` : " and job types"}
          </button>
          {s.profile?.mainTrade && (() => {
            const mine = s.profile.mainTrade;
            const on = trades.length === 1 && trades[0] === mine;
            return <button type="button" onClick={() => setTrades(on ? [] : [mine])}
              className={`chip text-xs font-semibold ${on ? "border-amber-500 bg-amber-400 text-slate-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
              ⭐ Needs my trade: {mine}</button>;
          })()}
          <button type="button" onClick={() => setShowJobs(!showJobs)}
            className={`chip text-xs font-semibold ${showJobs ? "border-green-700 bg-green-600 text-white" : "border-green-300 bg-green-50 text-green-800"}`}>
            💷 Job posts{jobs ? ` (${showJobs ? shownJobs.length : "off"})` : ""}</button>
          {WORK_GROUPS.map((g) => {
            const on = g.categories.every((c) => cats.includes(c));
            return <button key={g.id} type="button" onClick={() => setCats(on ? cats.filter((x) => !g.categories.includes(x)) : [...new Set([...cats, ...g.categories])])}
              className={`chip text-xs ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: GROUP_COLOURS[g.id] }} />{g.label}</button>;
          })}
          {premium ? (
            <button type="button" onClick={() => setLongOnly(!longOnly)}
              className={`chip text-xs font-semibold ${longOnly ? "border-amber-500 bg-amber-400 text-slate-900" : "border-amber-400 bg-amber-50 text-amber-800"}`}>⏳ 2+ years left ({longCount})</button>
          ) : (
            <Link href="/plans" className="chip border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800">🔒 2+ years left · Premium</Link>
          )}
        </div>
        <p className="text-[13px] text-slate-500">
          {loadError || msg || (all.length === 0 ? "Loading sites…" : <><b>{results.length.toLocaleString("en-GB")}</b> active sites{showJobs && <> and <b className="text-green-700">{shownJobs.length}</b> job posts</>} {place ? (radius != null ? `within ${radius} miles of ${place.label}` : `sorted by distance from ${place.label}`) : "across the UK"}</>)}
        </p>
        {cardless && (
          <p className="rounded-lg bg-sky-50 px-3 py-2 text-[13px] text-sky-900">
            🧽 Showing cleaning work that doesn’t need a CSCS card{hiddenForCscs ? ` (${hiddenForCscs.toLocaleString("en-GB")} jobs need one)` : ""}. <Link href="/profile/setup?step=cards" className="font-semibold underline">Add a CSCS card</Link> to see every site.
          </p>
        )}
      </div>

      {panel && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={() => setPanel(false)}>
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 p-4">
              <h2 className="text-lg font-bold">Filter by trade</h2>
              <button className="text-2xl leading-none text-slate-400" aria-label="Close" onClick={() => setPanel(false)}>×</button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {!!s.profile?.trades.length && (
                <button type="button" className="btn-ghost w-full text-sm" onClick={() => setTrades([...new Set([...trades, ...s.profile!.trades])])}>
                  ⭐ Use my trades ({s.profile.trades.length})
                </button>
              )}
              <TradePicker value={trades} onChange={setTrades} />
              <section>
                <h3 className="mb-2 text-sm font-semibold">Job type</h3>
                <div className="flex flex-wrap gap-1.5">
                  {JOB_TAGS.map(({ tag }) => {
                    const on = tags.includes(tag);
                    return <button key={tag} type="button" onClick={() => setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])}
                      className={`chip text-xs ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300"}`}>{tag}</button>;
                  })}
                </div>
              </section>
              <p className="text-xs text-slate-500">Public notices rarely list trades, so we match sites from their project type and the work described. Once contractors list their sites on Intrades, each site will show its exact trades.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 p-3">
              <button className="btn-ghost" onClick={() => { setTrades([]); setTags([]); }}>Clear</button>
              <button className="btn-brand" onClick={() => setPanel(false)}>Show {results.length.toLocaleString("en-GB")} sites</button>
            </div>
          </div>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        <aside className={`${view === "list" ? "flex" : "hidden"} w-full flex-col overflow-y-auto border-r border-slate-200/80 bg-[#f8f9fb] pb-2 md:flex md:w-[390px]`}>
          {shownJobs.length > 0 && (
            <div className="mx-2 mt-2 space-y-2">
              <p className="px-1 pt-1 text-[11px] font-bold uppercase tracking-wide text-green-700">💷 Job posts · {shownJobs.length}</p>
              {shownJobs.slice(0, 25).map((j) => <JobCard key={j.id} job={j} miles={j.distance} selected={selectedJob === j.id} onClick={() => { pickJob(j.id); setView("map"); }} />)}
              {shownJobs.length > 25 && <Link href="/jobs" className="block px-1 text-center text-xs font-semibold text-green-800 underline">All {shownJobs.length} jobs in the Jobs list</Link>}
              <p className="px-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">Sites · {results.length}</p>
            </div>
          )}
          {results.slice(0, 200).map((x) => {
            const t = timeLeft(x);
            const done = t.totalDays ? Math.min(1, Math.max(0, (t.totalDays - t.daysLeft) / t.totalDays)) : 0;
            return (
              <button key={x.id} onClick={() => { pickSite(x.id); setView("map"); }}
                className={`group mx-2 mt-2 rounded-xl border p-3.5 text-left transition ${selected === x.id ? "border-amber-300 bg-amber-50/60 ring-4 ring-amber-100" : "border-transparent hover:border-slate-200 hover:bg-white hover:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.35)]"}`}>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="inline-flex items-center gap-1.5"><PinIcon type={buildingType(x)} colour={CATEGORY_COLOURS[x.category]} size={18} title={BUILDING_TYPE_LABELS[buildingType(x)]} hiring={isLikelyHiring(x)} />{CATEGORY_LABELS[x.category]}
                    {isLikelyHiring(x) && <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-1.5 py-px text-[10px] normal-case tracking-normal text-green-700"><span className="h-1.5 w-1.5 rounded-full bg-green-500" />Likely hiring</span>}</span>
                  {x.distance != null && <span className="normal-case tracking-normal text-slate-400">{x.distance.toFixed(1)} mi</span>}
                </div>
                <div className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900">{x.name}</div>
                <div className="mt-2 flex items-center gap-3 text-[13px]">
                  <span className="shrink-0 text-slate-400">{x.postcode}</span>
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500" style={{ width: `${done * 100}%` }} /></span>
                  <span className={`shrink-0 font-semibold ${t.status === "upcoming" ? "text-sky-700" : "text-amber-700"}`}>{t.label}</span>
                </div>
              </button>
            );
          })}
          {results.length > 200 && <p className="p-3 text-center text-sm text-slate-500">Showing the nearest 200. Search a postcode to narrow down.</p>}
        </aside>
        <div className="relative flex-1">
          <SitesMap sites={results} centre={place} radiusMiles={place ? radius : null} selectedId={selected} onSelect={pickSite} highlight={highlight}
            jobs={jobPins} selectedJobId={selectedJob} onSelectJob={pickJob} />
          <MapLegend sites={results} highlight={highlight} onHighlight={setHighlight} className="absolute left-3 top-3 z-[5]" />
          {currentJob && !current && (
            <div className="absolute inset-x-0 bottom-0 z-10 h-[70%] overflow-hidden rounded-t-2xl bg-white shadow-2xl md:inset-y-3 md:left-auto md:right-3 md:h-auto md:w-[400px] md:rounded-2xl">
              <JobDetail job={currentJob} from={place} onClose={() => setSelectedJob(null)} />
            </div>
          )}
          {current && (
            <div className="absolute inset-x-0 bottom-0 z-10 h-[70%] overflow-hidden rounded-t-2xl bg-white shadow-2xl md:inset-y-3 md:left-auto md:right-3 md:h-auto md:w-[400px] md:rounded-2xl">
              <SiteDetail site={current} distance={current.distance} sharing={sharing} onClose={() => setSelected(null)} onOpenJob={pickJob} />
            </div>
          )}
        </div>
        {!current && !currentJob && <button className="btn-primary absolute bottom-4 left-1/2 z-10 -translate-x-1/2 shadow-lg md:hidden" onClick={() => setView(view === "map" ? "list" : "map")}>
          {view === "map" ? "☰ List" : "🗺 Map"}
        </button>}
      </div>
    </div>
  );
}
