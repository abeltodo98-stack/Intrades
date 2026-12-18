"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { describeSearch, distanceMiles, isUrgent } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { JobsTabs, JobCard } from "@/components/JobsUI";
import { AreaBar, filterJobs, useJobFilters, type Filters } from "@/components/JobFilters";
import { useDemo } from "@/lib/store";
import { useJobs, saveSearch, useJobsState } from "@/lib/jobs";

export default function JobsPage() {
  return <RequireAccount><NavBar /><JobsTabs /><Board /></RequireAccount>;
}

function Board() {
  const s = useDemo();
  const { jobs } = useJobs();
  const st = useJobsState();
  const [f, set] = useJobFilters();
  const [saved, setSaved] = useState(false);
  const list = useMemo(() => {
    if (!jobs) return [];
    const out = filterJobs(jobs, f).map((j) => ({ job: j, miles: f.place ? distanceMiles(f.place, j) : null }));
    if (f.sort === "rate") out.sort((a, b) => b.job.dayRate - a.job.dayRate);
    if (f.sort === "near") out.sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0));
    if (f.sort === "soon") out.sort((a, b) => a.job.startDate.localeCompare(b.job.startDate));
    return out;
  }, [jobs, f]);
  const urgent = list.filter((x) => isUrgent(x.job)).length;
  const draft = f.place ? { trade: f.trade, centre: { lat: f.place.lat, lng: f.place.lng, label: f.place.label }, radiusMiles: f.travel ? null : f.radius, maxMinutes: f.travel?.max ?? null, mode: f.travel?.mode ?? "car" as const, minDayRate: f.minRate, shortNoticeOnly: false } : null;
  const already = !!draft && st.searches.some((x) => describeSearch(x) === describeSearch(draft));

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <section className="card space-y-3 p-4">
        <AreaBar f={f} set={set} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
          <p className="text-slate-600">
            {!jobs ? "Loading jobs…" : <><b>{list.length}</b> open job{list.length === 1 ? "" : "s"}{f.place ? ` ${f.travel ? `within ${f.travel.max} min by ${f.travel.mode === "car" ? "car" : "public transport"}` : f.radius ? `within ${f.radius} miles` : "by distance"} of ${f.place.label}` : " across the UK"}{urgent ? <>, <Link href="/jobs/urgent" className="font-semibold text-red-700 underline">{urgent} short notice</Link></> : null}</>}
          </p>
          <div className="flex items-center gap-2">
            <select className="input w-auto py-1.5 text-sm" aria-label="Sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
              <option value="rate">Highest day rate</option>
              <option value="near" disabled={!f.place}>Nearest</option>
              <option value="soon">Starting soonest</option>
            </select>
            {draft && (
              <button className="btn-brand px-3 py-1.5 text-sm" disabled={already || saved} onClick={() => { saveSearch({ ...draft, alerts: true }, jobs ?? []); setSaved(true); }}>
                {already || saved ? "✓ Search saved" : "🔔 Save search and alert me"}
              </button>
            )}
          </div>
        </div>
        {saved && <p className="text-xs text-slate-500">Saved: {draft && describeSearch(draft)}. We’ll alert you when a new match is posted. <Link href="/jobs/saved" className="underline">Manage saved searches</Link></p>}
      </section>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {list.slice(0, 120).map(({ job, miles }) => <JobCard key={job.id} job={job} from={f.place} miles={miles} href={`/jobs/${job.id}`} />)}
      </div>
      {jobs && !list.length && <p className="card p-8 text-center text-slate-500">No open jobs match. Try a wider area or a lower day rate, or save the search and we’ll tell you when one comes up.</p>}
      {list.length > 120 && <p className="text-center text-sm text-slate-500">Showing 120. Narrow by trade or area to see the rest.</p>}
      <p className="text-xs text-slate-500">Demo: these job posts are made up, placed on real sites from the map so you can try the flow. Travel times are estimates from straight-line distance; the route link on each job gives the exact time.{s.profile?.role !== "tradesperson" && " Firms post jobs from the Post a job tab."}</p>
    </main>
  );
}
