"use client";
// Daywork sheets signed on site with photos, and variations.
import { useState } from "react";
import {
  canSignDaywork, dayworkTotals, variationValue,
  type DayworkLabour, type DayworkSheet, type Variation, type VariationStatus,
} from "@intrades/shared";
import { PhotoInput } from "@/components/PhotoInput";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel, today as todayIso } from "@/components/hub/common";
import { newId } from "@/lib/firm";
import { updateOps, useOps, SITE_COMPANIES } from "@/lib/siteops";
import { useTeam } from "@/lib/team";
import type { OpsViewer } from "@/lib/opsViewer";
import { Section, gbp } from "./common";

const DW_TONE: Record<DayworkSheet["status"], string> = { draft: "muted", submitted: "warn", signed: "good", rejected: "bad", valued: "info" };
const DW_LABEL: Record<DayworkSheet["status"], string> = { draft: "Draft", submitted: "Waiting for signature", signed: "Signed on site", rejected: "Rejected", valued: "Valued" };
const VO_TONE: Record<VariationStatus, string> = { instructed: "warn", quoted: "info", agreed: "good", rejected: "bad" };

// ---------- Daywork and variations ----------

export function DayworkTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const o = useOps();
  const [adding, setAdding] = useState(false);
  const [instructing, setInstructing] = useState(false);
  const [filter, setFilter] = useState<DayworkSheet["status"] | "all">("all");
  const sub = v.lens === "subcontractor";
  const sheets = o.dayworks.filter((d) => d.siteId === siteId && (!sub || d.company === v.company));
  const vos = o.variations.filter((x) => x.siteId === siteId && (!sub || x.company === v.company));
  const shown = sheets.filter((d) => filter === "all" || d.status === filter).sort((a, b) => b.day.localeCompare(a.day));
  const toSign = sheets.filter((d) => d.status === "submitted");
  const signedValue = sheets.filter((d) => d.status === "signed" || d.status === "valued").reduce((a, d) => a + dayworkTotals(d).total, 0);
  const voValue = vos.filter((x) => x.status !== "rejected").reduce((a, x) => a + variationValue(x, sheets).value, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={sub ? "Waiting for signature" : "To sign"} value={toSign.length} tone={toSign.length ? "warn" : "good"} />
        <Stat label="Signed daywork" value={gbp(signedValue)} />
        <Stat label="Variations" value={vos.length} sub={`${vos.filter((x) => x.status === "instructed" || x.status === "quoted").length} not agreed`} />
        <Stat label="Variations value" value={gbp(voValue)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {(sub || v.lens === "manager") && <button className="btn-brand" onClick={() => setAdding(!adding)}>{adding ? "Close" : "+ New daywork sheet"}</button>}
        {v.lens === "manager" && <button className="btn-ghost" onClick={() => setInstructing(!instructing)}>+ Instruct a variation</button>}
      </div>
      {adding && <DayworkForm v={v} siteId={siteId} onDone={() => setAdding(false)} />}
      {instructing && <InstructForm v={v} siteId={siteId} onDone={() => setInstructing(false)} />}
      <Section title="Daywork sheets" action={<div className="flex flex-wrap gap-1 text-xs">{(["all", "submitted", "signed", "valued", "rejected"] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-2 py-1 ${filter === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "all" ? "All" : DW_LABEL[k]}</button>)}</div>}>
        <ul className="space-y-2">{shown.map((d) => <DayworkCard key={d.id} d={d} v={v} vo={o.variations.find((x) => x.id === d.variationId)} />)}{!shown.length && <Empty>No sheets.</Empty>}</ul>
      </Section>
      <Section title="Variations">
        <ul className="space-y-2">{vos.map((x) => <VariationCard key={x.id} x={x} v={v} sheets={sheets} />)}{!vos.length && <Empty>No variations.</Empty>}</ul>
      </Section>
    </div>
  );
}

function DayworkCard({ d, v, vo }: { d: DayworkSheet; v: OpsViewer; vo?: Variation }) {
  const [open, setOpen] = useState(d.status === "submitted" && v.lens === "manager");
  const [reason, setReason] = useState("");
  const t = dayworkTotals(d);
  const can = canSignDaywork(d, todayIso());
  const set = (patch: Partial<DayworkSheet>) => updateOps((s) => ({ ...s, dayworks: s.dayworks.map((x) => (x.id === d.id ? { ...x, ...patch } : x)) }));
  return (
    <li className="rounded-xl border border-slate-200 p-3 text-sm">
      <button className="flex w-full flex-wrap items-center gap-2 text-left" onClick={() => setOpen(!open)}>
        <b>{d.ref}</b><span className="text-slate-500">{dayLabel(d.day)} · {d.company.replace(" (demo)", "")} · {d.zone}</span>
        <Pill tone={DW_TONE[d.status]}>{DW_LABEL[d.status]}</Pill>
        {vo && <Pill tone="info">{vo.ref}</Pill>}
        <span className="ml-auto font-semibold tabular-nums">{gbp(t.total, true)}</span>
      </button>
      <p className="mt-1">{d.description}</p>
      {open && (
        <div className="mt-2 space-y-2">
          <table className="w-full text-xs"><tbody>
            {d.labour.map((l, i) => <tr key={i} className="border-t border-slate-100"><td className="py-1">{l.name}, {l.trade}</td><td className="text-right">{l.hours} h × {gbp(l.rate, true)}</td><td className="w-20 text-right">{gbp(l.hours * l.rate, true)}</td></tr>)}
            {d.materials.map((m, i) => <tr key={"m" + i} className="border-t border-slate-100"><td className="py-1">{m.text}</td><td className="text-right text-slate-500">materials +15%</td><td className="text-right">{gbp(m.cost * 1.15, true)}</td></tr>)}
            {d.plant.map((m, i) => <tr key={"p" + i} className="border-t border-slate-100"><td className="py-1">{m.text}</td><td className="text-right text-slate-500">plant +10%</td><td className="text-right">{gbp(m.cost * 1.1, true)}</td></tr>)}
            <tr className="border-t-2 border-slate-300 font-semibold"><td className="py-1">{t.hours} hours</td><td /><td className="text-right">{gbp(t.total, true)}</td></tr>
          </tbody></table>
          <div className="flex flex-wrap gap-2">{d.photos.map((p, i) => p === "demo" ? <span key={i} className="flex h-16 w-20 items-center justify-center rounded-lg bg-slate-200 text-[10px] text-slate-500">📷 photo</span> : <img key={i} src={p} alt="Work done" className="h-16 w-20 rounded-lg object-cover" />)}{!d.photos.length && <span className="text-xs text-red-700">No photos</span>}</div>
          <p className="text-xs text-slate-500">Instructed by {d.instructedBy}{d.signedBy ? ` · signed by ${d.signedBy} on ${dayLabel(d.signedAt!)}` : ""}</p>
          {d.status === "rejected" && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-800">Rejected: {d.rejectReason}</p>}
          {v.lens === "manager" && d.status === "submitted" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
              <button className="btn-brand py-1" disabled={!can.ok} onClick={() => set({ status: "signed", signedBy: v.name, signedAt: new Date().toISOString() })}>✍️ Sign as {v.name}</button>
              {!can.ok && <span className="text-xs text-red-700">{can.why}</span>}
              <input className="input w-auto flex-1 py-1" placeholder="Reason, if rejecting" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button className="btn-ghost py-1" disabled={!reason.trim()} onClick={() => set({ status: "rejected", rejectReason: reason.trim() })}>Reject</button>
            </div>
          )}
          {v.lens === "commercial" && d.status === "signed" && <button className="btn-ghost py-1" onClick={() => set({ status: "valued" })}>Mark as valued</button>}
        </div>
      )}
    </li>
  );
}

function DayworkForm({ v, siteId, onDone }: { v: OpsViewer; siteId: string; onDone: () => void }) {
  const o = useOps();
  const t = useTeam();
  const companies = (SITE_COMPANIES[siteId] ?? []).map((c) => c.company);
  const staff = t.seats.filter((x) => x.siteIds.includes(siteId) && x.status === "active").map((x) => x.name);
  const [f, setF] = useState({ day: todayIso(), company: v.lens === "subcontractor" ? v.company : companies[0] ?? "", zone: "", description: "", instructedBy: staff[0] ?? "", variationId: "" });
  const [labour, setLabour] = useState<DayworkLabour[]>([{ name: v.lens === "subcontractor" ? "" : "", trade: "", hours: 8, rate: 28 }]);
  const [mat, setMat] = useState({ text: "", cost: 0 });
  const [photo, setPhoto] = useState<string | null>(null);
  const draft = { labour: labour.filter((l) => l.name.trim()), materials: mat.text ? [mat] : [], plant: [] };
  const totals = dayworkTotals(draft);
  const vos = o.variations.filter((x) => x.siteId === siteId && x.company === f.company && x.status !== "rejected");
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-4" onSubmit={(e) => {
      e.preventDefault();
      const n = o.dayworks.length + 30;
      const sheet: DayworkSheet = { id: newId(), siteId, ref: `DW-0${n}`, ...f, variationId: f.variationId || undefined, description: f.description.trim(), labour: draft.labour, materials: draft.materials, plant: [], photos: photo ? [photo] : [], status: "submitted" };
      updateOps((s) => ({ ...s, dayworks: [sheet, ...s.dayworks] }));
      onDone();
    }}>
      <textarea className="input sm:col-span-4" required placeholder="What extra work was done, and why" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <label className="text-xs text-slate-600">Day<input className="input" type="date" max={todayIso()} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Where<input className="input" required placeholder="e.g. Level 2, flat 2.03" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Instructed by<select className="input" value={f.instructedBy} onChange={(e) => setF({ ...f, instructedBy: e.target.value })}>{staff.map((s) => <option key={s}>{s}</option>)}</select></label>
      {v.lens === "subcontractor" ? <label className="text-xs text-slate-600">Company<input className="input" disabled value={f.company} /></label> : <label className="text-xs text-slate-600">Company<select className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}>{companies.map((c) => <option key={c}>{c}</option>)}</select></label>}
      <div className="space-y-1 sm:col-span-4">
        <b className="text-xs">Labour</b>
        {labour.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_70px_80px] gap-1">
            <input className="input py-1" placeholder="Name" value={l.name} onChange={(e) => setLabour(labour.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input className="input py-1" placeholder="Trade" value={l.trade} onChange={(e) => setLabour(labour.map((x, j) => (j === i ? { ...x, trade: e.target.value } : x)))} />
            <input className="input py-1" type="number" step={0.5} min={0} aria-label="Hours" value={l.hours} onChange={(e) => setLabour(labour.map((x, j) => (j === i ? { ...x, hours: Number(e.target.value) } : x)))} />
            <input className="input py-1" type="number" step={0.5} min={0} aria-label="Rate per hour" value={l.rate} onChange={(e) => setLabour(labour.map((x, j) => (j === i ? { ...x, rate: Number(e.target.value) } : x)))} />
          </div>
        ))}
        <button type="button" className="text-xs underline" onClick={() => setLabour([...labour, { name: "", trade: "", hours: 8, rate: 28 }])}>+ Add a person</button>
        <p className="text-[11px] text-slate-500">Hours and £ per hour at the agreed daywork rates.</p>
      </div>
      <input className="input sm:col-span-3" placeholder="Materials used (optional)" value={mat.text} onChange={(e) => setMat({ ...mat, text: e.target.value })} />
      <input className="input" type="number" min={0} placeholder="Cost £" value={mat.cost || ""} onChange={(e) => setMat({ ...mat, cost: Number(e.target.value) })} aria-label="Materials cost" />
      <div className="sm:col-span-2"><PhotoInput label="Photo of the work" value={photo} onChange={setPhoto} capture="environment" /></div>
      <div className="space-y-2 sm:col-span-2">
        <label className="block text-xs text-slate-600">Against a variation<select className="input" value={f.variationId} onChange={(e) => setF({ ...f, variationId: e.target.value })}><option value="">None yet</option>{vos.map((x) => <option key={x.id} value={x.id}>{x.ref}: {x.title}</option>)}</select></label>
        <p className="text-sm">Total <b>{gbp(totals.total, true)}</b> <span className="text-xs text-slate-500">({totals.hours} h)</span></p>
        {!photo && <p className="text-xs text-amber-700">Add a photo: sheets can&apos;t be signed without one.</p>}
      </div>
      <div className="flex gap-2 sm:col-span-4"><button className="btn-brand">Send for signature on site</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

function InstructForm({ v, siteId, onDone }: { v: OpsViewer; siteId: string; onDone: () => void }) {
  const o = useOps();
  const companies = (SITE_COMPANIES[siteId] ?? []).map((c) => c.company);
  const [f, setF] = useState({ title: "", company: companies[0] ?? "" });
  return (
    <form className="grid gap-2 rounded-xl border-2 border-sky-300 bg-sky-50/40 p-3 sm:grid-cols-[1fr_220px_auto]" onSubmit={(e) => {
      e.preventDefault();
      const n = o.variations.filter((x) => x.siteId === siteId).length + 14;
      updateOps((s) => ({ ...s, variations: [...s.variations, { id: newId(), siteId, ref: `VO-0${n}`, title: f.title.trim(), company: f.company, instructedBy: v.name, at: new Date().toISOString(), status: "instructed", quote: null, agreed: null }] }));
      onDone();
    }}>
      <input className="input" required placeholder="What's changing, e.g. Extra noggins for kitchen wall units, L4" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <select className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}>{companies.map((c) => <option key={c}>{c}</option>)}</select>
      <button className="btn-brand">Instruct</button>
    </form>
  );
}

function VariationCard({ x, v, sheets }: { x: Variation; v: OpsViewer; sheets: DayworkSheet[] }) {
  const [amount, setAmount] = useState("");
  const val = variationValue(x, sheets);
  const set = (patch: Partial<Variation>) => updateOps((s) => ({ ...s, variations: s.variations.map((y) => (y.id === x.id ? { ...y, ...patch } : y)) }));
  const linked = sheets.filter((d) => d.variationId === x.id).length;
  return (
    <li className="rounded-xl border border-slate-200 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><b>{x.ref}</b><span className="flex-1">{x.title}</span><Pill tone={VO_TONE[x.status]}>{x.status[0].toUpperCase() + x.status.slice(1)}</Pill><b className="tabular-nums">{val.basis === "none" ? "–" : gbp(val.value)}</b></div>
      <p className="mt-0.5 text-xs text-slate-500">{x.company.replace(" (demo)", "")} · instructed by {x.instructedBy} on {dayLabel(x.at)}{x.quote != null ? ` · quoted ${gbp(x.quote)}` : ""}{val.basis === "daywork" ? " · value so far from signed daywork" : ""}{linked ? ` · ${linked} daywork sheet${linked > 1 ? "s" : ""}` : ""}</p>
      {v.lens === "subcontractor" && x.status === "instructed" && <div className="mt-2 flex gap-2"><input className="input w-36 py-1" type="number" placeholder="Your quote £" value={amount} onChange={(e) => setAmount(e.target.value)} /><button className="btn-brand py-1" disabled={!amount} onClick={() => set({ status: "quoted", quote: Number(amount) })}>Send quote</button></div>}
      {(v.lens === "commercial" || v.lens === "manager") && x.status === "quoted" && <div className="mt-2 flex flex-wrap gap-2"><input className="input w-36 py-1" type="number" placeholder={`Agree £ (quote ${x.quote})`} value={amount} onChange={(e) => setAmount(e.target.value)} /><button className="btn-brand py-1" onClick={() => set({ status: "agreed", agreed: Number(amount || x.quote) })}>Agree</button><button className="btn-ghost py-1" onClick={() => set({ status: "rejected" })}>Reject</button></div>}
    </li>
  );
}
