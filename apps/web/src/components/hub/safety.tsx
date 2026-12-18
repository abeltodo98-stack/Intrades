"use client";
// H&S: permits to work, incidents and investigations, scored audits, equipment / fire / first aid checks, toolbox talks.
import { useState } from "react";
import {
  CHECK_TYPES, INCIDENT_KINDS, PERMIT_TYPES, auditRating, auditScore, checkDueState, checkType, expiryState, livePermits,
  locationPath, permitClashes, permitEnd, permitState, permitType, riddorCheck, type AuditAnswer, type CheckGroup, type PermitTypeId,
} from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { isoDay, newId, useFirm } from "@/lib/firm";
import { updateTeam, useTeam } from "@/lib/team";
import { AUDIT_TEMPLATES, GROUP_LABEL, logEvent, raiseIssue, updateQuality, useQuality, type Asset, type Incident, type Permit } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";
import { DuePill, Empty, LocationPicker, Pill, Trail, day, time, useNow } from "./common";
import { RecordCheck, ReportIncidentForm, useCompanies } from "./forms";

const STATE_TONE: Record<string, [string, string]> = {
  active: ["good", "Active"], ending: ["warn", "Ends within the hour"], expired: ["bad", "Expired: close it out"], closed: ["muted", "Closed"], suspended: ["bad", "Suspended"], "not-started": ["info", "Starts later"],
};

export function canIssuePermits(v: HubViewer) {
  return v.lens === "hs" || v.lens === "manager";
}

export function PermitCard({ p, v }: { p: Permit; v: HubViewer }) {
  const q = useQuality();
  const now = useNow();
  const st = permitState(p, now);
  const t = permitType(p.typeId);
  const [tone, label] = STATE_TONE[st];
  const fireWatch = p.fireWatchUntil && new Date(p.fireWatchUntil) > now;
  const act = (patch: Partial<Permit>, text: string) => {
    updateQuality((s) => ({ ...s, permits: s.permits.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) }));
    logEvent({ by: v.name, siteId: p.siteId, locationId: p.locationId, ref: p.id, area: "permit", text: `${text}: ${t?.name} permit for ${p.holder}` });
  };
  const left = Math.max(0, Math.round((new Date(p.to).getTime() - now.getTime()) / 60000));
  return (
    <li className={`rounded-xl border p-3 text-sm ${st === "expired" ? "border-red-300 bg-red-50/40" : "border-slate-200 bg-white"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><b>{t?.icon} {t?.name}</b> · {p.task}
          <div className="text-xs text-slate-500">{locationPath(q.locations, p.locationId)} · {p.holder}, {p.company}</div>
          <div className="text-xs text-slate-500">{time(p.from)}–{time(p.to)} {day(p.from)} · issued by {p.issuedBy}</div></div>
        <div className="flex shrink-0 flex-col items-end gap-1"><Pill tone={tone}>{label}</Pill>{(st === "active" || st === "ending") && <span className="text-xs text-slate-500">{Math.floor(left / 60)}h {left % 60}m left</span>}</div>
      </div>
      {fireWatch && <p className="mt-1 text-xs font-semibold text-amber-800">🔥 Fire watch until {time(p.fireWatchUntil!)}</p>}
      {canIssuePermits(v) && !p.closedAt && (
        <div className="mt-2 flex flex-wrap gap-3 text-xs">
          <button className="font-semibold underline" onClick={() => act({ closedAt: new Date().toISOString(), closedBy: v.name, fireWatchUntil: t?.fireWatchMins ? new Date(Date.now() + t.fireWatchMins * 60000).toISOString() : null }, t?.fireWatchMins ? "Closed out, fire watch started" : "Closed out")}>Close out{t?.fireWatchMins ? " and start fire watch" : ""}</button>
          {st !== "suspended" ? <button className="text-red-700 underline" onClick={() => act({ suspended: true }, "Suspended")}>Suspend (stop work)</button> : <button className="underline" onClick={() => act({ suspended: false }, "Reinstated")}>Reinstate</button>}
          {(st === "ending" || st === "expired") && <button className="underline" onClick={() => act({ to: permitEnd(p.typeId, new Date()).toISOString() }, "Extended")}>Extend</button>}
        </div>
      )}
    </li>
  );
}

export function PermitsTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const now = useNow();
  const [issuing, setIssuing] = useState(false);
  const mine = q.permits.filter((p) => p.siteId === siteId);
  const live = livePermits(mine, now).sort((a, b) => a.to.localeCompare(b.to));
  const done = mine.filter((p) => !live.includes(p)).sort((a, b) => b.from.localeCompare(a.from)).slice(0, 8);
  const byType = PERMIT_TYPES.map((t) => ({ t, n: live.filter((p) => p.typeId === t.id).length })).filter((x) => x.n);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Live permits" value={live.length} />
        <Stat label="Need closing out" value={live.filter((p) => permitState(p, now) === "expired").length} tone={live.some((p) => permitState(p, now) === "expired") ? "bad" : "good"} />
        <Stat label="Hot works today" value={mine.filter((p) => p.typeId === "hot-works" && p.from.slice(0, 10) === isoDay(now)).length} />
        <Stat label="Fire watches running" value={mine.filter((p) => p.fireWatchUntil && new Date(p.fireWatchUntil) > now).length} />
      </div>
      {byType.length > 0 && <p className="text-sm text-slate-600">Live now: {byType.map((x) => `${x.t.icon} ${x.t.name} ${x.n}`).join(" · ")}</p>}
      {canIssuePermits(v) && (issuing ? <IssuePermit v={v} siteId={siteId} onDone={() => setIssuing(false)} /> : <button className="btn-brand" onClick={() => setIssuing(true)}>+ Issue a permit</button>)}
      <ul className="space-y-2">{live.map((p) => <PermitCard key={p.id} p={p} v={v} />)}{!live.length && <Empty>No live permits.</Empty>}</ul>
      {done.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">Closed permits ({done.length})</summary><ul className="mt-2 space-y-2">{done.map((p) => <PermitCard key={p.id} p={p} v={v} />)}</ul></details>}
      <p className="text-xs text-slate-500">Each permit shows on the QR page of its location and every room inside it, so anyone scanning sees hot works or an isolation before starting.</p>
    </div>
  );
}

function IssuePermit({ v, siteId, onDone }: { v: HubViewer; siteId: string; onDone: () => void }) {
  const q = useQuality();
  const cos = useCompanies(siteId);
  const [typeId, setTypeId] = useState<PermitTypeId>("hot-works");
  const t = permitType(typeId)!;
  const start = new Date(); start.setSeconds(0, 0);
  const [f, setF] = useState({ locationId: "", holder: "", company: "", task: "", hours: Math.min(4, t.maxHours) });
  const [checks, setChecks] = useState<boolean[]>([]);
  const to = new Date(start.getTime() + Math.min(f.hours, t.maxHours) * 3_600_000);
  const clashes = f.locationId ? permitClashes(q.permits.filter((p) => p.siteId === siteId), { typeId, locationId: f.locationId, from: start.toISOString(), to: to.toISOString() }, q.locations) : [];
  const stop = clashes.some((c) => c.level === "stop");
  const allChecked = t.checks.every((_, i) => checks[i]);
  return (
    <form className="space-y-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3" onSubmit={(e) => {
      e.preventDefault();
      if (stop || !allChecked) return;
      const id = newId();
      updateQuality((s) => ({ ...s, permits: [...s.permits, { id, siteId, typeId, locationId: f.locationId, holder: f.holder.trim(), company: f.company || "Direct", task: f.task.trim(), from: start.toISOString(), to: to.toISOString(), issuedBy: v.name, checks: t.checks.map(() => true), closedAt: null, closedBy: "" }] }));
      logEvent({ by: v.name, siteId, locationId: f.locationId, ref: id, area: "permit", text: `Issued ${t.name.toLowerCase()} permit to ${f.holder.trim()} (${f.company || "Direct"}) until ${time(to.toISOString())}` });
      onDone();
    }}>
      <div className="flex flex-wrap gap-1">{PERMIT_TYPES.map((x) => <button type="button" key={x.id} onClick={() => { setTypeId(x.id); setChecks([]); }} className={`rounded-full px-2.5 py-1 text-xs ${typeId === x.id ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{x.icon} {x.name}</button>)}</div>
      <input className="input" placeholder="The task, e.g. Brazing pipework to the manifold" required value={f.task} onChange={(e) => setF({ ...f, task: e.target.value })} />
      <div className="grid gap-2 sm:grid-cols-3">
        <LocationPicker locations={q.locations} siteId={siteId} value={f.locationId} onChange={(locationId) => setF({ ...f, locationId })} required />
        <input className="input" placeholder="Permit holder (operative)" required value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} />
        <select className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}><option value="">Company…</option>{cos.map((c) => <option key={c}>{c}</option>)}<option value="Direct">Our own staff</option></select>
      </div>
      <label className="flex items-center gap-2 text-sm">From now for <input className="input w-20" type="number" min={1} max={t.maxHours} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) || 1 })} /> hours (until {time(to.toISOString())}, max {t.maxHours}h)</label>
      <fieldset className="rounded-lg bg-white p-2"><legend className="px-1 text-xs font-semibold text-slate-500">Before issuing, confirm</legend>
        {t.checks.map((c, i) => <label key={c} className="flex items-start gap-2 py-0.5 text-sm"><input type="checkbox" className="mt-1" checked={!!checks[i]} onChange={(e) => { const n = [...checks]; n[i] = e.target.checked; setChecks(n); }} />{c}</label>)}
      </fieldset>
      {clashes.map((c) => <p key={c.permit.id} className={`rounded-lg px-3 py-2 text-xs ${c.level === "stop" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>{c.level === "stop" ? "⛔ Not allowed: " : "⚠ Coordinate with: "}{permitType(c.permit.typeId)?.name} permit for {c.permit.holder} in {locationPath(q.locations, c.permit.locationId)} until {time(c.permit.to)}.</p>)}
      <div className="flex gap-2"><button className="btn-brand flex-1" disabled={stop || !allChecked}>{allChecked ? "Issue permit" : `Tick all ${t.checks.length} checks to issue`}</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

export function IncidentsTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const now = useNow();
  const [reporting, setReporting] = useState(false);
  const [filter, setFilter] = useState<"open" | "closed">("open");
  const mine = q.incidents.filter((i) => i.siteId === siteId).sort((a, b) => b.at.localeCompare(a.at));
  const list = mine.filter((i) => (filter === "open" ? i.status !== "closed" : i.status === "closed"));
  const last30 = mine.filter((i) => now.getTime() - new Date(i.at).getTime() < 30 * 864e5);
  const lastAccident = mine.find((i) => i.kind === "accident" || i.kind === "dangerous-occurrence");
  const daysSince = lastAccident ? Math.floor((now.getTime() - new Date(lastAccident.at).getTime()) / 864e5) : null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Days since an accident" value={daysSince ?? "–"} tone="good" />
        <Stat label="Near misses, 30 days" value={last30.filter((i) => ["near-miss", "unsafe-condition", "unsafe-act"].includes(i.kind)).length} sub="more reports is good" />
        <Stat label="Open investigations" value={mine.filter((i) => i.status !== "closed").length} tone={mine.some((i) => i.status !== "closed") ? "warn" : "good"} />
        <Stat label="RIDDOR reportable" value={mine.filter((i) => riddorCheck({ ...i, occurredAt: i.at }).reportable).length} />
      </div>
      {reporting ? <ReportIncidentForm v={v} siteId={siteId} onDone={() => setReporting(false)} /> : <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => setReporting(true)}>+ Report a near miss or incident</button>}
      <div className="flex gap-1 text-sm">{(["open", "closed"] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1 ${filter === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "open" ? "Open" : "Closed"} ({mine.filter((i) => (k === "open" ? i.status !== "closed" : i.status === "closed")).length})</button>)}</div>
      <ul className="space-y-2">{list.map((i) => <IncidentCard key={i.id} i={i} v={v} />)}{!list.length && <Empty>Nothing here.</Empty>}</ul>
    </div>
  );
}

function IncidentCard({ i, v }: { i: Incident; v: HubViewer }) {
  const q = useQuality();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState(() => ({ text: "", owner: "", due: isoDay(new Date(Date.now() + 3 * 864e5)) }));
  const k = INCIDENT_KINDS.find((x) => x.id === i.kind);
  const riddor = riddorCheck({ ...i, occurredAt: i.at });
  const canManage = v.lens === "hs" || v.lens === "manager";
  const upd = (patch: Partial<Incident>, text: string) => {
    updateQuality((s) => ({ ...s, incidents: s.incidents.map((x) => (x.id === i.id ? { ...x, ...patch } : x)) }));
    logEvent({ by: v.name, siteId: i.siteId, locationId: i.locationId, ref: i.id, area: "incident", text: `${text}: ${i.title}` });
  };
  const trail = q.events.filter((e) => e.ref === i.id).sort((a, b) => a.at.localeCompare(b.at));
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <button className="flex w-full items-start justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
        <div className="flex min-w-0 gap-3">
          {i.photo && <img src={i.photo} alt="" className="h-14 w-14 rounded object-cover" />}
          <div className="min-w-0"><b>{k?.icon} {i.title}</b><div className="text-xs text-slate-500">{k?.label} · {locationPath(q.locations, i.locationId)} · {day(i.at)} {time(i.at)} · {i.reportedBy}</div></div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1"><Pill tone={i.status === "closed" ? "good" : i.status === "investigating" ? "info" : "warn"}>{i.status}</Pill>{riddor.reportable && <Pill tone="bad">RIDDOR by {riddor.deadline}</Pill>}</div>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {i.detail && <p className="text-slate-700">{i.detail}</p>}
          {i.injured && <p className="text-xs">Injured: <b>{i.injured}</b>{i.daysOff ? ` · ${i.daysOff} days off` : ""}</p>}
          {(i.kind === "accident" || i.kind === "dangerous-occurrence") && <p className={`rounded-lg px-3 py-1.5 text-xs ${riddor.reportable ? "bg-red-100 text-red-800" : "bg-slate-100"}`}>{riddor.reason}</p>}
          <div className="rounded-lg bg-slate-50 p-2">
            <b className="text-xs uppercase text-slate-500">Root cause</b>
            {canManage && i.status !== "closed" ? <input className="input mt-1" defaultValue={i.rootCause} placeholder="Why did it happen?" onBlur={(e) => e.target.value !== i.rootCause && upd({ rootCause: e.target.value, status: "investigating" }, "Root cause recorded")} /> : <p>{i.rootCause || "Not recorded yet"}</p>}
          </div>
          <div>
            <b className="text-xs uppercase text-slate-500">Actions</b>
            <ul className="mt-1 space-y-1">{i.actions.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2"><label className="flex items-center gap-2"><input type="checkbox" disabled={!canManage} checked={a.done} onChange={() => upd({ actions: i.actions.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)) }, `${a.done ? "Reopened" : "Completed"} action "${a.text}"`)} /><span className={a.done ? "text-slate-400 line-through" : ""}>{a.text}</span></label><span className="text-xs text-slate-500">{a.owner} · {day(a.due)}</span></li>
            ))}{!i.actions.length && <li className="text-xs text-slate-500">No actions yet.</li>}</ul>
            {canManage && i.status !== "closed" && (
              <form className="mt-2 grid gap-2 sm:grid-cols-[1fr_160px_140px_auto]" onSubmit={(e) => { e.preventDefault(); upd({ status: "investigating", actions: [...i.actions, { id: newId(), ...action, done: false }] }, `Action added "${action.text}" for ${action.owner}`); setAction({ ...action, text: "", owner: "" }); }}>
                <input className="input" placeholder="Action to stop it happening again" required value={action.text} onChange={(e) => setAction({ ...action, text: e.target.value })} />
                <input className="input" placeholder="Owner" required value={action.owner} onChange={(e) => setAction({ ...action, owner: e.target.value })} />
                <input className="input" type="date" value={action.due} onChange={(e) => setAction({ ...action, due: e.target.value })} aria-label="Due" />
                <button className="btn-ghost">Add</button>
              </form>
            )}
          </div>
          {canManage && <div className="flex gap-3 text-xs">{i.status !== "closed" ? <button className="font-semibold text-green-700 underline disabled:text-slate-400" disabled={i.actions.some((a) => !a.done)} onClick={() => upd({ status: "closed" }, "Investigation closed")}>{i.actions.some((a) => !a.done) ? "Close (finish actions first)" : "Close investigation"}</button> : <button className="underline" onClick={() => upd({ status: "investigating" }, "Reopened")}>Reopen</button>}</div>}
          {trail.length > 0 && <Trail items={trail} />}
        </div>
      )}
    </li>
  );
}

export function AuditsTab({ v, siteId, kinds }: { v: HubViewer; siteId: string; kinds?: ("H&S" | "Quality" | "Environmental")[] }) {
  const q = useQuality();
  const [running, setRunning] = useState<string | null>(null);
  const mine = q.audits.filter((a) => a.siteId === siteId).sort((a, b) => b.at.localeCompare(a.at));
  const canAudit = v.lens !== "operative";
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        {AUDIT_TEMPLATES.filter((tp) => !kinds || kinds.includes(tp.kind)).map((tp) => {
          const runs = mine.filter((a) => a.templateId === tp.id);
          const last = runs[0];
          const prev = runs[1];
          const r = last ? auditRating(last.score) : null;
          return (
            <div key={tp.id} className="card p-4">
              <div className="text-xs font-semibold uppercase text-slate-500">{tp.kind}</div>
              <b>{tp.name}</b>
              {last ? <div className="mt-2 flex items-end gap-2"><span className="text-3xl font-bold">{last.score}%</span><Pill tone={r!.tone}>{r!.label}</Pill>{prev && <span className={`text-xs ${last.score >= prev.score ? "text-green-700" : "text-red-700"}`}>{last.score >= prev.score ? "▲" : "▼"} {Math.abs(last.score - prev.score)} since last</span>}</div> : <p className="mt-2 text-sm text-slate-500">Not done yet</p>}
              {last && <div className="text-xs text-slate-500">{day(last.at)} · {last.by}</div>}
              {runs.length > 1 && <div className="mt-2 flex h-10 items-end gap-1">{[...runs].reverse().map((a) => <div key={a.id} title={`${a.score}% ${day(a.at)}`} className={`flex-1 rounded-t ${a.score >= 90 ? "bg-green-500" : a.score >= 75 ? "bg-amber-400" : "bg-red-400"}`} style={{ height: `${a.score}%` }} />)}</div>}
              {canAudit && <button className="btn-ghost mt-3 w-full text-sm" onClick={() => setRunning(tp.id)}>Start audit</button>}
            </div>
          );
        })}
      </div>
      {running && <RunAudit v={v} siteId={siteId} templateId={running} onDone={() => setRunning(null)} />}
    </div>
  );
}

function RunAudit({ v, siteId, templateId, onDone }: { v: HubViewer; siteId: string; templateId: string; onDone: () => void }) {
  const tp = AUDIT_TEMPLATES.find((a) => a.id === templateId)!;
  const cos = useCompanies(siteId);
  const qs = tp.sections.flatMap((s) => s.questions);
  const [ans, setAns] = useState<AuditAnswer[]>(qs.map(() => "yes"));
  const [notes, setNotes] = useState("");
  const score = auditScore(ans);
  const r = auditRating(score);
  let n = -1;
  return (
    <div className="card space-y-3 border-2 border-amber-300 p-4">
      <div className="flex items-center justify-between"><b>{tp.name}</b><span className="flex items-center gap-2"><span className="text-2xl font-bold">{score}%</span><Pill tone={r.tone}>{r.label}</Pill></span></div>
      {tp.sections.map((s) => (
        <div key={s.title}><b className="text-sm">{s.title}</b>
          <ul className="mt-1 space-y-1">{s.questions.map((qq) => { n++; const k = n; return (
            <li key={qq} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm"><span>{qq}</span>
              <span className="flex gap-1">{(["yes", "no", "na"] as const).map((a) => <button key={a} onClick={() => { const x = [...ans]; x[k] = a; setAns(x); }} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${ans[k] === a ? (a === "yes" ? "bg-green-600 text-white" : a === "no" ? "bg-red-600 text-white" : "bg-slate-600 text-white") : "bg-white ring-1 ring-slate-200"}`}>{a === "na" ? "N/A" : a === "yes" ? "Yes" : "No"}</button>)}</span></li>
          ); })}</ul>
        </div>
      ))}
      <textarea className="input" placeholder="Notes for the report" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <button className="btn-brand w-full" onClick={() => {
        const id = newId();
        updateQuality((s) => ({ ...s, audits: [...s.audits, { id, siteId, templateId, by: v.name, at: new Date().toISOString(), answers: ans, score, notes }] }));
        logEvent({ by: v.name, siteId, locationId: "", ref: id, area: "audit", text: `${tp.name}: ${score}% (${r.label})` });
        qs.forEach((qq, i) => { if (ans[i] === "no") raiseIssue({ siteId, title: `Audit: ${qq}`, location: "Site-wide", locationId: "", company: cos[0] ?? "Direct", severity: tp.kind === "H&S" ? "high" : "medium", due: isoDay(new Date(Date.now() + 7 * 864e5)), photo: null, raisedBy: v.name, source: "inspection", category: tp.kind === "Quality" ? "quality" : "safety" }, `Raised in ${tp.name}`); });
        onDone();
      }}>Finish: {ans.filter((a) => a === "no").length} action(s) will be raised</button>
      <button className="text-sm underline" onClick={onDone}>Cancel</button>
    </div>
  );
}

/** Equipment, or fire and first aid: every asset's last check and when it's due, with a check button. */
export function ChecksTab({ v, siteId, groups }: { v: HubViewer; siteId: string; groups: CheckGroup[] }) {
  const q = useQuality();
  const now = useNow();
  const [checking, setChecking] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const assets = q.assets.filter((a) => a.siteId === siteId && groups.includes(checkType(a.typeId)?.group ?? "equipment"));
  const rows = assets.map((a) => {
    const t = checkType(a.typeId)!;
    const last = q.checks.filter((c) => c.assetId === a.id).sort((x, y) => y.at.localeCompare(x.at))[0];
    const due = last?.result === "fail" ? { state: "expired" as const, due: null, days: 0 } : checkDueState(last?.at ?? null, t.intervalDays, now);
    return { a, t, last, due };
  }).sort((x, y) => ["expired", "missing", "expiring", "ok"].indexOf(x.due.state) - ["expired", "missing", "expiring", "ok"].indexOf(y.due.state));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Overdue" value={rows.filter((r) => r.due.state === "expired" || r.due.state === "missing").length} tone={rows.some((r) => r.due.state === "expired") ? "bad" : "good"} />
        <Stat label="Due soon" value={rows.filter((r) => r.due.state === "expiring").length} tone={rows.some((r) => r.due.state === "expiring") ? "warn" : "good"} />
        <Stat label="In date" value={rows.filter((r) => r.due.state === "ok").length} tone="good" />
      </div>
      {groups.includes("first-aid") && <Responders siteId={siteId} />}
      {groups.map((g) => {
        const mine = rows.filter((r) => r.t.group === g);
        return (
          <div key={g}>
            <h3 className="mb-1 font-semibold">{GROUP_LABEL[g]}</h3>
            <ul className="space-y-2">{mine.map(({ a, t, last, due }) => (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><b>{t.icon} {a.name}</b> <span className="text-xs text-slate-500">· {a.ref}</span>
                    <div className="text-xs text-slate-500">{t.name} · {locationPath(q.locations, a.locationId)} · {a.owner}</div>
                    <div className="text-xs text-slate-400">{t.basis}</div>
                    {last && <div className="text-xs">Last: {day(last.at)} by {last.by} · <b className={last.result === "pass" ? "text-green-700" : "text-red-700"}>{last.result}</b>{last.note && ` (${last.note})`}</div>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">{last?.result === "fail" ? <Pill tone="bad">Out of use</Pill> : <DuePill state={due.state} days={due.days} />}{checking !== a.id && <button className="text-xs font-semibold underline" onClick={() => setChecking(a.id)}>Record check</button>}</div>
                </div>
                {checking === a.id && <RecordCheck v={v} asset={a} onDone={() => setChecking(null)} />}
              </li>
            ))}{!mine.length && <Empty>Nothing registered.</Empty>}</ul>
          </div>
        );
      })}
      {v.lens !== "operative" && (adding ? <AddAsset v={v} siteId={siteId} groups={groups} onDone={() => setAdding(false)} /> : <button className="btn-ghost" onClick={() => setAdding(true)}>+ Register {groups.includes("equipment") ? "equipment" : "a fire point, kit or alarm"}</button>)}
      <p className="text-xs text-slate-500">Reminders go to the owner two days before a weekly check is due, and two weeks before a 6-monthly one. A failed check raises a safety issue and marks the item out of use.</p>
    </div>
  );
}

function Responders({ siteId }: { siteId: string }) {
  const q = useQuality();
  const f = useFirm();
  const list = q.responders.filter((r) => r.siteId === siteId);
  const site = f.sites.find((s) => s.id === siteId);
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-sm">
      <b>First aiders and fire marshals {site ? `at ${site.name}` : ""}</b>
      <ul className="mt-1 grid gap-1 sm:grid-cols-2">{list.map((r) => {
        const st = expiryState(r.certExpiry);
        return <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5"><span>{r.role === "first-aider" ? "🩹" : "🔥"} <b>{r.name}</b> <span className="text-xs text-slate-500">{r.role === "first-aider" ? "First aider" : "Fire marshal"}</span></span><Pill tone={st === "ok" ? "good" : st === "expiring" ? "warn" : "bad"}>{st === "expired" ? "Certificate expired" : st === "expiring" ? `Renew by ${r.certExpiry}` : "In date"}</Pill></li>;
      })}</ul>
    </div>
  );
}

function AddAsset({ v, siteId, groups, onDone }: { v: HubViewer; siteId: string; groups: CheckGroup[]; onDone: () => void }) {
  const q = useQuality();
  const types = CHECK_TYPES.filter((t) => groups.includes(t.group));
  const [f, setF] = useState({ typeId: types[0].id, name: "", ref: "", locationId: "", owner: "Direct" });
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const a: Asset = { id: newId(), siteId, ...f };
      updateQuality((s) => ({ ...s, assets: [...s.assets, a], checks: [...s.checks, { id: newId(), assetId: a.id, at: new Date().toISOString(), by: v.name, result: "pass", note: "Registered and checked" }] }));
      logEvent({ by: v.name, siteId, locationId: f.locationId, ref: a.id, area: "check", text: `Registered ${f.name} (${checkType(f.typeId)?.name})` });
      onDone();
    }}>
      <select className="input" value={f.typeId} onChange={(e) => setF({ ...f, typeId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name}</option>)}</select>
      <input className="input" placeholder="Name, e.g. Scissor lift 26ft" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input className="input" placeholder="Tag or serial number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
      <LocationPicker locations={q.locations} siteId={siteId} value={f.locationId} onChange={(locationId) => setF({ ...f, locationId })} required />
      <input className="input" placeholder="Owner (company)" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} />
      <div className="flex gap-2"><button className="btn-brand flex-1">Register</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** Toolbox talks: operatives read and sign on their phone; H&S see who has signed. */
export function TalksTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const t = useTeam();
  const talks = t.talks.filter((x) => x.siteIds.includes(siteId)).sort((a, b) => b.at.localeCompare(a.at));
  const sign = (id: string) => {
    updateQuality((s) => ({ ...s, talkSigns: { ...s.talkSigns, [id]: [...new Set([...(s.talkSigns[id] ?? []), v.name])] } }));
    updateTeam((s) => ({ ...s, talks: s.talks.map((x) => (x.id === id ? { ...x, acknowledged: Math.min(x.sentTo, x.acknowledged + 1) } : x)) }));
    const talk = talks.find((x) => x.id === id);
    logEvent({ by: v.name, siteId, locationId: "", ref: id, area: "talk", text: `Signed toolbox talk: ${talk?.topic}` });
  };
  if (!talks.length) return <Empty>No toolbox talks sent to this site yet.</Empty>;
  return (
    <ul className="space-y-2">
      {talks.map((x) => {
        const signed = (q.talkSigns[x.id] ?? []).includes(v.name);
        return (
          <li key={x.id} className="card p-4 text-sm">
            <div className="flex items-start justify-between gap-2"><div><b className="text-base">🗣️ {x.topic}</b><div className="text-xs text-slate-500">{x.by} · {day(x.at)}</div></div><span className="text-xs text-slate-500">{x.acknowledged}/{x.sentTo} signed</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-green-500" style={{ width: `${(x.acknowledged / Math.max(1, x.sentTo)) * 100}%` }} /></div>
            <p className="mt-2 text-slate-700">{x.text}</p>
            {v.lens === "operative" && (signed ? <p className="mt-2 font-semibold text-green-700">✓ You signed this</p> : <button className="btn-brand mt-2 w-full" onClick={() => sign(x.id)}>I&apos;ve read and understood this</button>)}
          </li>
        );
      })}
    </ul>
  );
}
