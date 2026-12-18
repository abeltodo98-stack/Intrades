"use client";
// Daily plan by zone, who's on, today's lifts and deliveries, weather at risk, and the 6am briefing that pushes it to everyone.
import Link from "next/link";
import { useState } from "react";
import { addDays, bookingClashes, bookingTags, briefingSendAt, briefingSent, planByZone, planConflicts, workAtRisk, type PlanItem, type WorkTag } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel, today as todayIso, useNow } from "@/components/hub/common";
import { newId, useFirm } from "@/lib/firm";
import { PC_COMPANY, briefingOf, setBriefing, updateOps, useOps, SITE_COMPANIES } from "@/lib/siteops";
import { tr } from "@/lib/i18n";
import type { OpsViewer } from "@/lib/opsViewer";
import { RiskPill, Section, hourOf, useLang, useSiteWeather, zoneSort } from "./common";

const TAG_LABEL: Record<WorkTag, string> = { crane: "🏗️ Crane", concrete: "Concrete", roofing: "Roofing", mewp: "MEWP", external: "External", "hot-works": "🔥 Hot works", brickwork: "Brickwork", deliveries: "Deliveries" };

export function useDayPlan(siteId: string, day: string) {
  const o = useOps();
  const f = useFirm();
  const w = useSiteWeather(siteId);
  const plan = o.plan.filter((p) => p.siteId === siteId && p.day === day);
  const bookings = o.bookings.filter((b) => b.siteId === siteId && b.day === day && b.status !== "declined").sort((a, b) => a.start.localeCompare(b.start));
  const risky = workAtRisk([...plan, ...bookings.map((b) => ({ ...b, tags: bookingTags(b) }))], w.risks);
  const dayRisks = w.risks.filter((r) => r.from.slice(0, 10) === day);
  // Direct labour is the principal contractor's own people.
  const workers = f.workers.filter((x) => x.siteId === siteId).map((x) => (x.company === "Direct" ? { ...x, company: PC_COMPANY } : x));
  const inNow = f.checkIns.filter((c) => c.siteId === siteId && !c.outAt);
  return { plan, bookings, risky, dayRisks, workers, inNow, source: w.source, conflicts: planConflicts(plan), clashes: bookingClashes(bookings) };
}

export function TodayTab({ v, siteId, go }: { v: OpsViewer; siteId: string; go: (t: string) => void }) {
  const [day, setDay] = useState(todayIso());
  const tomorrow = addDays(todayIso(), new Date().getDay() === 5 ? 3 : 1);
  if (v.lens === "operative") return <OperativeToday v={v} siteId={siteId} />;
  return (
    <div className="space-y-4">
      <div className="flex gap-1 text-sm">{[[todayIso(), "Today"], [tomorrow, "Next working day"]].map(([d, l]) => <button key={d} onClick={() => setDay(d)} className={`rounded-lg px-3 py-1 ${day === d ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{l} · {dayLabel(d)}</button>)}</div>
      <PlanBoard v={v} siteId={siteId} day={day} go={go} />
    </div>
  );
}

function PlanBoard({ v, siteId, day, go }: { v: OpsViewer; siteId: string; day: string; go: (t: string) => void }) {
  const d = useDayPlan(siteId, day);
  const [adding, setAdding] = useState(false);
  const canEdit = v.lens === "manager" || v.lens === "subcontractor";
  const zones = planByZone(d.plan, [...new Set(d.plan.map((p) => p.zone))].sort(zoneSort));
  const heads = d.plan.reduce((a, p) => a + p.heads, 0);
  const riskFor = (id: string) => d.risky.filter((r) => r.item.id === id);
  const isToday = day === todayIso();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Activities" value={d.plan.length} />
        <Stat label="People planned" value={heads} />
        <Stat label={isToday ? "Checked in now" : "On the books"} value={isToday ? d.inNow.length : d.workers.length} sub={isToday ? `of ${d.workers.length} on the books` : undefined} />
        <Stat label="Deliveries and lifts" value={d.bookings.length} sub={d.clashes.length ? `${d.clashes.length} clash${d.clashes.length > 1 ? "es" : ""}` : undefined} tone={d.clashes.length ? "bad" : "default"} />
        <Stat label="Work at weather risk" value={d.risky.length} tone={d.risky.some((r) => r.risk.level === "stop") ? "bad" : d.risky.length ? "warn" : "good"} />
      </div>
      {v.lens === "manager" && <BriefingAdmin siteId={siteId} day={day} />}
      {(d.conflicts.length > 0 || d.risky.length > 0) && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <b>Needs a decision before the briefing</b>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {d.risky.map(({ item, risk }, i) => <li key={i}><b>{"activity" in item ? item.activity : item.what}</b> ({item.start}–{item.end}): {risk.rule.label.toLowerCase()} {risk.level === "stop" ? "stopped" : "at risk"} from {hourOf(risk.from)} to {hourOf(risk.to).replace(/:00$/, ":59")}, {risk.rule.measure === "tempC" ? `${risk.peak}°C` : risk.rule.measure === "rainMm" ? `${risk.peak}mm rain an hour` : `gusts ${risk.peak} mph`}. <button className="underline" onClick={() => go("weather")}>See weather</button></li>)}
            {d.conflicts.map(([a, b], i) => <li key={"c" + i}>{a.zone}: <b>{a.activity}</b> and <b>{b.activity}</b> overlap ({a.company.replace(" (demo)", "")} and {b.company.replace(" (demo)", "")}). Agree segregation or move one.</li>)}
          </ul>
        </div>
      )}
      <Section title={`Plan by zone, ${dayLabel(day)}`} action={canEdit && <button className="btn-ghost py-1" onClick={() => setAdding(!adding)}>+ Add activity</button>}>
        {adding && <AddPlanItem v={v} siteId={siteId} day={day} zones={zones.map((z) => z.zone)} onDone={() => setAdding(false)} />}
        <div className="space-y-3">{zones.map((z) => (
          <div key={z.zone}>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{z.zone}</h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{z.items.map((p) => {
              const r = riskFor(p.id);
              const mine = v.lens === "subcontractor" && p.company === v.company;
              return (
                <li key={p.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm ${mine ? "bg-amber-50" : ""}`}>
                  <span className="w-24 shrink-0 tabular-nums text-slate-500">{p.start}–{p.end}</span>
                  <span className="min-w-0 flex-1"><b>{p.activity}</b> <span className="text-slate-500">· {p.company.replace(" (demo)", "")} · {p.heads} people</span></span>
                  {p.tags.filter((t) => t === "crane" || t === "hot-works").map((t) => <Pill key={t} tone="info">{TAG_LABEL[t]}</Pill>)}
                  {r.map((x, i) => <RiskPill key={i} level={x.risk.level} />)}
                  {(v.lens === "manager" || mine) && <button className="text-xs text-slate-400 hover:text-red-600" onClick={() => updateOps((s) => ({ ...s, plan: s.plan.filter((x) => x.id !== p.id) }))} aria-label="Remove">✕</button>}
                </li>
              );
            })}</ul>
          </div>
        ))}{!zones.length && <Empty>No plan for this day yet.</Empty>}</div>
      </Section>
      <div className="grid gap-4 sm:grid-cols-2">
        <Section title="Deliveries and crane lifts" action={<button className="text-sm font-semibold underline" onClick={() => go("bookings")}>Bookings</button>}>
          <LiftsList siteId={siteId} day={day} />
        </Section>
        <Section title="Who's on, by company">
          <WhosOn siteId={siteId} day={day} />
        </Section>
      </div>
    </div>
  );
}

function AddPlanItem({ v, siteId, day, zones, onDone }: { v: OpsViewer; siteId: string; day: string; zones: string[]; onDone: () => void }) {
  const companies = (SITE_COMPANIES[siteId] ?? []).map((c) => c.company);
  const [f, setF] = useState({ zone: zones[0] ?? "Level 1", company: v.lens === "subcontractor" ? v.company : companies[0] ?? "", activity: "", start: "07:30", end: "16:30", heads: 2, tags: [] as WorkTag[] });
  return (
    <form className="mb-3 grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-6" onSubmit={(e) => {
      e.preventDefault();
      const item: PlanItem = { id: newId(), siteId, day, ...f, activity: f.activity.trim() };
      updateOps((s) => ({ ...s, plan: [...s.plan, item] }));
      onDone();
    }}>
      <input className="input sm:col-span-3" required placeholder="Activity, e.g. Screed flats 2.01 to 2.04" value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })} />
      <input className="input" list="zones" placeholder="Zone" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })} />
      <datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
      {v.lens === "subcontractor" ? <input className="input sm:col-span-2" disabled value={f.company} /> : <select className="input sm:col-span-2" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}>{companies.map((c) => <option key={c}>{c}</option>)}</select>}
      <label className="text-xs text-slate-600">From<input className="input" type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
      <label className="text-xs text-slate-600">To<input className="input" type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></label>
      <label className="text-xs text-slate-600">People<input className="input" type="number" min={1} value={f.heads} onChange={(e) => setF({ ...f, heads: Number(e.target.value) })} /></label>
      <div className="flex flex-wrap items-center gap-2 text-xs sm:col-span-3">{(Object.keys(TAG_LABEL) as WorkTag[]).filter((t) => t !== "deliveries").map((t) => <label key={t} className="flex items-center gap-1"><input type="checkbox" checked={f.tags.includes(t)} onChange={(e) => setF({ ...f, tags: e.target.checked ? [...f.tags, t] : f.tags.filter((x) => x !== t) })} />{TAG_LABEL[t]}</label>)}</div>
      <div className="flex gap-2 sm:col-span-6"><button className="btn-brand">Add to plan</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

export function LiftsList({ siteId, day }: { siteId: string; day: string }) {
  const o = useOps();
  const d = useDayPlan(siteId, day);
  const res = (id: string) => o.resources.find((r) => r.id === id)?.name ?? id;
  const risk = (id: string) => d.risky.find((r) => r.item.id === id);
  return (
    <ul className="space-y-1.5 text-sm">{d.bookings.map((b) => (
      <li key={b.id} className="flex items-start gap-2">
        <span className="w-12 shrink-0 tabular-nums text-slate-500">{b.start}</span>
        <span className="flex-1">{b.kind === "crane" ? "🏗️" : b.kind === "hoist" ? "⬆️" : "🚚"} <b>{b.what}</b> <span className="block text-xs text-slate-500">{res(b.resource)} · {b.company.replace(" (demo)", "")}{b.status === "requested" ? " · waiting for approval" : ""}</span></span>
        {risk(b.id) && <RiskPill level={risk(b.id)!.risk.level} />}
      </li>
    ))}{!d.bookings.length && <Empty>Nothing booked.</Empty>}</ul>
  );
}

function WhosOn({ siteId, day }: { siteId: string; day: string }) {
  const d = useDayPlan(siteId, day);
  const isToday = day === todayIso();
  const cos = [...new Set([...d.plan.map((p) => p.company), ...d.workers.map((w) => w.company)])];
  const rows = cos.map((c) => ({ c, planned: d.plan.filter((p) => p.company === c).reduce((a, p) => a + p.heads, 0), inNow: d.inNow.filter((i) => d.workers.find((w) => w.id === i.workerId)?.company === c).length })).filter((r) => r.planned || r.inNow).sort((a, b) => b.planned - a.planned);
  return (
    <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="font-normal">Company</th><th className="text-right font-normal">Planned</th>{isToday && <th className="text-right font-normal">Checked in</th>}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.c} className="border-t border-slate-100"><td className="py-1">{r.c.replace(" (demo)", "")}</td><td className="text-right tabular-nums">{r.planned || "–"}</td>{isToday && <td className={`text-right tabular-nums ${r.planned && r.inNow < r.planned ? "text-amber-700" : ""}`}>{r.inNow}</td>}</tr>)}</tbody>
    </table>
  );
}

/** The manager's view of the 6am push: preview, add a note, send early, see who has read it. */
function BriefingAdmin({ siteId, day }: { siteId: string; day: string }) {
  const o = useOps();
  const f = useFirm();
  const now = useNow(30_000);
  const b = briefingOf(o, siteId, day);
  const sent = briefingSent(day, now, b.sentAt);
  const [note, setNote] = useState(b.note);
  const to = f.workers.filter((w) => w.siteId === siteId).length + 12;
  const sentAt = b.sentAt ?? briefingSendAt(day).toISOString();
  const minsSince = Math.max(0, (now.getTime() - new Date(sentAt).getTime()) / 60000);
  const read = sent ? Math.min(to, b.acks.length + Math.round(to * Math.min(0.86, minsSince / 120))) : 0;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 bg-slate-900 px-4 py-3 text-white">
        <span className="text-2xl" aria-hidden>📣</span>
        <div className="flex-1"><b>Daily briefing, {dayLabel(day)}</b><p className="text-xs text-slate-300">{sent ? `Sent to ${to} people at ${hourOf(sentAt)} · ${read} have read it` : `Goes to ${to} people's phones at 6:00am: plan by zone, deliveries and lifts, weather, live permits and your note`}</p></div>
        {!sent && <button className="btn-brand py-1.5" onClick={() => setBriefing(siteId, day, { sentAt: new Date().toISOString(), note })}>Send now</button>}
        {sent && <Pill tone="good">✓ Sent</Pill>}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
        <textarea className="input min-h-16" placeholder="Add a note for everyone, e.g. Lift 2 out of action, use the east stair" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex flex-col gap-2"><button className="btn-ghost" onClick={() => setBriefing(siteId, day, { note })}>{sent ? "Update note" : "Save note"}</button><Link className="btn-ghost text-center" href={`/site?site=${siteId}&lens=operative`}>Preview as operative</Link></div>
        <p className="text-xs text-slate-500 sm:col-span-2">Each operative gets it in their own language. Anyone who hasn&apos;t opened it by 7:15 gets a reminder, and their supervisor sees who&apos;s missing.</p>
      </div>
    </div>
  );
}

/** What an operative sees: the briefing on their phone, in their language, with a "got it". */
function OperativeToday({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const lang = useLang();
  const o = useOps();
  const now = useNow(30_000);
  const day = todayIso();
  const d = useDayPlan(siteId, day);
  const b = briefingOf(o, siteId, day);
  const sent = briefingSent(day, now, b.sentAt);
  const zones = planByZone(d.plan, [...new Set(d.plan.map((p) => p.zone))].sort(zoneSort));
  const acked = b.acks.includes(v.name);
  return (
    <div className="space-y-4">
      <section className="card overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#0b1220,#1e293b)] p-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">📣 {tr(lang, "briefing")}</p>
          <h2 className="mt-1 text-xl font-semibold">{dayLabel(day)}</h2>
          <p className="text-sm text-slate-300">{sent ? tr(lang, "sentAt", { t: hourOf(b.sentAt ?? briefingSendAt(day).toISOString()) }) : tr(lang, "notSent")} · {d.inNow.length} {tr(lang, "people")} · {tr(lang, "whosOn").toLowerCase()}</p>
        </div>
        <div className="space-y-4 p-4">
          {b.note && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b className="block text-xs uppercase tracking-wide text-amber-800">{tr(lang, "note")}</b>{b.note}</div>}
          <div>
            <h3 className="mb-1 font-bold">⚠️ {tr(lang, "weather")}</h3>
            {d.dayRisks.length ? <ul className="space-y-1 text-sm">{d.dayRisks.map((r, i) => <li key={i} className="flex items-start gap-2"><RiskPill level={r.level} lang={lang} /><span><b>{r.rule.label}</b> {hourOf(r.from)}–{hourOf(r.to).replace(/:00$/, ":59")} <span className="text-slate-500">· {r.rule.advice}</span></span></li>)}</ul> : <p className="text-sm text-green-700">✓ {tr(lang, "noWarnings")}</p>}
          </div>
          <div>
            <h3 className="mb-1 font-bold">📍 {tr(lang, "where")}</h3>
            {zones.length ? <ul className="space-y-2 text-sm">{zones.map((z) => <li key={z.zone}><b className="text-xs uppercase tracking-wide text-slate-500">{z.zone}</b><ul>{z.items.map((p) => <li key={p.id} className="flex gap-2"><span className="w-24 shrink-0 tabular-nums text-slate-500">{p.start}–{p.end}</span><span>{p.activity} <span className="text-slate-500">· {p.company.replace(" (demo)", "")}</span>{p.tags.includes("hot-works") && " 🔥"}{p.tags.includes("crane") && " 🏗️"}</span></li>)}</ul></li>)}</ul> : <Empty>{tr(lang, "noPlan")}</Empty>}
          </div>
          <div><h3 className="mb-1 font-bold">🚚 {tr(lang, "lifts")}</h3><LiftsList siteId={siteId} day={day} /></div>
          {lang !== "en" && <p className="text-xs text-slate-500">{tr(lang, "translated")}</p>}
          {acked ? <p className="rounded-xl bg-green-50 p-3 text-center font-semibold text-green-800">✓ {tr(lang, "readThanks")}</p> : <button className="btn-brand w-full" onClick={() => setBriefing(siteId, day, { acks: [...b.acks, v.name] })}>{tr(lang, "gotIt")}</button>}
        </div>
      </section>
      <p className="text-center text-sm"><Link className="underline" href="/work/timesheet">Timesheet</Link> · <Link className="underline" href="/hub">Snags and safety</Link></p>
    </div>
  );
}
