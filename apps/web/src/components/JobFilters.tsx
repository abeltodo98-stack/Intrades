"use client";
import { useEffect, useState } from "react";
import { TRADE_GROUPS, distanceMiles, jobOpen, travelMinutes, type JobPost } from "@intrades/shared";
import { TravelSelect, type Travel } from "@/components/JobsUI";
import { useDemo } from "@/lib/store";
import { lookupPostcode, currentPosition, type Place } from "@/lib/geo";

const KEY = "intrades-jobs-filters-v1";
export interface Filters { place: Place | null; postcode: string; trade: string; minRate: number; radius: number | null; travel: Travel; sort: "rate" | "near" | "soon" }
const RATES = [0, 150, 180, 200, 220, 250, 300];
const RADII = [5, 10, 15, 25, 50];

/** Shared filtering for the board and the short-notice board. */
export function filterJobs(jobs: JobPost[], f: Pick<Filters, "place" | "trade" | "minRate" | "radius" | "travel">) {
  return jobs.filter((j) => {
    if (!jobOpen(j)) return false;
    if (f.trade && j.trade !== f.trade) return false;
    if (j.dayRate < f.minRate) return false;
    if (f.place && f.travel) return travelMinutes(f.place, j, f.travel.mode, j.station) <= f.travel.max;
    if (f.place && f.radius) return distanceMiles(f.place, j) <= f.radius;
    return true;
  });
}

export function useJobFilters(defaults: Partial<Filters> = {}) {
  const s = useDemo();
  const [f, setF] = useState<Filters>({ place: null, postcode: s.profile?.postcode ?? "", trade: "", minRate: 0, radius: s.profile?.travelMiles ?? 25, travel: null, sort: "rate", ...defaults });
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off restore from localStorage after mount
    try { setF((cur) => ({ ...cur, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") })); } catch {}
    setRestored(true);
  }, []);
  useEffect(() => { if (restored) localStorage.setItem(KEY, JSON.stringify(f)); }, [restored, f]);
  // Start from the home postcode when no area has been picked yet.
  useEffect(() => {
    if (!restored || f.place || !f.postcode) return;
    lookupPostcode(f.postcode).then((place) => setF((cur) => (cur.place ? cur : { ...cur, place }))).catch(() => {});
  }, [restored, f.place, f.postcode]);
  return [f, (patch: Partial<Filters>) => setF((cur) => ({ ...cur, ...patch }))] as const;
}

export function AreaBar({ f, set }: { f: Filters; set: (p: Partial<Filters>) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function go(fn: () => Promise<Place>) {
    setBusy(true); setMsg("");
    try { set({ place: await fn() }); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-2">
      <form className="flex flex-wrap gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); go(() => lookupPostcode(f.postcode)); }}>
        <input className="input max-w-36 uppercase" placeholder="Postcode" aria-label="Postcode" value={f.postcode} onChange={(e) => set({ postcode: e.target.value })} />
        <button className="btn-primary" disabled={busy} type="submit">Search</button>
        <button className="btn-ghost" disabled={busy} type="button" onClick={() => go(currentPosition)}>📍 My location</button>
        <select className="input w-auto" aria-label="Distance" value={f.travel ? "travel" : String(f.radius)} disabled={!f.place || !!f.travel}
          onChange={(e) => set({ radius: e.target.value === "all" ? null : Number(e.target.value) })}>
          {f.travel && <option value="travel">By travel time</option>}
          {RADII.map((r) => <option key={r} value={r}>Within {r} miles</option>)}
          <option value="all">Any distance</option>
        </select>
        <TravelSelect value={f.travel} onChange={(travel) => set({ travel })} disabled={!f.place} />
      </form>
      <div className="flex flex-wrap gap-2 text-sm">
        <select className="input w-auto max-w-56" aria-label="Trade" value={f.trade} onChange={(e) => set({ trade: e.target.value })}>
          <option value="">All trades</option>
          {TRADE_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.trades.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
        </select>
        <select className="input w-auto" aria-label="Minimum day rate" value={f.minRate} onChange={(e) => set({ minRate: Number(e.target.value) })}>
          {RATES.map((r) => <option key={r} value={r}>{r ? `£${r}+ a day` : "Any day rate"}</option>)}
        </select>
      </div>
      {msg && <p className="text-sm text-red-700">{msg}</p>}
    </div>
  );
}

