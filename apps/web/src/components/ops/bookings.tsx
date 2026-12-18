"use client";
// Gate, crane and hoist bookings: subcontractors request slots, logistics approves them, and clashes and wind are flagged.
import { useState } from "react";
import { addDays, bookingClashes, bookingTags, clashesFor, freeSlots, fromMin, slotsBetween, toMin, workAtRisk, type Booking, type BookingKind } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel, today as todayIso } from "@/components/hub/common";
import { newId } from "@/lib/firm";
import { updateOps, useOps, SITE_COMPANIES } from "@/lib/siteops";
import type { OpsViewer } from "@/lib/opsViewer";
import { RiskPill, Section, hourOf, useSiteWeather } from "./common";

const KIND_ICON: Record<BookingKind, string> = { delivery: "🚚", crane: "🏗️", hoist: "⬆️" };
const STATUS_TONE: Record<Booking["status"], string> = { requested: "warn", approved: "info", arrived: "good", declined: "muted", "turned-away": "bad" };
const STATUS_LABEL: Record<Booking["status"], string> = { requested: "Waiting for approval", approved: "Approved", arrived: "Arrived", declined: "Declined", "turned-away": "Turned away" };

function workDays(n: number) {
  const out: string[] = [];
  for (let d = todayIso(); out.length < n; d = addDays(d, 1)) if (![0, 6].includes(new Date(d + "T12:00:00").getDay())) out.push(d);
  return out;
}

export function BookingsTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const o = useOps();
  const w = useSiteWeather(siteId);
  const days = workDays(5);
  const [day, setDay] = useState(days[0]);
  const [booking, setBooking] = useState(v.lens === "subcontractor");
  const [onlyMine, setOnlyMine] = useState(false);
  const approver = v.lens === "logistics" || v.lens === "manager";
  const resources = o.resources.filter((r) => r.siteId === siteId);
  const all = o.bookings.filter((b) => b.siteId === siteId && b.day === day);
  const clashes = bookingClashes(all);
  const clashIds = new Set(clashes.flatMap(([a, b]) => [a.id, b.id]));
  const risky = workAtRisk(all.filter((b) => b.status !== "declined").map((b) => ({ ...b, tags: bookingTags(b) })), w.risks);
  const riskOf = (id: string) => risky.find((r) => r.item.id === id)?.risk;
  const list = all.filter((b) => !onlyMine || b.company === v.company).sort((a, b) => a.start.localeCompare(b.start));
  const set = (id: string, status: Booking["status"]) => updateOps((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 text-sm">{days.map((d) => <button key={d} onClick={() => setDay(d)} className={`rounded-lg px-3 py-1 ${day === d ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{d === todayIso() ? "Today" : dayLabel(d)} ({o.bookings.filter((b) => b.siteId === siteId && b.day === d && b.status !== "declined").length})</button>)}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Booked" value={all.filter((b) => b.status !== "declined").length} />
        <Stat label="Waiting for approval" value={all.filter((b) => b.status === "requested").length} tone={all.some((b) => b.status === "requested") ? "warn" : "good"} />
        <Stat label="Clashes" value={clashes.length} tone={clashes.length ? "bad" : "good"} />
        <Stat label="Lifts at wind risk" value={risky.length} tone={risky.some((r) => r.risk.level === "stop") ? "bad" : risky.length ? "warn" : "good"} />
      </div>
      <div className="flex flex-wrap gap-2"><button className="btn-brand" onClick={() => setBooking(!booking)}>{booking ? "Close" : "+ Book a delivery, lift or hoist"}</button>{v.lens === "subcontractor" && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />Only my bookings</label>}</div>
      {booking && <BookForm v={v} siteId={siteId} day={day} onDone={() => setBooking(false)} />}
      {clashes.length > 0 && approver && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"><b>Clashes to sort out</b>
          <ul className="mt-1 list-disc pl-5">{clashes.map(([a, b], i) => <li key={i}>{a.start}–{a.end} <b>{a.what}</b> ({a.company.replace(" (demo)", "")}) and {b.start}–{b.end} <b>{b.what}</b> ({b.company.replace(" (demo)", "")}) both need {resources.find((r) => r.id === a.resource || r.id === a.alsoGate)?.name}.</li>)}</ul>
        </div>
      )}
      <Section title={`Timeline, ${dayLabel(day)}`}><Timeline resources={resources} bookings={all} clashIds={clashIds} riskIds={new Set(risky.map((r) => r.item.id))} windows={w.risks.filter((r) => r.from.slice(0, 10) === day && r.rule.id === "crane")} /></Section>
      <Section title="Bookings">
        <ul className="space-y-2">{list.map((b) => {
          const r = riskOf(b.id);
          const mine = b.company === v.company;
          return (
            <li key={b.id} className={`rounded-xl border p-3 text-sm ${clashIds.has(b.id) ? "border-red-300 bg-red-50/50" : "border-slate-200"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums font-semibold">{b.start}–{b.end}</span>
                <span>{KIND_ICON[b.kind]} <b>{b.what}</b></span>
                <Pill tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Pill>
                {clashIds.has(b.id) && <Pill tone="bad">Clash</Pill>}
                {r && <RiskPill level={r.level} />}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{o.resources.find((x) => x.id === b.resource)?.name}{b.alsoGate ? ` + ${o.resources.find((x) => x.id === b.alsoGate)?.name}` : ""} · {b.company.replace(" (demo)", "")}{b.vehicle ? ` · ${b.vehicle}` : ""} · booked by {b.bookedBy}</p>
              {r && <p className="mt-1 text-xs text-red-700">Gusts up to {r.peak} mph forecast {hourOf(r.from)}–{hourOf(r.to).replace(/:00$/, ":59")}. {r.rule.advice}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {approver && b.status === "requested" && <><button className="btn-brand py-1" onClick={() => set(b.id, "approved")}>Approve</button><button className="btn-ghost py-1" onClick={() => set(b.id, "declined")}>Decline</button></>}
                {approver && b.status === "approved" && b.kind === "delivery" && day === todayIso() && <><button className="btn-ghost py-1" onClick={() => set(b.id, "arrived")}>✓ Arrived</button><button className="btn-ghost py-1" onClick={() => set(b.id, "turned-away")}>Turned away</button></>}
                {!approver && mine && (b.status === "requested" || b.status === "approved") && <button className="btn-ghost py-1" onClick={() => updateOps((s) => ({ ...s, bookings: s.bookings.filter((x) => x.id !== b.id) }))}>Cancel booking</button>}
              </div>
            </li>
          );
        })}{!list.length && <Empty>Nothing booked.</Empty>}</ul>
      </Section>
    </div>
  );
}

function Timeline({ resources, bookings, clashIds, riskIds, windows }: { resources: ReturnType<typeof useOps>["resources"]; bookings: Booking[]; clashIds: Set<string>; riskIds: Set<string>; windows: ReturnType<typeof useSiteWeather>["risks"] }) {
  const open = "07:00", close = "17:30";
  const span = toMin(close) - toMin(open);
  const pct = (t: string) => ((toMin(t) - toMin(open)) / span) * 100;
  const hours = slotsBetween(open, close, 60).slice(1);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="relative ml-36 h-5 text-[11px] text-slate-500">{hours.map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: `${pct(h)}%` }}>{h}</span>)}</div>
        {resources.map((r) => {
          const mine = bookings.filter((b) => b.status !== "declined" && b.status !== "turned-away" && (b.resource === r.id || b.alsoGate === r.id));
          return (
            <div key={r.id} className="flex items-center border-t border-slate-100 py-1.5">
              <div className="w-36 shrink-0 pr-2 text-xs font-semibold">{KIND_ICON[r.kind === "gate" ? "delivery" : r.kind]} {r.name}</div>
              <div className="relative h-9 flex-1 rounded bg-slate-50">
                {hours.map((h) => <span key={h} className="absolute top-0 h-full border-l border-slate-200" style={{ left: `${pct(h)}%` }} />)}
                {r.kind === "crane" && windows.map((w, i) => { const s = fromMin(new Date(w.from).getHours() * 60), e = fromMin(new Date(w.to).getHours() * 60 + 60); return <span key={i} title={`${w.rule.label}: ${w.level}, gusts to ${w.peak} mph`} className={`absolute top-0 h-full ${w.level === "stop" ? "bg-red-200/70" : "bg-amber-100/80"}`} style={{ left: `${pct(s)}%`, width: `${pct(e) - pct(s)}%`, backgroundImage: "repeating-linear-gradient(45deg,transparent 0 6px,rgba(255,255,255,.6) 6px 12px)" }} />; })}
                {mine.map((b) => (
                  <span key={b.id} title={`${b.start}–${b.end} ${b.what} (${b.company})`} className={`absolute top-1 bottom-1 truncate rounded px-1.5 text-[11px] leading-7 ${clashIds.has(b.id) ? "bg-red-500 text-white ring-2 ring-red-700" : b.status === "requested" ? "border border-dashed border-amber-500 bg-amber-100 text-amber-900" : riskIds.has(b.id) && r.kind === "crane" ? "bg-orange-500 text-white" : "bg-slate-800 text-white"}`} style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }}>{b.company.replace(" (demo)", "").split(" ")[0]}</span>
                ))}
              </div>
            </div>
          );
        })}
        <p className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-slate-800" />Approved</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-amber-500 bg-amber-100" />Requested</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-red-500" />Clash</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-red-200" />Crane stopped by wind</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-100" />Wind caution</span></p>
      </div>
    </div>
  );
}

function BookForm({ v, siteId, day, onDone }: { v: OpsViewer; siteId: string; day: string; onDone: () => void }) {
  const o = useOps();
  const w = useSiteWeather(siteId);
  const resources = o.resources.filter((r) => r.siteId === siteId);
  const companies = (SITE_COMPANIES[siteId] ?? []).map((c) => c.company);
  const [f, setF] = useState({ kind: "delivery" as BookingKind, resource: resources.find((r) => r.kind === "gate")?.id ?? "", alsoGate: "", day, start: "09:00", length: 30, what: "", vehicle: "", company: v.lens === "subcontractor" ? v.company : companies[0] ?? "" });
  const res = resources.filter((r) => (f.kind === "delivery" ? r.kind === "gate" : r.kind === f.kind));
  const end = fromMin(toMin(f.start) + f.length);
  const req = { siteId, day: f.day, start: f.start, end, kind: f.kind, resource: f.resource, alsoGate: f.alsoGate || undefined, company: f.company, bookedBy: v.name, what: f.what, vehicle: f.vehicle };
  const clash = f.resource ? clashesFor(req, o.bookings) : [];
  const windRisk = workAtRisk([{ ...req, id: "new", tags: bookingTags(req) }], w.risks);
  const resource = resources.find((r) => r.id === f.resource);
  const free = resource ? freeSlots(o.bookings, siteId, f.day, f.resource, resource.open, resource.close, f.length).slice(0, 8) : [];
  const approver = v.lens === "logistics" || v.lens === "manager";
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-4" onSubmit={(e) => {
      e.preventDefault();
      updateOps((s) => ({ ...s, bookings: [...s.bookings, { ...req, id: newId(), what: f.what.trim(), status: approver ? "approved" : "requested" }] }));
      onDone();
    }}>
      <div className="flex gap-1 sm:col-span-4">{(["delivery", "crane", "hoist"] as const).map((k) => <button type="button" key={k} onClick={() => setF({ ...f, kind: k, resource: resources.find((r) => (k === "delivery" ? r.kind === "gate" : r.kind === k))?.id ?? "", length: k === "crane" ? 60 : 30 })} className={`rounded-lg px-3 py-1.5 text-sm ${f.kind === k ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{KIND_ICON[k]} {k === "delivery" ? "Gate slot" : k === "crane" ? "Crane lift" : "Hoist"}</button>)}</div>
      <input className="input sm:col-span-2" required placeholder={f.kind === "crane" ? "What's being lifted, and the weight" : "What's coming"} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} />
      <select className="input" value={f.resource} onChange={(e) => setF({ ...f, resource: e.target.value })} aria-label="Gate, crane or hoist">{res.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}{!res.length && <option value="">None on this site</option>}</select>
      {f.kind === "delivery" ? <input className="input" placeholder="Vehicle, e.g. 18t rigid with HIAB" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} /> : f.kind === "crane" ? <select className="input" value={f.alsoGate} onChange={(e) => setF({ ...f, alsoGate: e.target.value })} aria-label="Also needs a gate"><option value="">Lifting from stock on site</option>{resources.filter((r) => r.kind === "gate").map((r) => <option key={r.id} value={r.id}>Lifting off a lorry at {r.name}</option>)}</select> : <span />}
      <label className="text-xs text-slate-600">Day<input className="input" type="date" value={f.day} min={todayIso()} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Start<input className="input" type="time" step={1800} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
      <label className="text-xs text-slate-600">How long<select className="input" value={f.length} onChange={(e) => setF({ ...f, length: Number(e.target.value) })}>{[30, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}</select></label>
      {v.lens === "subcontractor" ? <label className="text-xs text-slate-600">Company<input className="input" disabled value={f.company} /></label> : <label className="text-xs text-slate-600">For<select className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}>{companies.map((c) => <option key={c}>{c}</option>)}</select></label>}
      {clash.length > 0 && <div className="rounded-lg bg-red-100 p-2 text-sm text-red-900 sm:col-span-4"><b>Clashes with</b> {clash.map((c) => `${c.start}–${c.end} ${c.what} (${c.company.replace(" (demo)", "")})`).join("; ")}.{free.length > 0 && <> Free: {free.map((s) => <button type="button" key={s} className="ml-1 rounded bg-white px-1.5 py-0.5 font-semibold ring-1 ring-red-200" onClick={() => setF({ ...f, start: s })}>{s}</button>)}</>}</div>}
      {windRisk.length > 0 && <div className="rounded-lg bg-amber-100 p-2 text-sm text-amber-900 sm:col-span-4">🌬️ Gusts up to <b>{windRisk[0].risk.peak} mph</b> forecast then ({windRisk[0].risk.level === "stop" ? "over" : "near"} the crane limit). Book earlier, or expect logistics to move it.</div>}
      <div className="flex gap-2 sm:col-span-4"><button className="btn-brand" disabled={!f.resource}>{approver ? "Book it" : "Send request to logistics"}</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
