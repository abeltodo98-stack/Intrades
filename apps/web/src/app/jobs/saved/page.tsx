"use client";
import Link from "next/link";
import { useState } from "react";
import { TRADE_GROUPS, describeSearch, type TravelMode } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { JobsTabs, JobCard } from "@/components/JobsUI";
import { useDemo } from "@/lib/store";
import { useJobs, useJobsState, useSearchAlerts, saveSearch, markSearchSeen, updateJobs } from "@/lib/jobs";
import { lookupPostcode } from "@/lib/geo";

export default function SavedPage() {
  return <RequireAccount><NavBar /><JobsTabs /><Saved /></RequireAccount>;
}

function Saved() {
  const st = useJobsState();
  const { bySearch } = useSearchAlerts();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <NewSearch />
      {st.searches.length === 0 && st.hydrated && (
        <p className="card p-6 text-center text-sm text-slate-500">No saved searches yet. Save one above, or from the <Link href="/jobs" className="underline">Jobs</Link> list with your filters set.</p>
      )}
      {st.searches.map((x) => {
        const r = bySearch.get(x.id);
        const isOpen = open === x.id;
        return (
          <section key={x.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">{describeSearch(x)}</h3>
                <p className="text-sm text-slate-500">{r ? <>{r.matches.length} open match{r.matches.length === 1 ? "" : "es"}{r.fresh.length > 0 && <b className="text-amber-700"> · {r.fresh.length} new</b>}</> : "…"}</p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-amber-500" checked={x.alerts}
                  onChange={(e) => updateJobs((s) => ({ ...s, searches: s.searches.map((y) => (y.id === x.id ? { ...y, alerts: e.target.checked } : y)) }))} />Alerts</label>
                <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => { setOpen(isOpen ? null : x.id); if (!isOpen && r) markSearchSeen(x.id, r.matches.map((j) => j.id)); }}>{isOpen ? "Hide" : "Show matches"}</button>
                <button className="text-slate-400 hover:text-red-600" aria-label="Delete search" onClick={() => updateJobs((s) => ({ ...s, searches: s.searches.filter((y) => y.id !== x.id) }))}>🗑</button>
              </div>
            </div>
            {isOpen && r && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {r.matches.slice(0, 40).map((j) => (
                  <div key={j.id} className="relative">
                    <JobCard job={j} from={x.centre} href={`/jobs/${j.id}`} />
                    {r.fresh.some((f) => f.id === j.id) && <span className="absolute right-3 top-[-8px] rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900 shadow">NEW</span>}
                  </div>
                ))}
                {!r.matches.length && <p className="text-sm text-slate-500">Nothing right now. We’ll alert you when a match is posted.</p>}
              </div>
            )}
          </section>
        );
      })}
      <p className="text-xs text-slate-500">You get an alert (badge on Jobs, and a phone notification if you allowed them on the Alerts tab in My work) when a new job matches a search with alerts on. Jobs posted before you saved a search don’t count as new.</p>
    </main>
  );
}

function NewSearch() {
  const s = useDemo();
  const { jobs } = useJobs();
  const [trade, setTrade] = useState(s.profile?.mainTrade ?? "");
  const [postcode, setPostcode] = useState(s.profile?.postcode ?? "");
  const [by, setBy] = useState<"miles" | TravelMode>("miles");
  const [amount, setAmount] = useState(15);
  const [rate, setRate] = useState(200);
  const [urgent, setUrgent] = useState(false);
  const [msg, setMsg] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      const pl = await lookupPostcode(postcode);
      saveSearch({ trade, centre: pl, radiusMiles: by === "miles" ? amount : null, maxMinutes: by === "miles" ? null : amount, mode: by === "transit" ? "transit" : "car", minDayRate: rate, shortNoticeOnly: urgent, alerts: true }, jobs ?? []);
      setMsg("Saved. We’ll alert you when a new match is posted.");
    } catch (err) { setMsg((err as Error).message); }
  }
  return (
    <form onSubmit={save} className="card space-y-3 p-4">
      <h2 className="font-bold">🔔 New saved search</h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select className="input w-auto max-w-52" aria-label="Trade" value={trade} onChange={(e) => setTrade(e.target.value)}>
          <option value="">Any trade</option>
          {TRADE_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.trades.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
        </select>
        <select className="input w-auto" aria-label="Distance or travel time" value={`${by}:${amount}`} onChange={(e) => { const [b, n] = e.target.value.split(":"); setBy(b as typeof by); setAmount(Number(n)); }}>
          {[5, 10, 15, 25, 50].map((n) => <option key={n} value={`miles:${n}`}>Within {n} miles</option>)}
          {[20, 30, 45, 60].map((n) => <option key={`c${n}`} value={`car:${n}`}>🚗 {n} min drive</option>)}
          {[30, 45, 60].map((n) => <option key={`t${n}`} value={`transit:${n}`}>🚆 {n} min on public transport</option>)}
        </select>
        <span>of</span>
        <input className="input max-w-28 uppercase" placeholder="Postcode" aria-label="Postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} required />
        <select className="input w-auto" aria-label="Minimum day rate" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
          {[0, 150, 180, 200, 220, 250, 300].map((r) => <option key={r} value={r}>{r ? `£${r}+ a day` : "Any rate"}</option>)}
        </select>
        <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-amber-500" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />Short notice only</label>
        <button className="btn-brand" type="submit">Save</button>
      </div>
      {msg && <p className="text-sm text-slate-600">{msg}</p>}
    </form>
  );
}
