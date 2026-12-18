"use client";
import Link from "next/link";
import { daysFromToday, formatDate, nextMonday } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { WorkTabs } from "@/components/WorkTabs";
import { useDemo, type Application } from "@/lib/store";
import { setApplication } from "@/lib/apply";
import { useJobsState, siteKey } from "@/lib/jobs";
import { HireSteps, liveStage, UrgentTag } from "@/components/JobsUI";
import { startLabel } from "@intrades/shared";

export default function WorkPage() {
  return <RequireAccount><NavBar /><WorkTabs /><Applications /></RequireAccount>;
}

function when(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function Applications() {
  const s = useDemo();
  const apps = s.applications.filter((a) => a.status !== "withdrawn");
  const open = s.shifts.find((x) => !x.clockOut);
  const due = apps.filter((a) => a.status === "offered" && !s.inductions[a.siteId]);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      {open && (
        <Link href="/work/timesheet" className="card flex items-center justify-between gap-3 border-green-300 bg-green-50 p-4 text-sm">
          <span><b className="text-green-900">🟢 On site at {open.site}</b><br /><span className="text-green-800">Clocked in at {new Date(open.clockIn).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></span>
          <span className="btn-primary text-sm">Clock out</span>
        </Link>
      )}
      {due.map((a) => (
        <Link key={a.siteId} href={`/work/induction/${a.siteId}`} className="card flex items-center justify-between gap-3 border-amber-300 bg-amber-50 p-4 text-sm">
          <span><b className="text-amber-900">Do your site induction for {a.site}</b><br /><span className="text-amber-800">You start {formatDate(a.startDate)}. It takes about 5 minutes, and you arrive ready to work.</span></span>
          <span className="btn-brand shrink-0 text-sm">Start</span>
        </Link>
      ))}

      <JobHires />
      {apps.length === 0 ? (
        <section className="card p-8 text-center">
          <p className="text-4xl">⚡</p>
          <h2 className="mt-2 text-lg font-bold">No applications yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">Open any site on the map and tap <b>Apply in one tap</b>. Your verified profile goes straight to the firm, with no forms.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/map" className="btn-brand">Find sites</Link>
            <Link href="/work/alerts" className="btn-ghost">Sites that need my trade</Link>
          </div>
        </section>
      ) : (
        <ul className="space-y-3">{apps.map((a) => <AppCard key={a.siteId} a={a} inducted={!!s.inductions[a.siteId]} onSite={s.shifts.some((x) => x.siteId === a.siteId)} />)}</ul>
      )}
    </main>
  );
}

function AppCard({ a, inducted, onSite }: { a: Application; inducted: boolean; onSite: boolean }) {
  const steps: [string, boolean][] = [["Applied", true], ["Offer", a.status === "offered"], ["Induction", inducted], ["On site", onSite]];
  const days = a.startDate ? daysFromToday(a.startDate) : null;
  return (
    <li className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold leading-snug">{a.site}</h3>
          <p className="text-sm text-slate-500">{a.contractor} · {a.postcode} · as <b className="text-slate-700">{a.trade}</b></p>
        </div>
        <span className="shrink-0 text-xs text-slate-400">Applied {when(a.appliedAt)}</span>
      </div>
      <ol className="mt-3 grid grid-cols-4 gap-1 text-center text-[11px] font-semibold">
        {steps.map(([label, done]) => (
          <li key={label}><div className={`h-1.5 rounded-full ${done ? "bg-amber-400" : "bg-slate-200"}`} /><span className={done ? "text-slate-800" : "text-slate-400"}>{done ? "✓ " : ""}{label}</span></li>
        ))}
      </ol>
      {a.status === "sent" ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="text-slate-600">With {a.contractor}. They see: {a.shared.join(" · ")}.</p>
          <p className="mt-2 text-xs text-slate-500">No firm on Intrades has replied in this demo, so you can play the next step yourself.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setApplication(a.siteId, { status: "offered", startDate: nextMonday() })}>Demo: firm offers a start</button>
            <Link href={`/work/induction/${a.siteId}`} className="btn-ghost px-3 py-1.5 text-sm">{inducted ? "✓ Induction done" : "Do the induction early"}</Link>
            <button className="px-2 text-sm text-slate-500 underline" onClick={() => setApplication(a.siteId, { status: "withdrawn" })}>Withdraw</button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-green-50 p-3 text-sm">
          <span className="mr-auto font-semibold text-green-900">
            Offer: start {formatDate(a.startDate)}{days != null && days > 0 ? ` (in ${days} day${days === 1 ? "" : "s"})` : days === 0 ? " (today)" : ""}
          </span>
          <Link href={`/work/induction/${a.siteId}`} className={inducted ? "btn-ghost px-3 py-1.5 text-sm" : "btn-brand px-3 py-1.5 text-sm"}>{inducted ? "✓ Induction pass" : "Do induction"}</Link>
          <Link href={`/work/timesheet?site=${a.siteId}`} className="btn-primary px-3 py-1.5 text-sm">Clock in</Link>
        </div>
      )}
    </li>
  );
}

/** Quick hires from job posts: where each one is, and the next step. */
function JobHires() {
  const s = useDemo();
  const hires = useJobsState().hires.filter((h) => h.stage !== "withdrawn" && h.stage !== "declined");
  if (!hires.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Job posts</h2>
      {hires.map((h) => {
        const stage = liveStage(h, !!s.inductions[siteKey(h.job)]);
        const next = { applied: "Waiting for the firm", offered: "Offer to accept", accepted: "Do the induction", inducted: "Get your gate pass", pass: "Gate pass ready" }[stage as "applied"] ?? "";
        return (
          <Link key={h.id} href={stage === "pass" ? `/jobs/${h.jobId}/pass` : `/jobs/${h.jobId}`} className="card block p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                {h.job.shortNotice && <UrgentTag />}
                <h3 className="mt-0.5 font-semibold leading-snug">{h.job.title}</h3>
                <p className="text-sm text-slate-500">{h.job.firm} · {h.job.postcode} · £{h.job.dayRate}/day · starts {startLabel(h.job)}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${stage === "offered" || stage === "accepted" || stage === "inducted" ? "bg-amber-400 text-slate-900" : stage === "pass" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>{next}</span>
            </div>
            <div className="mt-3"><HireSteps stage={stage} /></div>
          </Link>
        );
      })}
    </section>
  );
}
