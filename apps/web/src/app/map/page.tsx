"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, filterSites, timeLeft, hasLongRunway, type Site, type SiteCategory } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { SiteDetail } from "@/components/SiteDetail";
import { CATEGORY_COLOURS } from "@/components/SitesMap";
import { useDemo, isPremium } from "@/lib/store";
import { lookupPostcode, currentPosition, type Place } from "@/lib/geo";

const SitesMap = dynamic(() => import("@/components/SitesMap").then((m) => m.SitesMap), { ssr: false });
const RADII = [5, 10, 25, 50, 100];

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
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<"map" | "list">("map");

  useEffect(() => {
    fetch("/data/sites.json").then((r) => r.json()).then((d) => setAll(d.sites)).catch(() => setLoadError("Couldn't load sites."));
  }, []);

  const live = useMemo(() => all.filter((x) => timeLeft(x).status !== "finished"), [all]);
  const results = useMemo(
    () => filterSites(live, { centre: place, radiusMiles: place ? radius : null, categories: cats, longRunwayOnly: premium && longOnly }),
    [live, place, radius, cats, longOnly, premium],
  );
  const longCount = useMemo(() => live.filter((x) => hasLongRunway(x)).length, [live]);
  const current = results.find((x) => x.id === selected) ?? null;

  async function go(fn: () => Promise<Place>) {
    setBusy(true); setMsg("");
    try { setPlace(await fn()); if (radius == null) setRadius(25); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div className="z-20 space-y-2 border-b border-slate-200 bg-white p-3 shadow-sm">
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
          {(Object.keys(CATEGORY_LABELS) as SiteCategory[]).map((c) => {
            const on = cats.includes(c);
            return <button key={c} type="button" onClick={() => setCats(on ? cats.filter((x) => x !== c) : [...cats, c])}
              className={`chip text-xs ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLOURS[c] }} />{CATEGORY_LABELS[c]}</button>;
          })}
          {premium ? (
            <button type="button" onClick={() => setLongOnly(!longOnly)}
              className={`chip text-xs font-semibold ${longOnly ? "border-amber-500 bg-amber-400 text-slate-900" : "border-amber-400 bg-amber-50 text-amber-800"}`}>⏳ 2+ years left ({longCount})</button>
          ) : (
            <Link href="/plans" className="chip border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800">🔒 2+ years left · Premium</Link>
          )}
        </div>
        <p className="text-sm text-slate-600">
          {loadError || msg || (all.length === 0 ? "Loading sites…" : <><b>{results.length.toLocaleString("en-GB")}</b> active sites {place ? (radius != null ? `within ${radius} miles of ${place.label}` : `sorted by distance from ${place.label}`) : "across the UK"}</>)}
        </p>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <aside className={`${view === "list" ? "flex" : "hidden"} w-full flex-col overflow-y-auto border-r border-slate-200 bg-white md:flex md:w-[380px]`}>
          {results.slice(0, 200).map((x) => {
            const t = timeLeft(x);
            return (
              <button key={x.id} onClick={() => { setSelected(x.id); setView("map"); }}
                className={`border-b border-slate-100 p-3 text-left hover:bg-slate-50 ${selected === x.id ? "bg-amber-50" : ""}`}>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLOURS[x.category] }} />{CATEGORY_LABELS[x.category]}
                  {x.distance != null && <span>· {x.distance.toFixed(1)} mi</span>}
                </div>
                <div className="mt-0.5 line-clamp-2 font-semibold leading-snug">{x.name}</div>
                <div className="mt-1 flex items-center justify-between text-sm">
                  <span className="text-slate-500">{x.postcode}</span>
                  <span className={`font-semibold ${t.status === "upcoming" ? "text-sky-700" : "text-amber-700"}`}>{t.label}</span>
                </div>
              </button>
            );
          })}
          {results.length > 200 && <p className="p-3 text-center text-sm text-slate-500">Showing the nearest 200. Search a postcode to narrow down.</p>}
        </aside>
        <div className="relative flex-1">
          <SitesMap sites={results} centre={place} radiusMiles={place ? radius : null} selectedId={selected} onSelect={setSelected} />
          {current && (
            <div className="absolute inset-x-0 bottom-0 z-10 h-[70%] overflow-hidden rounded-t-2xl bg-white shadow-2xl md:inset-y-3 md:left-auto md:right-3 md:h-auto md:w-[400px] md:rounded-2xl">
              <SiteDetail site={current} distance={current.distance} onClose={() => setSelected(null)} />
            </div>
          )}
        </div>
        {!current && <button className="btn-primary absolute bottom-4 left-1/2 z-10 -translate-x-1/2 shadow-lg md:hidden" onClick={() => setView(view === "map" ? "list" : "map")}>
          {view === "map" ? "☰ List" : "🗺 Map"}
        </button>}
      </div>
    </div>
  );
}
