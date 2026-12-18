"use client";
import Link from "next/link";
import { useMemo } from "react";
import { FIRST_DIBS_MILES, FIRST_DIBS_MINUTES, distanceMiles, isUrgent, shortNoticeAccess } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { JobsTabs, JobCard } from "@/components/JobsUI";
import { AreaBar, filterJobs, useJobFilters } from "@/components/JobFilters";
import { useDemo, update, activeRole } from "@/lib/store";
import { useJobs } from "@/lib/jobs";

export default function UrgentPage() {
  return <RequireAccount><NavBar /><JobsTabs /><Urgent /></RequireAccount>;
}

function Urgent() {
  const s = useDemo();
  const { jobs } = useJobs();
  const [f, set] = useJobFilters();
  const p = s.profile!;
  const available = p.workStatus.state === "available-now";
  const me = f.place ? { lat: f.place.lat, lng: f.place.lng, available } : null;
  const list = useMemo(() => {
    if (!jobs) return [];
    return filterJobs(jobs.filter((j) => isUrgent(j)), { ...f, minRate: f.minRate })
      .map((j) => ({ job: j, miles: f.place ? distanceMiles(f.place, j) : null, access: shortNoticeAccess(j, me) }))
      .sort((a, b) => a.job.startDate.localeCompare(b.job.startDate) || (a.miles ?? 0) - (b.miles ?? 0));
  }, [jobs, f, me?.lat, me?.lng, me?.available]); // eslint-disable-line react-hooks/exhaustive-deps
  const visible = list.filter((x) => x.access.canSee);
  const hidden = list.length - visible.length;
  function setAvailable(on: boolean) {
    update((st) => ({ ...st, profile: { ...st.profile!, workStatus: { ...st.profile!.workStatus, state: on ? "available-now" : "" } } }));
  }
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <section className="card flex flex-wrap items-center justify-between gap-3 border-red-200 bg-[linear-gradient(135deg,#fff1f2,#ffffff)] p-4">
        <div className="max-w-xl text-sm">
          <h2 className="text-lg font-bold">⚡ Work starting today or tomorrow</h2>
          <p className="text-slate-600">Firms post here when they need people fast: “Need 2 labourers tomorrow 7am”. For the first {FIRST_DIBS_MINUTES} minutes each post goes only to operatives who are <b>available now</b> and within {FIRST_DIBS_MILES} miles, so being available gets you first pick.</p>
        </div>
        <label className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ${available ? "bg-green-600 text-white ring-green-700" : "bg-white text-slate-800 ring-slate-300"}`}>
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
          {available ? "🟢 I’m available now" : "Mark me available now"}
        </label>
      </section>
      <section className="card p-4"><AreaBar f={f} set={set} /></section>
      <p className="text-sm text-slate-600">
        {!jobs ? "Loading…" : <><b>{visible.length}</b> short-notice job{visible.length === 1 ? "" : "s"} you can take{f.place ? ` near ${f.place.label}` : ""}.</>}
        {hidden > 0 && <> {hidden} more {hidden === 1 ? "is" : "are"} with available operatives nearby first{available ? "" : ". Mark yourself available to see posts close to you straight away"}.</>}
      </p>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {visible.map(({ job, miles, access }) => (
          <div key={job.id} className="relative">
            <JobCard job={job} from={f.place} miles={miles} href={`/jobs/${job.id}`} />
            {access.firstDibs && <span className="absolute right-3 top-[-8px] rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">You see this first · {access.minutesToPublic} min</span>}
          </div>
        ))}
      </div>
      {jobs && !visible.length && <p className="card p-8 text-center text-slate-500">Nothing short notice right now. Widen the area, or save a short-notice search and we’ll alert you.</p>}
      {activeRole(s) !== "tradesperson" && <Link href="/jobs/post?urgent=1" className="btn-brand w-full">Need people tomorrow? Post a short-notice job</Link>}
    </main>
  );
}
