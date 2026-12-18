"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PAID_LABELS, canRateFirm, firmSlug, type PaidWhen } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { JobsTabs, PayBadge } from "@/components/JobsUI";
import { useDemo } from "@/lib/store";
import { useJobs, useJobsState, useReputation, workedFor, rateFirm } from "@/lib/jobs";

export default function PayPage() {
  return <RequireAccount><NavBar /><JobsTabs /><Suspense><Pay /></Suspense></RequireAccount>;
}

function Pay() {
  const s = useDemo();
  const st = useJobsState();
  const { jobs } = useJobs();
  const rep = useReputation();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const focus = params.get("firm");
  const mine = workedFor(s, st.hires);
  // Every firm with a job post, plus firms from the operative's own history.
  const firms = useMemo(() => {
    const m = new Map<string, { id: string; name: string; jobs: number }>();
    for (const j of jobs ?? []) { const f = m.get(j.firmId) ?? { id: j.firmId, name: j.firm, jobs: 0 }; f.jobs++; m.set(j.firmId, f); }
    for (const h of s.profile?.history ?? []) { const id = firmSlug(h.contractor.split(/\s*,\s*(?=[A-Z])/)[0]); if (h.contractor && !m.has(id)) m.set(id, { id, name: h.contractor, jobs: 0 }); }
    return [...m.values()];
  }, [jobs, s.profile?.history]);
  const query = q.trim().toLowerCase();
  const shown = firms
    .filter((f) => !query || f.name.toLowerCase().includes(query))
    .sort((a, b) => Number(b.id === focus) - Number(a.id === focus) || rep(b.id).count - rep(a.id).count);
  const toRate = firms.filter((f) => mine.includes(f.id));

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <section className="card p-4 text-sm">
        <h2 className="text-lg font-bold">💷 Does this firm pay on time?</h2>
        <p className="mt-1 text-slate-600">Operatives rate how firms paid after working on their sites. Only people with confirmed time on a firm’s site can rate it (from Intrades timesheets or a signed-off work history), once a month at most, and ratings older than 18 months drop off. A verdict shows after 3 ratings. Firms see turn-up records on applicants in return, so trust builds both ways.</p>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Rate firms you’ve worked for</h3>
        {toRate.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Once you’ve worked a shift through Intrades, or a site manager confirms a job in your work history, you can rate how that firm paid.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">{toRate.map((f) => <RateRow key={f.id} id={f.id} name={f.name} />)}</ul>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">All firms</h3>
          <input className="input max-w-60 text-sm" placeholder="Search firms" aria-label="Search firms" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {shown.slice(0, 60).map((f) => {
            const r = rep(f.id);
            return (
              <li key={f.id} className={`card p-3.5 ${f.id === focus ? "border-amber-300 ring-4 ring-amber-100" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="truncate font-semibold">{f.name}</div><div className="text-xs text-slate-500">{f.jobs} open job{f.jobs === 1 ? "" : "s"}</div></div>
                  <div className="text-right"><div className="text-lg font-bold">{r.count ? r.score.toFixed(1) : "–"}</div><div className="text-[10px] text-slate-400">out of 5</div></div>
                </div>
                <div className="mt-2"><PayBadge rep={r} /></div>
                {r.count > 0 && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-red-100"><div className="h-full bg-green-500" style={{ width: `${r.onTimePercent}%` }} /></div>
                )}
                {r.count > 0 && <p className="mt-1 text-xs text-slate-500">{r.count} verified rating{r.count === 1 ? "" : "s"} · {r.againPercent}% would work there again{r.notPaid ? ` · ${r.notPaid} not paid` : ""}</p>}
              </li>
            );
          })}
        </ul>
      </section>
      <p className="text-xs text-slate-500">Demo: ratings are made up, except the ones you add here.</p>
    </main>
  );
}

function RateRow({ id, name }: { id: string; name: string }) {
  const st = useJobsState();
  const rep = useReputation()(id);
  const check = canRateFirm(id, [id], st.ratings);
  const [paid, setPaid] = useState<PaidWhen | "">("");
  const [again, setAgain] = useState(true);
  return (
    <li className="py-3 text-sm">
      <div className="flex items-center justify-between gap-2"><b>{name}</b><PayBadge rep={rep} compact /></div>
      {check.ok ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {(Object.keys(PAID_LABELS) as PaidWhen[]).map((k) => (
            <button key={k} type="button" onClick={() => setPaid(k)} className={`chip text-xs ${paid === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300"}`}>{PAID_LABELS[k]}</button>
          ))}
          <label className="ml-1 flex items-center gap-1 text-xs"><input type="checkbox" className="accent-amber-500" checked={again} onChange={(e) => setAgain(e.target.checked)} />I’d work for them again</label>
          <button className="btn-brand ml-auto px-3 py-1.5 text-xs" disabled={!paid} onClick={() => paid && rateFirm(id, paid, again)}>Submit rating</button>
        </div>
      ) : <p className="mt-1 text-xs text-slate-500">✓ {check.reason}</p>}
    </li>
  );
}
