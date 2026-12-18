"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { leadFirm, inductionFor, inductionPassed, formatDate, type SiteCategory } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useDemo, update } from "@/lib/store";
import { useSites } from "@/lib/sites";
import { useJobsState } from "@/lib/jobs";

export default function InductionPage() {
  return <RequireAccount><NavBar /><Suspense><InductionView /></Suspense></RequireAccount>;
}

function InductionView() {
  const { siteId } = useParams<{ siteId: string }>();
  const s = useDemo();
  const sites = useSites();
  const jobId = useSearchParams().get("job");
  const hired = useJobsState().hires.find((h) => h.jobId === jobId);
  const app = s.applications.find((a) => a.siteId === siteId);
  const found = sites?.find((x) => x.id === siteId);
  const site = useMemo(
    () => found ?? (app ? { name: app.site, description: "", category: app.category as SiteCategory, contractor: app.contractor, postcode: app.postcode } : null),
    [found, app],
  );
  const induction = useMemo(() => (site ? inductionFor(site) : null), [site]);
  const [read, setRead] = useState<Set<number>>(new Set());
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [checked, setChecked] = useState(false);
  const done = s.inductions[siteId];

  if (!site || !induction) {
    return <main className="mx-auto max-w-2xl p-6 text-center text-slate-500">{sites ? <>We couldn’t find this site. <Link href="/work" className="underline">Back to My work</Link></> : "Loading…"}</main>;
  }
  const p = s.profile!;

  if (done) {
    return (
      <main className="mx-auto w-full max-w-md space-y-4 p-4">
        <section className="card overflow-hidden">
          <div className="bg-[linear-gradient(135deg,#0b1220,#1e293b)] p-5 text-white">
            <p className="text-xs font-semibold tracking-[0.2em] text-amber-300">SITE INDUCTION PASS</p>
            <h1 className="mt-1 text-xl font-semibold leading-snug">{site.name}</h1>
            <p className="text-sm text-slate-400">{leadFirm(site.contractor)} · {site.postcode}</p>
          </div>
          <div className="flex items-center gap-4 p-5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200 ring-4 ring-green-500">
              {p.photo ? <img src={p.photo} alt={p.fullName} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-2xl font-bold text-slate-500">{p.fullName.slice(0, 1)}</div>}
            </div>
            <div className="text-sm">
              <div className="text-lg font-bold">{p.fullName}</div>
              <div className="text-slate-600">{app?.trade ?? p.mainTrade}{p.cscs?.number && ` · CSCS ${p.cscs.number}`}</div>
              <div className="mt-1 font-semibold text-green-700">✓ Passed {formatDate(done.completedAt.slice(0, 10))} · {done.questions}/{done.questions} correct</div>
            </div>
          </div>
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Show this at the gate on day one. {leadFirm(site.contractor)} still checks your CSCS card and gives a short site walk-round.</p>
        </section>
        {hired && <Link href={`/jobs/${hired.jobId}`} className="btn-brand w-full">Next: get your gate pass for {hired.job.trade}</Link>}
        <div className="flex gap-2">
          <Link href="/work" className="btn-ghost flex-1">Back to My work</Link>
          {app?.status === "offered" && <Link href={`/work/timesheet?site=${siteId}`} className="btn-primary flex-1">Clock in on day one</Link>}
        </div>
      </main>
    );
  }

  const allRead = read.size === induction.sections.length;
  const passed = inductionPassed(induction, answers);
  function submit() {
    setChecked(true);
    if (passed) update((st) => ({ ...st, inductions: { ...st.inductions, [siteId]: { completedAt: new Date().toISOString(), questions: induction!.quiz.length } } }));
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <header>
        <Link href="/work" className="text-sm text-slate-500">← My work</Link>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-amber-700">Site induction · about 5 minutes</p>
        <h1 className="text-2xl font-bold leading-snug">{site.name}</h1>
        <p className="text-sm text-slate-600">Read each part and tick it, then answer {induction.quiz.length} quick questions. Pass once and you arrive on day one ready to start, instead of waiting for an induction at the gate.</p>
      </header>

      {induction.sections.map((sec, i) => (
        <section key={sec.title} className={`card p-5 ${read.has(i) ? "border-green-300" : ""}`}>
          <h2 className="font-bold">{i + 1}. {sec.title}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700">{sec.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-amber-500" checked={read.has(i)}
              onChange={(e) => { const n = new Set(read); if (e.target.checked) n.add(i); else n.delete(i); setRead(n); }} />
            I have read and understood this
          </label>
        </section>
      ))}

      <section className={`card p-5 ${allRead ? "" : "pointer-events-none opacity-50"}`}>
        <h2 className="font-bold">Check your understanding</h2>
        {!allRead && <p className="text-sm text-slate-500">Tick every part above to unlock the questions.</p>}
        <ol className="mt-3 space-y-4">
          {induction.quiz.map((q, qi) => {
            const wrong = checked && answers[qi] !== q.answer;
            return (
              <li key={q.q}>
                <p className={`text-sm font-semibold ${wrong ? "text-red-700" : ""}`}>{qi + 1}. {q.q}{wrong && " Try again."}</p>
                <div className="mt-1.5 space-y-1.5">
                  {q.options.map((o, oi) => (
                    <label key={o} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${answers[qi] === oi ? "border-amber-400 bg-amber-50" : "border-slate-200"}`}>
                      <input type="radio" name={`q${qi}`} className="accent-amber-500" checked={answers[qi] === oi}
                        onChange={() => { const n = [...answers]; n[qi] = oi; setAnswers(n); setChecked(false); }} />
                      {o}
                    </label>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
        <button className="btn-brand mt-4 w-full" disabled={!allRead || answers.filter((a) => a != null).length < induction.quiz.length} onClick={submit}>Finish induction</button>
        {checked && !passed && <p className="mt-2 text-center text-sm text-red-700">Some answers aren’t right yet. Check the ones in red.</p>}
      </section>
      <p className="text-xs text-slate-500">A standard pre-start induction for this type of site. When {leadFirm(site.contractor)} lists the site on Intrades, their own induction and site rules replace it.</p>
    </main>
  );
}
