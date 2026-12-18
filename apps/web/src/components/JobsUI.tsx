"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  HIRE_STEPS, PARKING_LABELS, describeMinutes, formatDate, gatePassBlockers, isUrgent, missingTickets, shortNoticeAccess, startLabel, stepIndex, travelMinutes,
  type JobPost, type PayReputation, type TravelMode,
} from "@intrades/shared";
import { useDemo, activeRole } from "@/lib/store";
import { useJobsState, useReputation, useSearchAlerts, applyToJob, acceptOffer, setHire, siteKey, heldTickets, type Hire } from "@/lib/jobs";
import { blockersFor } from "@/lib/apply";

/** Header and tabs for the jobs area. */
export function JobsTabs() {
  const path = usePathname();
  const s = useDemo();
  const { fresh } = useSearchAlerts();
  const firm = s.hydrated && activeRole(s) !== "tradesperson";
  const tabs = [
    { href: "/jobs", label: "Jobs", badge: null as number | null },
    { href: "/jobs/urgent", label: "⚡ Short notice", badge: null },
    { href: "/jobs/saved", label: "Saved searches", badge: fresh.length || null },
    { href: "/jobs/pay", label: "Pay ratings", badge: null },
    ...(firm ? [{ href: "/jobs/post", label: "Post a job", badge: null }] : []),
  ];
  return (
    <div className="bg-[linear-gradient(90deg,#0b1220,#111a2e)] px-4 pt-6 text-white">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
        <p className="text-sm text-slate-400">Real shifts posted by firms, with the day rate, start, tickets and parking up front.</p>
        <nav className="-mx-4 mt-4 flex gap-1 overflow-x-auto px-4 text-sm">
          {tabs.map((t) => {
            const on = t.href === "/jobs" ? path === "/jobs" : path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-xl px-3.5 py-2 ${on ? "bg-[#f5f6f8] font-semibold text-slate-900" : "text-slate-300 hover:text-white"}`}>
                {t.label}{t.badge != null && <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-amber-400 text-slate-900" : "bg-white/15"}`}>{t.badge}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

const BADGE_STYLE: Record<PayReputation["badge"], string> = {
  "pays-on-time": "bg-green-50 text-green-800 ring-green-200",
  "mostly-on-time": "bg-amber-50 text-amber-800 ring-amber-200",
  "often-late": "bg-red-50 text-red-700 ring-red-200",
  "too-few": "bg-slate-50 text-slate-500 ring-slate-200",
};

export function PayBadge({ rep, compact = false }: { rep: PayReputation; compact?: boolean }) {
  const icon = rep.badge === "pays-on-time" ? "✓" : rep.badge === "often-late" ? "!" : "£";
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${BADGE_STYLE[rep.badge]}`}
      title={rep.count ? `${rep.onTimePercent}% paid on time across ${rep.count} verified ratings in the last 18 months` : "No verified pay ratings yet"}>
      {icon} {rep.label}{!compact && rep.badge !== "too-few" && ` · ${rep.onTimePercent}% on time`}
    </span>
  );
}

export function UrgentTag() {
  return <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">⚡ Short notice</span>;
}

export type Travel = { mode: TravelMode; max: number } | null;

export const TRAVEL_OPTIONS: { label: string; value: Travel }[] = [
  { label: "Any travel time", value: null },
  { label: "🚗 Up to 20 min", value: { mode: "car", max: 20 } },
  { label: "🚗 Up to 30 min", value: { mode: "car", max: 30 } },
  { label: "🚗 Up to 45 min", value: { mode: "car", max: 45 } },
  { label: "🚗 Up to 1 hour", value: { mode: "car", max: 60 } },
  { label: "🚆 Up to 30 min", value: { mode: "transit", max: 30 } },
  { label: "🚆 Up to 45 min", value: { mode: "transit", max: 45 } },
  { label: "🚆 Up to 1 hour", value: { mode: "transit", max: 60 } },
];

export function TravelSelect({ value, onChange, disabled, className = "" }: { value: Travel; onChange: (t: Travel) => void; disabled?: boolean; className?: string }) {
  const idx = TRAVEL_OPTIONS.findIndex((o) => o.value?.mode === value?.mode && o.value?.max === value?.max);
  return (
    <select className={`input w-auto ${className}`} aria-label="Travel time" disabled={disabled} value={Math.max(0, idx)}
      title={disabled ? "Search a postcode or use your location first" : "Estimated door-to-door time"}
      onChange={(e) => onChange(TRAVEL_OPTIONS[Number(e.target.value)].value)}>
      {TRAVEL_OPTIONS.map((o, i) => <option key={o.label} value={i}>{o.label}</option>)}
    </select>
  );
}

/** Drive and public transport estimates from a point, for a card or panel. */
export function TravelLine({ from, job }: { from: { lat: number; lng: number } | null; job: JobPost }) {
  if (!from) return null;
  const car = travelMinutes(from, job, "car");
  const pt = travelMinutes(from, job, "transit", job.station);
  return <span className="whitespace-nowrap">🚗 {describeMinutes(car)} · 🚆 {describeMinutes(pt)}</span>;
}

export function JobCard({ job, from, miles, href, onClick, selected }: { job: JobPost; from: { lat: number; lng: number } | null; miles?: number | null; href?: string; onClick?: () => void; selected?: boolean }) {
  const rep = useReputation()(job.firmId);
  const st = useJobsState();
  const hire = st.hires.find((h) => h.jobId === job.id && h.stage !== "withdrawn");
  const urgent = isUrgent(job);
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">{urgent && <UrgentTag />}<PayBadge rep={rep} compact /></div>
          <h3 className="mt-1 text-[15px] font-semibold leading-snug text-slate-900">{job.title}</h3>
          <p className="truncate text-[13px] text-slate-500">{job.firm} · {job.postcode}{miles != null && ` · ${miles.toFixed(1)} mi`}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-lg font-bold text-slate-900">£{job.dayRate}</div>
          <div className="text-[11px] text-slate-500">a day</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-slate-600">
        <span className={urgent ? "font-semibold text-red-700" : "font-semibold text-slate-800"}>▶ {startLabel(job)}</span>
        <span>{job.weeks} week{job.weeks === 1 ? "" : "s"}</span>
        <span>{job.headcount - job.filled} of {job.headcount} place{job.headcount === 1 ? "" : "s"} left</span>
        <span>🅿 {PARKING_LABELS[job.parking].split(":")[0]}</span>
        <TravelLine from={from} job={job} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {job.tickets.map((t) => <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">{t}</span>)}
        {hire && <span className="ml-auto rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">✓ {HIRE_STEPS[Math.max(0, stepIndex(hire.stage))].label}</span>}
      </div>
    </>
  );
  const cls = `block w-full rounded-xl border bg-white p-3.5 text-left transition hover:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.35)] ${selected ? "border-amber-300 ring-4 ring-amber-100" : urgent ? "border-red-200" : "border-slate-200"}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

/** The five quick-hire steps as a bar. */
export function HireSteps({ stage }: { stage: Hire["stage"] }) {
  const at = stepIndex(stage);
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-[11px] font-semibold">
      {HIRE_STEPS.map((step, i) => (
        <li key={step.stage}><div className={`h-1.5 rounded-full ${i <= at ? "bg-amber-400" : "bg-slate-200"}`} /><span className={i <= at ? "text-slate-800" : "text-slate-400"}>{i <= at ? "✓ " : ""}{step.label}</span></li>
      ))}
    </ol>
  );
}

/** Where a hire really is: an accepted offer moves on once the induction is done. */
export function liveStage(hire: Hire, inducted: boolean): Hire["stage"] {
  if (hire.stage === "accepted" && inducted) return "inducted";
  return hire.stage;
}

/** Full detail of a job post with the quick-hire flow: apply, accept the offer, induction, gate pass. */
export function JobDetail({ job, from, onClose }: { job: JobPost; from: { lat: number; lng: number; label?: string } | null; onClose?: () => void }) {
  const s = useDemo();
  const st = useJobsState();
  const rep = useReputation()(job.firmId);
  const hire = st.hires.find((h) => h.jobId === job.id && h.stage !== "withdrawn");
  const p = s.profile;
  const key = siteKey(job);
  const inducted = !!s.inductions[key];
  const lacking = missingTickets(job.tickets, heldTickets(s));
  const [tried, setTried] = useState<string[] | null>(null);
  const urgent = isUrgent(job);
  const me = p && from ? { ...from, available: p.workStatus.state === "available-now" || !!p.availableFrom } : null;
  const access = job.shortNotice ? shortNoticeAccess(job, me) : null;
  const stage = hire ? liveStage(hire, inducted) : null;
  const blockers = p ? gatePassBlockers({ cscsNumber: p.cscs?.number ?? "", cscsExpiry: p.cscs?.expiry ?? "", rightToWork: p.rightToWork.status, inducted, missingTickets: lacking }, job.startDate) : [];

  function apply() {
    const missing = p ? blockersFor(p) : ["Profile"];
    setTried(missing);
    if (!missing.length) {
      applyToJob(job);
      // Short-notice firms reply within minutes; the demo plays the firm.
      if (job.shortNotice) setTimeout(() => setHire(job.id, { stage: "offered", offeredAt: new Date().toISOString() }), 1500);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {urgent && <UrgentTag />}
            <span className="rounded-full bg-green-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Job post</span>
          </div>
          <h2 className="mt-1 text-lg font-bold leading-snug">{job.title}</h2>
          <p className="text-sm text-slate-600">{job.firm} · {job.postcode}</p>
        </div>
        {onClose && <button onClick={onClose} className="rounded-md px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" aria-label="Close">×</button>}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <section className="grid grid-cols-3 gap-2 rounded-xl bg-slate-900 p-4 text-white">
          <div><div className="text-2xl font-bold text-amber-400">£{job.dayRate}</div><div className="text-xs text-slate-400">a day</div></div>
          <div><div className="text-sm font-semibold">{startLabel(job)}</div><div className="text-xs text-slate-400">start</div></div>
          <div><div className="text-sm font-semibold">{job.weeks} week{job.weeks === 1 ? "" : "s"}</div><div className="text-xs text-slate-400">{job.headcount - job.filled} of {job.headcount} places left</div></div>
        </section>

        {access?.firstDibs && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">⚡ <b>You’re seeing this first.</b> You’re available and within 10 miles, so it reached you before everyone else. It opens to all in {access.minutesToPublic} min.</p>
        )}

        <section>
          <h3 className="text-sm font-semibold text-slate-500">The job</h3>
          <p className="mt-1 text-[15px]"><b>{job.trade}</b> at {job.site}</p>
          {job.note && <p className="mt-1 text-sm text-slate-600">{job.note}</p>}
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-500">Tickets needed</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {job.tickets.map((t) => {
              const miss = lacking.includes(t);
              return <span key={t} className={`chip text-xs ${miss ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-800"}`}>{miss ? "✕" : "✓"} {t}</span>;
            })}
          </div>
          {lacking.length > 0 && <p className="mt-1 text-xs text-slate-500">You can still apply. Add the missing tickets to your profile before the gate pass can be issued.</p>}
        </section>

        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h3 className="font-semibold">Getting there</h3>
          <ul className="mt-1.5 space-y-1 text-slate-700">
            <li>🅿 <b>{PARKING_LABELS[job.parking]}</b>{job.parkingNote && <span className="text-slate-500">. {job.parkingNote}</span>}</li>
            <li>🚆 {job.station ? `${job.station.name}: ${job.station.walkMinutes} min walk` : "No station within walking distance"}</li>
            {from && <li>⏱ From {from.label || "you"}: <TravelLine from={from} job={job} /> <span className="text-xs text-slate-400">(estimate)</span></li>}
          </ul>
          <a className="mt-2 inline-block text-xs font-semibold underline" href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`} target="_blank" rel="noreferrer">Exact route in Google Maps</a>
        </section>

        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">How {job.firm.split(" ").slice(0, 3).join(" ")} pays</h3>
            <PayBadge rep={rep} compact />
          </div>
          {rep.count ? (
            <p className="mt-1 text-slate-600">{rep.onTimePercent}% paid on time · {rep.againPercent}% would work for them again{rep.notPaid ? ` · ${rep.notPaid} still unpaid` : ""}. From {rep.count} operatives with timesheets on their sites.</p>
          ) : <p className="mt-1 text-slate-600">No one has rated them yet.</p>}
          <Link href={`/jobs/pay?firm=${job.firmId}`} className="mt-1 inline-block text-xs font-semibold underline">All pay ratings</Link>
        </section>
        {job.siteId && <Link href={`/map?site=${job.siteId}`} className="block text-xs text-slate-500 underline">See the site on the map</Link>}
      </div>

      {hire && stage && (
        <div className="space-y-2 border-t border-green-200 bg-green-50 p-3 text-sm">
          <HireSteps stage={stage} />
          {stage === "applied" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-green-900">Sent to {job.firm}. {job.shortNotice ? "Short-notice firms usually reply within the hour." : "You’ll get a message when they reply."}</span>
              <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setHire(job.id, { stage: "offered", offeredAt: new Date().toISOString() })}>Demo: firm makes an offer</button>
              <button className="text-xs text-green-800 underline" onClick={() => setHire(job.id, { stage: "withdrawn" })}>Withdraw</button>
            </div>
          )}
          {stage === "offered" && (
            <div className="rounded-lg bg-white p-3">
              <p className="font-semibold text-slate-900">🎉 {job.firm} offers you the job</p>
              <p className="text-slate-600">£{job.dayRate} a day, starting {startLabel(job)}, for {job.weeks} week{job.weeks === 1 ? "" : "s"}.</p>
              <div className="mt-2 flex gap-2">
                <button className="btn-brand flex-1 text-sm" onClick={() => acceptOffer(hire, p?.mainTrade ?? "")}>Accept and start</button>
                <button className="btn-ghost text-sm" onClick={() => setHire(job.id, { stage: "declined" })}>Decline</button>
              </div>
            </div>
          )}
          {stage === "accepted" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-green-900"><b>Next: the site induction.</b> About 5 minutes, then your gate pass is ready.</span>
              <Link href={`/work/induction/${key}?job=${job.id}`} className="btn-brand px-3 py-1.5 text-sm">Do induction</Link>
            </div>
          )}
          {(stage === "inducted" || stage === "pass") && (
            blockers.length ? (
              <div className="text-amber-900"><b>Before your gate pass:</b> {blockers.join(", ")}. <Link href="/profile/setup" className="font-semibold underline">Update profile</Link></div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-auto text-green-900">{stage === "pass" ? <>✓ <b>Gate pass ready.</b> Show it at the gate {startLabel(job).toLowerCase()}.</> : <><b>All checks passed.</b> Your gate pass is ready to issue.</>}</span>
                <Link href={`/jobs/${job.id}/pass`} onClick={() => stage !== "pass" && setHire(job.id, { stage: "pass", passIssuedAt: new Date().toISOString() })} className="btn-primary px-3 py-1.5 text-sm">🎫 {stage === "pass" ? "Open gate pass" : "Get gate pass"}</Link>
              </div>
            )
          )}
          {hire.stage === "declined" && <p className="text-slate-600">You declined this offer.</p>}
        </div>
      )}
      {!hire && tried && tried.length > 0 && (
        <div className="border-t border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <b>Add {tried.join(", ")}</b> to your profile first. <Link href="/profile/setup" className="font-semibold underline">Finish my profile</Link>
        </div>
      )}
      {!hire && (
        <div className="grid grid-cols-[1fr_1.6fr] gap-2 border-t border-slate-200 p-3">
          <Link href={`/jobs/${job.id}`} className="btn-ghost px-2 text-sm">Full details</Link>
          {access && !access.canSee ? (
            <button className="btn-ghost px-2 text-sm" disabled>Opens to all in {access.minutesToPublic} min</button>
          ) : (
            <button className="btn-brand px-2 text-sm" onClick={apply}>⚡ {job.shortNotice ? "I can start" : "Apply in one tap"}</button>
          )}
        </div>
      )}
      {hire?.stage === "declined" && <p className="px-4 pb-3 text-xs text-slate-500">Offer declined {formatDate(hire.offeredAt?.slice(0, 10) ?? "")}.</p>}
    </div>
  );
}
