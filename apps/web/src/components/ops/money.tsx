"use client";
// Daywork sheets signed on site with photos, variations, and subcontractor payments: applications, valuations,
// retention, CIS and the Construction Act notice dates.
import { useState } from "react";
import {
  CIS_LABEL, CIS_RATE, canSignDaywork, dayworkTotals, nextPaymentStep, paymentDates, valuation, variationValue,
  type CisStatus, type DayworkLabour, type DayworkSheet, type Variation, type VariationStatus,
} from "@intrades/shared";
import { PhotoInput } from "@/components/PhotoInput";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel, today as todayIso } from "@/components/hub/common";
import { csvRow, downloadText, newId } from "@/lib/firm";
import { updateOps, useOps, SITE_COMPANIES, type PaymentApp } from "@/lib/siteops";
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
          {v.lens === "commercial" && d.status === "signed" && <button className="btn-ghost py-1" onClick={() => set({ status: "valued" })}>Add to this month&apos;s valuation</button>}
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

// ---------- Payments ----------

const APP_TONE: Record<PaymentApp["status"], string> = { draft: "muted", submitted: "warn", valued: "info", "pay-less": "bad", paid: "good" };
const APP_LABEL: Record<PaymentApp["status"], string> = { draft: "Draft", submitted: "Applied, to value", valued: "Valued, payment notice sent", "pay-less": "Pay-less notice issued", paid: "Paid" };

export function PaymentsTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const o = useOps();
  const [applying, setApplying] = useState(false);
  const sub = v.lens === "subcontractor";
  const apps = o.apps.filter((a) => a.siteId === siteId && (!sub || a.company === v.company)).sort((a, b) => b.appliedOn.localeCompare(a.appliedOn));
  const today = todayIso();
  const open = apps.filter((a) => a.status !== "paid");
  const steps = open.map((a) => ({ a, s: nextPaymentStep(a, today) })).filter((x) => x.s);
  const soon = steps.filter((x) => x.s && x.s.by <= addDaysLocal(today, 3));
  const latest = (company: string) => o.apps.filter((a) => a.siteId === siteId && a.company === company).sort((a, b) => b.period - a.period)[0];
  const retention = [...new Set(apps.map((a) => a.company))].reduce((sum, c) => { const l = latest(c); return sum + (l ? valuation({ ...l, cis: o.cis[c] ?? "net" }).retentionHeld : 0); }, 0);
  const cisThis = apps.filter((a) => a.status !== "submitted" && a.appliedOn.slice(0, 7) === today.slice(0, 7)).reduce((sum, a) => sum + valuation({ ...a, cis: o.cis[a.company] ?? "net" }).cisDeduction, 0);
  const csv = () => downloadText(`payments-${today}.csv`, [csvRow(["Company", "Period", "Applied on", "Applied (cumulative)", "Valued (cumulative)", "Retention held", "This period", "CIS status", "CIS deducted", "Payable", "Status", "Final date for payment"]),
    ...apps.map((a) => { const x = valuation({ ...a, cis: o.cis[a.company] ?? "net" }); return csvRow([a.company, a.period, a.appliedOn, a.appliedGross, a.grossToDate, x.retentionHeld, x.thisPeriod, o.cis[a.company] ?? "net", x.cisDeduction, x.payable, a.status, paymentDates(a.appliedOn).finalDate]); })].join("\n"));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={sub ? "Applications open" : "Applications to deal with"} value={open.length} />
        <Stat label="Deadlines in the next 3 days" value={soon.length} tone={soon.some((x) => x.s?.overdue) ? "bad" : soon.length ? "warn" : "good"} />
        <Stat label="Retention held" value={gbp(retention)} />
        <Stat label="CIS deducted this month" value={gbp(cisThis)} />
      </div>
      {soon.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>Construction Act deadlines</b><ul className="mt-1 space-y-0.5">{soon.map(({ a, s }) => <li key={a.id}>{s!.overdue ? "⚠️ Missed: " : ""}<b>{s!.text}</b> for {a.company.replace(" (demo)", "")} period {a.period}, by {dayLabel(s!.by)}</li>)}</ul><p className="mt-1 text-xs">Miss the payment notice and the subcontractor&apos;s application becomes the amount due. Miss the pay-less notice and you can&apos;t hold anything back.</p></div>}
      <div className="flex flex-wrap gap-2">{sub && <button className="btn-brand" onClick={() => setApplying(!applying)}>{applying ? "Close" : "+ New application for payment"}</button>}<button className="btn-ghost" onClick={csv}>Export CSV</button></div>
      {applying && <ApplyForm v={v} siteId={siteId} prev={latest(v.company)} onDone={() => setApplying(false)} />}
      {!sub && <CisPanel siteId={siteId} />}
      {sub && <p className="text-sm text-slate-600">Your CIS status: <b>{CIS_LABEL[o.cis[v.company] ?? "net"]}</b>, verified with HMRC by the principal contractor.</p>}
      <ul className="space-y-2">{apps.map((a) => <AppCard key={a.id} a={a} v={v} cis={o.cis[a.company] ?? "net"} />)}{!apps.length && <Empty>No applications yet.</Empty>}</ul>
    </div>
  );
}

const addDaysLocal = (d: string, n: number) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

function AppCard({ a, v, cis }: { a: PaymentApp; v: OpsViewer; cis: CisStatus }) {
  const [open, setOpen] = useState(a.status === "submitted" && v.lens === "commercial");
  const [gross, setGross] = useState(a.grossToDate || a.appliedGross);
  const [mats, setMats] = useState(a.materialsToDate || a.appliedMaterials || Math.round(a.appliedGross * 0.3));
  const [reason, setReason] = useState("");
  const x = valuation({ ...a, cis });
  const d = paymentDates(a.appliedOn);
  const step = nextPaymentStep(a, todayIso());
  const set = (patch: Partial<PaymentApp>) => updateOps((s) => ({ ...s, apps: s.apps.map((y) => (y.id === a.id ? { ...y, ...patch } : y)) }));
  const valued = a.status !== "submitted" && a.status !== "draft";
  const preview = valuation({ ...a, grossToDate: gross, materialsToDate: mats, cis });
  return (
    <li className="card p-4 text-sm">
      <button className="flex w-full flex-wrap items-center gap-2 text-left" onClick={() => setOpen(!open)}>
        <b>{a.company.replace(" (demo)", "")}</b><span className="text-slate-500">Application {a.period} · {dayLabel(a.appliedOn)}</span>
        <Pill tone={APP_TONE[a.status]}>{APP_LABEL[a.status]}</Pill>
        {step && <Pill tone={step.overdue ? "bad" : "muted"}>{step.text}: {dayLabel(step.by)}</Pill>}
        <span className="ml-auto text-right"><span className="block text-xs text-slate-500">{valued ? "Payable" : "Applied for"}</span><b className="tabular-nums">{valued ? gbp(x.payable) : gbp(a.appliedGross - a.prevGrossToDate)}</b></span>
      </button>
      {open && (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <table className="w-full text-xs"><tbody>
            <Row k="Applied for (cumulative)" val={gbp(a.appliedGross)} />
            <Row k="Valued (cumulative)" val={valued ? gbp(a.grossToDate) : "Not valued yet"} />
            {valued && <><Row k={`Less retention ${a.retentionPct}%`} val={`−${gbp(x.retentionHeld)}`} /><Row k="Less previously certified" val={`−${gbp(x.prevNet)}`} /><Row k="This period" val={gbp(x.thisPeriod)} bold />
              <Row k="Of which their materials (no CIS)" val={gbp(x.materials)} /><Row k={`CIS ${Math.round(CIS_RATE[cis] * 100)}% on ${gbp(x.cisBase)} labour`} val={`−${gbp(x.cisDeduction)}`} /><Row k="Payable" val={gbp(x.payable)} bold /></>}
          </tbody></table>
          <div className="space-y-1 text-xs">
            <p><b>Key dates</b></p>
            <p>Due date: {dayLabel(d.due)}</p>
            <p>Payment notice by: {dayLabel(d.paymentNoticeBy)} {a.noticeSent && "✓"}</p>
            <p>Pay-less notice by: {dayLabel(d.payLessBy)}</p>
            <p>Final date for payment: {dayLabel(d.finalDate)}</p>
            {a.payLessReason && <p className="rounded-lg bg-red-50 p-2 text-red-800">Pay-less notice: {a.payLessReason}</p>}
            {a.paidOn && <p className="text-green-700">✓ Paid {dayLabel(a.paidOn)}</p>}
          </div>
          {v.lens === "commercial" && a.status === "submitted" && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <b>Value this application</b>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-xs">Work done to date £<input className="input py-1" type="number" value={gross} onChange={(e) => setGross(Number(e.target.value))} /></label>
                <label className="text-xs">Of which their materials £<input className="input py-1" type="number" value={mats} onChange={(e) => setMats(Number(e.target.value))} /></label>
                <p className="self-end text-sm">Payable <b>{gbp(preview.payable)}</b><span className="block text-xs text-slate-500">after {gbp(preview.cisDeduction)} CIS</span></p>
              </div>
              <button className="btn-brand py-1" onClick={() => set({ grossToDate: gross, materialsToDate: mats, status: "valued", noticeSent: true })}>Send payment notice</button>
            </div>
          )}
          {v.lens === "commercial" && a.status === "valued" && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <button className="btn-brand py-1" onClick={() => set({ status: "paid", paidOn: todayIso() })}>Mark paid</button>
              <input className="input w-auto flex-1 py-1" placeholder="Why money is held back, and how much" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button className="btn-ghost py-1" disabled={!reason.trim() || todayIso() > d.payLessBy} onClick={() => set({ status: "pay-less", payLessReason: reason.trim() })}>Issue pay-less notice</button>
              {todayIso() > d.payLessBy && <span className="text-xs text-red-700">Too late for a pay-less notice</span>}
            </div>
          )}
          {v.lens === "commercial" && a.status === "pay-less" && <button className="btn-brand w-max py-1" onClick={() => set({ status: "paid", paidOn: todayIso() })}>Mark paid</button>}
        </div>
      )}
    </li>
  );
}

const Row = ({ k, val, bold }: { k: string; val: string; bold?: boolean }) => <tr className={`border-t border-slate-100 ${bold ? "font-semibold" : ""}`}><td className="py-1">{k}</td><td className="text-right tabular-nums">{val}</td></tr>;

function ApplyForm({ v, siteId, prev, onDone }: { v: OpsViewer; siteId: string; prev?: PaymentApp; onDone: () => void }) {
  const [gross, setGross] = useState(Math.round(((prev?.appliedGross ?? 0) * 1.12) / 100) * 100);
  const [mats, setMats] = useState(Math.round(gross * 0.3));
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-3" onSubmit={(e) => {
      e.preventDefault();
      const app: PaymentApp = { id: newId(), siteId, company: v.company, period: (prev?.period ?? 0) + 1, appliedOn: todayIso(), appliedGross: gross, grossToDate: 0, materialsToDate: 0, prevGrossToDate: prev?.grossToDate ?? 0, prevMaterialsToDate: prev?.materialsToDate ?? 0, retentionPct: prev?.retentionPct ?? 5, status: "submitted", noticeSent: false, appliedMaterials: mats };
      updateOps((s) => ({ ...s, apps: [app, ...s.apps] }));
      onDone();
    }}>
      <label className="text-xs">Total value of work to date £<input className="input" type="number" min={prev?.grossToDate ?? 0} value={gross} onChange={(e) => setGross(Number(e.target.value))} /></label>
      <label className="text-xs">Of which materials you bought £<input className="input" type="number" min={0} value={mats} onChange={(e) => setMats(Number(e.target.value))} /></label>
      <p className="self-end text-sm">This period about <b>{gbp(gross - (prev?.grossToDate ?? 0))}</b> before retention</p>
      <p className="text-xs text-slate-500 sm:col-span-3">Application {(prev?.period ?? 0) + 1}. Signed daywork and agreed variations are added by the QS. You&apos;ll see the payment notice and the date you&apos;ll be paid here.</p>
      <div className="flex gap-2"><button className="btn-brand">Submit application</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

function CisPanel({ siteId }: { siteId: string }) {
  const o = useOps();
  const [checking, setChecking] = useState<string | null>(null);
  const cos = (SITE_COMPANIES[siteId] ?? []).map((c) => c.company);
  return (
    <Section title="CIS status by subcontractor">
      <ul className="divide-y divide-slate-100 text-sm">{cos.map((c) => {
        const st = o.cis[c] ?? "net";
        return (
          <li key={c} className="flex flex-wrap items-center gap-2 py-1.5">
            <span className="flex-1">{c.replace(" (demo)", "")}</span>
            <Pill tone={st === "gross" ? "good" : st === "net" ? "info" : "bad"}>{CIS_LABEL[st]}</Pill>
            <button className="btn-ghost py-0.5 text-xs" disabled={checking === c} onClick={() => { setChecking(c); setTimeout(() => { updateOps((s) => ({ ...s, cis: { ...s.cis, [c]: st === "unverified" ? "net" : st } })); setChecking(null); }, 900); }}>{checking === c ? "Checking…" : "Verify with HMRC"}</button>
          </li>
        );
      })}</ul>
      <p className="mt-2 text-xs text-slate-500">CIS is taken from the labour part of each payment: 0% with gross payment status, 20% if registered, 30% if HMRC can&apos;t verify them. The demo simulates the HMRC check; the real one runs through HMRC&apos;s CIS service.</p>
    </Section>
  );
}
