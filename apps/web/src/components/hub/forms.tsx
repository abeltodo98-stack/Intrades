"use client";
// Forms used both on a location's QR page and in the hub: raise a snag, report an incident, record a check.
import { useState } from "react";
import { INCIDENT_KINDS, checkType, locationPath, riddorCheck, type IncidentKind } from "@intrades/shared";
import { PhotoInput } from "@/components/PhotoInput";
import { isoDay, newId, useFirm } from "@/lib/firm";
import type { Severity } from "@/lib/team";
import { logEvent, raiseIssue, updateQuality, useQuality, type Asset } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";
import { LocationPicker } from "./common";

export function useCompanies(siteId: string): string[] {
  const f = useFirm();
  return [...new Set(f.workers.filter((w) => w.siteId === siteId && w.company !== "Direct").map((w) => w.company))].sort();
}

export function RaiseSnagForm({ v, siteId, locationId: fixedLoc, onDone, category }: { v: HubViewer; siteId: string; locationId?: string; onDone: () => void; category?: "quality" | "safety" }) {
  const initialCat = category ?? "quality";
  const q = useQuality();
  const cos = useCompanies(siteId);
  const [form, setForm] = useState(() => ({ title: "", locationId: fixedLoc ?? "", company: v.staff ? "" : v.company, assignee: "", severity: (initialCat === "safety" ? "high" : "medium") as Severity, due: isoDay(new Date(Date.now() + 3 * 864e5)), photo: null as string | null, category: initialCat }));
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      raiseIssue({ siteId, title: form.title.trim(), location: locationPath(q.locations, form.locationId), locationId: form.locationId, company: form.company || cos[0] || "Direct", assignee: form.assignee.trim() || undefined, severity: form.severity, due: form.due, photo: form.photo, raisedBy: v.name, source: fixedLoc ? "qr" : "snag", category: form.category }, fixedLoc ? "Raised at the location QR" : "Raised");
      onDone();
    }}>
      {!category && <div className="flex gap-1 sm:col-span-2">{(["quality", "safety"] as const).map((c) => <button type="button" key={c} onClick={() => setForm({ ...form, category: c, severity: c === "safety" ? "high" : form.severity })} className={`rounded-full px-3 py-1 text-xs ${form.category === c ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{c === "quality" ? "🔧 Snag (quality)" : "⚠️ Safety issue"}</button>)}</div>}
      <input className="input sm:col-span-2" placeholder={form.category === "safety" ? "What's unsafe? e.g. Missing handrail on stair" : "What needs fixing? e.g. Board joint cracked"} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      {!fixedLoc && <div className="sm:col-span-2"><LocationPicker locations={q.locations} siteId={siteId} value={form.locationId} onChange={(locationId) => setForm({ ...form, locationId })} required /></div>}
      <select className="input" required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })}><option value="">Whose work is it?</option>{cos.map((c) => <option key={c}>{c}</option>)}<option value="Direct">Principal contractor&apos;s own staff</option></select>
      <input className="input" placeholder="Operative to fix it (optional)" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} />
      <div className="flex gap-2"><select className="input" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as Severity })} aria-label="Severity"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
        <input className="input" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} aria-label="Due" /></div>
      <PhotoInput label="Photo" capture="environment" value={form.photo} onChange={(photo) => setForm({ ...form, photo })} />
      <div className="flex gap-2 sm:col-span-2"><button className="btn-brand flex-1">Raise and notify {form.company && form.company !== "Direct" ? form.company.replace(" (demo)", "") : "them"}</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

export function ReportIncidentForm({ v, siteId, locationId: fixedLoc, onDone, initialKind = "near-miss" }: { v: HubViewer; siteId: string; locationId?: string; onDone: () => void; initialKind?: IncidentKind }) {
  const q = useQuality();
  const [f, setF] = useState({ kind: initialKind, title: "", detail: "", locationId: fixedLoc ?? "", photo: null as string | null, anonymous: false, injured: "", specifiedInjury: false, daysOff: 0 });
  const injury = f.kind === "accident" || f.kind === "first-aid";
  const riddor = riddorCheck({ kind: f.kind, specifiedInjury: f.specifiedInjury, daysOff: f.daysOff, occurredAt: new Date().toISOString() });
  return (
    <form className="grid gap-2 rounded-xl border-2 border-red-200 bg-red-50/40 p-3" onSubmit={(e) => {
      e.preventDefault();
      const by = f.anonymous ? "Anonymous" : v.name;
      const id = newId();
      updateQuality((s) => ({ ...s, incidents: [...s.incidents, { id, siteId, locationId: f.locationId, kind: f.kind, title: f.title.trim(), detail: f.detail.trim(), at: new Date().toISOString(), reportedBy: by, anonymous: f.anonymous, photo: f.photo, injured: f.injured, specifiedInjury: f.specifiedInjury, daysOff: f.daysOff, status: "open", rootCause: "", actions: [] }] }));
      logEvent({ by, siteId, locationId: f.locationId, ref: id, area: "incident", text: `Reported ${INCIDENT_KINDS.find((k) => k.id === f.kind)?.label.toLowerCase()}: ${f.title.trim()}`, photo: f.photo });
      onDone();
    }}>
      <div className="flex flex-wrap gap-1">{INCIDENT_KINDS.map((k) => <button type="button" key={k.id} title={k.hint} onClick={() => setF({ ...f, kind: k.id })} className={`rounded-full px-2.5 py-1 text-xs ${f.kind === k.id ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{k.icon} {k.label}</button>)}</div>
      <p className="text-xs text-slate-500">{INCIDENT_KINDS.find((k) => k.id === f.kind)?.hint}</p>
      <input className="input" placeholder="What happened, in a few words" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <textarea className="input min-h-16" placeholder="More detail: what you saw, who was there, what you did" value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} />
      {!fixedLoc && <LocationPicker locations={q.locations} siteId={siteId} value={f.locationId} onChange={(locationId) => setF({ ...f, locationId })} required />}
      {injury && <div className="grid gap-2 rounded-lg bg-white p-2 sm:grid-cols-3">
        <input className="input sm:col-span-3" placeholder="Who was hurt (name or trade and company)" value={f.injured} onChange={(e) => setF({ ...f, injured: e.target.value })} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.specifiedInjury} onChange={(e) => setF({ ...f, specifiedInjury: e.target.checked })} />Specified injury (fracture, amputation, serious burn, loss of sight…)</label>
        <label className="text-sm">Days off work <input className="input mt-1" type="number" min={0} value={f.daysOff} onChange={(e) => setF({ ...f, daysOff: Number(e.target.value) || 0 })} /></label>
      </div>}
      {(injury || f.kind === "dangerous-occurrence") && <p className={`rounded-lg px-3 py-2 text-xs ${riddor.reportable ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}><b>RIDDOR:</b> {riddor.reason}{riddor.deadline ? ` Deadline ${riddor.deadline}.` : ""}</p>}
      <PhotoInput label="Photo" capture="environment" value={f.photo} onChange={(photo) => setF({ ...f, photo })} />
      {!v.staff && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.anonymous} onChange={(e) => setF({ ...f, anonymous: e.target.checked })} />Report without my name</label>}
      <div className="flex gap-2"><button className="btn flex-1 bg-red-600 text-white hover:bg-red-700">Send to H&amp;S</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

export function RecordCheck({ v, asset, onDone }: { v: HubViewer; asset: Asset; onDone: () => void }) {
  const [note, setNote] = useState("");
  const t = checkType(asset.typeId);
  const record = (result: "pass" | "fail") => {
    updateQuality((s) => ({ ...s, checks: [...s.checks, { id: newId(), assetId: asset.id, at: new Date().toISOString(), by: v.name, result, note: note.trim() }] }));
    logEvent({ by: v.name, siteId: asset.siteId, locationId: asset.locationId, ref: asset.id, area: "check", text: `${t?.name ?? "Check"} ${result === "pass" ? "passed" : "FAILED"}: ${asset.name}${note.trim() ? ` (${note.trim()})` : ""}` });
    if (result === "fail") raiseIssue({ siteId: asset.siteId, title: `${asset.name} failed ${t?.name.toLowerCase() ?? "check"}${note.trim() ? `: ${note.trim()}` : ""}`, location: "", locationId: asset.locationId, company: asset.owner, severity: "high", due: isoDay(new Date()), photo: null, raisedBy: v.name, source: "inspection", category: "safety" }, "Raised from a failed check: take out of use");
    onDone();
  };
  return (
    <div className="mt-2 grid gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[1fr_auto_auto]">
      <input className="input" placeholder="Note (e.g. tag updated, 2 extinguishers serviced)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn bg-green-600 text-white" onClick={() => record("pass")}>Pass</button>
      <button className="btn bg-red-600 text-white" onClick={() => record("fail")}>Fail: take out of use</button>
    </div>
  );
}
