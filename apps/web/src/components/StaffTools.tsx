"use client";
// The panels on a staff member's or visitor's dashboard. Which panels show depends on their view (STAFF_VIEWS),
// and every panel only covers the sites their seat gives them.
import Link from "next/link";
import { useState } from "react";
import {
  PACKAGE_TRADES, STAFF_TOOL_LABELS, expiryState, daysFrom, inPackage, issueSummary, onSiteNow, shortfallAlerts, staffRole, tradeCover, visitorAllowed,
  type StaffTool, type StaffView,
} from "@intrades/shared";
import { ExpiryPill, Initials, Stat } from "@/components/FirmUI";
import { PhotoInput } from "@/components/PhotoInput";
import { csvRow, downloadText, isoDay, newId, type FirmState, type ManagedSite, type SiteWorker } from "@/lib/firm";
import { siteSnapshot } from "@/lib/siteStats";
import {
  INSPECTION_TEMPLATES, TOOLBOX_TOPICS, demoCardExpiry, updateTeam, type DiaryKind, type Issue, type Severity, type TeamState,
} from "@/lib/team";

export interface Viewer {
  id: string;
  name: string;
  title: string;
  roleId: string;
  view: StaffView;
  siteIds: string[];
  visitor: boolean;
  company: string;
  gangTrade: string;
}

type P = { f: FirmState; t: TeamState; v: Viewer; sites: ManagedSite[] };

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const today = () => isoDay(new Date());
const firmName = (c: string) => (c === "Direct" ? "Direct staff" : c);

export function ToolPanel({ tool, ...p }: P & { tool: StaffTool }) {
  const body = (() => {
    switch (tool) {
      case "all-sites": return <AllSites {...p} />;
      case "headcount": return <Headcount {...p} />;
      case "trade-gaps": return <TradeGaps {...p} />;
      case "timesheets": return <Timesheets {...p} />;
      case "package": return <Package {...p} />;
      case "gang": return <Gang {...p} />;
      case "briefing": return <BriefingPanel {...p} />;
      case "deliveries": return <Deliveries {...p} />;
      case "roll-call": return <RollCall {...p} />;
      case "diary": return <Diary {...p} />;
      case "inspections": return <Inspections {...p} />;
      case "spot-check": return <SpotChecks {...p} />;
      case "toolbox": return <Toolbox {...p} />;
      case "labour-report": return <LabourReport {...p} />;
      case "visitors": return <VisitorsOnSite {...p} />;
    }
  })();
  return (
    <section id={tool} className="card scroll-mt-20 p-5">
      <h2 className="mb-3 text-lg font-bold">{STAFF_TOOL_LABELS[tool]}</h2>
      {body}
    </section>
  );
}

function peopleOn(f: FirmState, siteId: string): SiteWorker[] {
  const here = onSiteNow(f.checkIns.filter((c) => c.siteId === siteId));
  return here.map((c) => f.workers.find((w) => w.id === c.workerId)!).filter(Boolean);
}

function AllSites({ f, sites }: P) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {sites.map((site) => {
        const snap = siteSnapshot(f, site);
        return (
          <Link key={site.id} href={`/my-sites/${site.id}`} className="rounded-xl border border-slate-200 p-4 hover:border-amber-400">
            <div className="flex items-start justify-between gap-2">
              <div><b>{site.name}</b><div className="text-xs text-slate-500">{site.postcode}</div></div>
              <div className="text-right"><div className="text-2xl font-semibold">{snap.here.length}</div><div className="text-xs text-slate-500">on site</div></div>
            </div>
            <div className="mt-2 text-sm">Trades covered <b>{snap.coveredCount}/{snap.neededCount}</b></div>
          </Link>
        );
      })}
    </div>
  );
}

function Headcount({ f, sites }: P) {
  return (
    <div className="space-y-3">
      {sites.map((site) => {
        const people = peopleOn(f, site.id);
        const byCo = new Map<string, number>();
        people.forEach((w) => byCo.set(w.company, (byCo.get(w.company) ?? 0) + 1));
        return (
          <div key={site.id}>
            <div className="flex items-center justify-between"><b>{site.name}</b><span className="flex items-center gap-1.5 text-2xl font-semibold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500" />{people.length}</span></div>
            <div className="mt-1 flex flex-wrap gap-1.5">{[...byCo].sort((a, b) => b[1] - a[1]).map(([c, n]) => <span key={c} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{firmName(c)} <b>{n}</b></span>)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Today: who's checked in. Tomorrow: who's booked on the roster (demo: everyone on the site's list). */
function TradeGaps({ f, v, sites }: P) {
  const rows = sites.map((site) => {
    const todayCover = tradeCover(site.trades, peopleOn(f, site.id).map((w) => w.trade));
    const booked = f.workers.filter((w) => w.siteId === site.id);
    const tomorrowCover = tradeCover(site.trades, booked.map((w) => w.trade));
    const scope = <T extends { trade: string }>(list: T[]) => inPackage(v.roleId, list);
    return { site, today: shortfallAlerts(scope(todayCover), "today"), tomorrow: shortfallAlerts(scope(tomorrowCover), "tomorrow") };
  });
  return (
    <div className="space-y-3">
      {rows.map(({ site, today: a, tomorrow: b }) => (
        <div key={site.id}>
          <b>{site.name}</b>
          {!a.length && !b.length ? <p className="text-sm text-green-700">Every trade covered today and tomorrow.</p> : (
            <ul className="mt-1 space-y-1 text-sm">
              {b.map((x) => <li key={x} className="rounded-lg bg-red-50 px-3 py-1.5 text-red-800">⚠ {x[0].toUpperCase() + x.slice(1)}</li>)}
              {a.map((x) => <li key={x} className="rounded-lg bg-amber-50 px-3 py-1.5 text-amber-900">{x[0].toUpperCase() + x.slice(1)}</li>)}
            </ul>
          )}
        </div>
      ))}
      <p className="text-xs text-slate-500">Alerts go to the site manager and the package manager each afternoon, so there&apos;s time to call a subcontractor or post a job.</p>
    </div>
  );
}

function Timesheets({ f, t, sites }: P) {
  const ids = new Set(sites.map((s) => s.id));
  const rows = f.checkIns.filter((c) => ids.has(c.siteId)).map((c) => ({ c, w: f.workers.find((w) => w.id === c.workerId)! })).filter((r) => r.w).sort((a, b) => a.w.company.localeCompare(b.w.company));
  const pending = rows.filter((r) => !t.approved.includes(r.c.id));
  const approve = (list: string[]) => updateTeam((s) => ({ ...s, approved: [...new Set([...s.approved, ...list])] }));
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm"><span><b>{pending.length}</b> to approve today · {rows.length - pending.length} approved</span>
        {pending.length > 0 && <button className="btn-brand py-1.5 text-sm" onClick={() => approve(pending.map((r) => r.c.id))}>Approve all</button>}</div>
      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
        {rows.slice(0, 60).map(({ c, w }) => (
          <li key={c.id} className="flex items-center justify-between gap-2 py-1.5">
            <span className="min-w-0"><b>{w.name}</b> <span className="text-slate-500">· {w.trade} · {firmName(w.company)}</span></span>
            <span className="flex shrink-0 items-center gap-2"><span className="text-slate-500">{time(c.inAt)}–{c.outAt ? time(c.outAt) : "on site"}</span>
              {t.approved.includes(c.id) ? <span className="text-xs font-semibold text-green-700">✓</span> : <button className="text-xs font-semibold underline" onClick={() => approve([c.id])}>Approve</button>}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Approved hours confirm each operative&apos;s work history on their profile.</p>
    </div>
  );
}

function Package({ f, t, v, sites }: P) {
  const role = staffRole(v.roleId);
  const pkg = role?.pkg ? PACKAGE_TRADES[role.pkg] : null;
  return (
    <div className="space-y-4">
      {pkg && <p className="text-sm text-slate-600">{pkg.label}: you only see the subcontractors and trades in your package.</p>}
      {sites.map((site) => {
        const roster = inPackage(v.roleId, f.workers.filter((w) => w.siteId === site.id));
        const here = new Set(peopleOn(f, site.id).map((w) => w.id));
        const byCo = new Map<string, { total: number; here: number; trades: Set<string> }>();
        roster.forEach((w) => { const c = byCo.get(w.company) ?? { total: 0, here: 0, trades: new Set() }; c.total++; if (here.has(w.id)) c.here++; c.trades.add(w.trade); byCo.set(w.company, c); });
        const cover = inPackage(v.roleId, tradeCover(site.trades, roster.filter((w) => here.has(w.id)).map((w) => w.trade))).filter((c) => c.needed > 0);
        const open = t.issues.filter((i) => i.siteId === site.id && i.state !== "closed" && byCo.has(i.company));
        return (
          <div key={site.id}>
            <b>{site.name}</b>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {[...byCo].map(([co, c]) => (
                <div key={co} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <div className="flex justify-between"><b>{firmName(co)}</b><span><b>{c.here}</b>/{c.total} in</span></div>
                  <div className="text-xs text-slate-500">{[...c.trades].join(", ")}</div>
                  {open.filter((i) => i.company === co).length > 0 && <div className="mt-1 text-xs font-semibold text-red-700">{open.filter((i) => i.company === co).length} issue(s) to close</div>}
                </div>
              ))}
              {!byCo.size && <p className="text-sm text-slate-500">No one from your package on this site yet.</p>}
            </div>
            {cover.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">{cover.map((c) => <li key={c.trade} className={`rounded-full px-2 py-0.5 ${c.short ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-700"}`}>{c.trade} {c.onSite}/{c.needed}</li>)}</ul>}
          </div>
        );
      })}
    </div>
  );
}

function gangOf(f: FirmState, v: Viewer, siteId: string) {
  const trade = v.gangTrade || "General labourer";
  return f.workers.filter((w) => w.siteId === siteId && (w.trade === trade || (trade === "General labourer" && w.company === "Direct" && !/manager/i.test(w.trade))));
}

function Gang({ f, v, sites }: P) {
  return (
    <div className="space-y-3">
      {sites.map((site) => {
        const gang = gangOf(f, v, site.id);
        const ins = f.checkIns.filter((c) => c.siteId === site.id);
        return (
          <div key={site.id}>
            <div className="text-sm text-slate-500">{site.name} · {v.gangTrade || "Direct labour"}</div>
            <ul className="mt-1 divide-y divide-slate-100">
              {gang.map((w) => {
                const c = ins.find((x) => x.workerId === w.id);
                return (
                  <li key={w.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="flex items-center gap-2"><Initials name={w.name} className="h-8 w-8 text-xs" /><span><b className="text-sm">{w.name}</b><span className="block text-xs text-slate-500">{w.trade} · {w.phone}</span></span></span>
                    {c ? <span className="shrink-0 whitespace-nowrap rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">In {time(c.inAt)}{c.outAt ? `, out ${time(c.outAt)}` : ""}</span> : <a href={`tel:${w.phone.replace(/\s/g, "")}`} className="shrink-0 whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Not in · call</a>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function BriefingPanel({ f, t, v, sites }: P) {
  const [text, setText] = useState("");
  const site = sites[0];
  if (!site) return null;
  const gang = gangOf(f, v, site.id);
  const mine = t.briefings.filter((b) => b.siteId === site.id).slice(-3).reverse();
  return (
    <div className="space-y-3">
      <textarea className="input min-h-20" placeholder="Today's work, hazards, where to be. e.g. 'Level 4 loading out boards from 8. Crane lift at 10, keep clear of the east side.'" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn-brand" disabled={!text.trim()} onClick={() => {
        updateTeam((s) => ({ ...s, briefings: [...s.briefings, { id: newId(), siteId: site.id, by: v.name, at: new Date().toISOString(), text: text.trim(), sentTo: gang.length, read: Math.max(0, gang.length - 2) }] }));
        setText("");
      }}>Send to {gang.length} in your gang</button>
      {mine.map((b) => <div key={b.id} className="rounded-lg bg-slate-50 p-3 text-sm"><div className="text-xs text-slate-500">{day(b.at)} {time(b.at)} · read by {b.read}/{b.sentTo}</div>{b.text}</div>)}
    </div>
  );
}

function Deliveries({ t, v, sites }: P) {
  const ids = new Set(sites.map((s) => s.id));
  const list = t.deliveries.filter((d) => ids.has(d.siteId) && d.day === today()).sort((a, b) => a.slot.localeCompare(b.slot));
  const [form, setForm] = useState({ slot: "15:30", supplier: "", what: "", gate: "Gate 1" });
  const clash = list.some((d) => d.slot === form.slot && d.gate === form.gate);
  const set = (id: string, status: "arrived" | "turned-away") => updateTeam((s) => ({ ...s, deliveries: s.deliveries.map((d) => (d.id === id ? { ...d, status } : d)) }));
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-slate-100 text-sm">
        {list.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="flex items-center gap-3"><b className="w-12 tabular-nums">{d.slot}</b><span><b>{d.what}</b><span className="block text-xs text-slate-500">{d.supplier} · {d.vehicle} · {d.gate}</span></span></span>
            {d.status === "booked" ? <span className="flex gap-2"><button className="text-xs font-semibold text-green-700 underline" onClick={() => set(d.id, "arrived")}>Arrived</button><button className="text-xs text-slate-500 underline" onClick={() => set(d.id, "turned-away")}>Turn away</button></span>
              : <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${d.status === "arrived" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{d.status === "arrived" ? "Arrived" : "Turned away"}</span>}
          </li>
        ))}
      </ul>
      <form className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[90px_1fr_1fr_100px_auto]" onSubmit={(e) => {
        e.preventDefault();
        if (clash) return;
        updateTeam((s) => ({ ...s, deliveries: [...s.deliveries, { id: newId(), siteId: sites[0].id, day: today(), slot: form.slot, supplier: form.supplier || "Supplier", what: form.what, vehicle: "Booked by " + v.name, gate: form.gate, status: "booked" }] }));
        setForm({ ...form, supplier: "", what: "" });
      }}>
        <input className="input" type="time" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })} aria-label="Slot" />
        <input className="input" placeholder="What's coming" required value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} />
        <input className="input" placeholder="Supplier" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
        <select className="input" value={form.gate} onChange={(e) => setForm({ ...form, gate: e.target.value })}><option>Gate 1</option><option>Gate 2</option></select>
        <button className="btn-brand" disabled={clash}>Book slot</button>
        {clash && <p className="text-xs text-red-600 sm:col-span-5">{form.gate} is already booked at {form.slot}. Pick another time or gate.</p>}
      </form>
    </div>
  );
}

function RollCall({ f, sites }: P) {
  return (
    <div className="flex flex-wrap gap-2">
      {sites.map((s) => (
        <Link key={s.id} href={`/my-sites/${s.id}#live`} className="btn bg-red-600 text-white hover:bg-red-700">🔥 {s.name}: {peopleOn(f, s.id).length} on site</Link>
      ))}
    </div>
  );
}

const DIARY_KINDS: { id: DiaryKind; label: string; icon: string }[] = [
  { id: "progress", label: "Progress", icon: "🏗️" }, { id: "delay", label: "Delay", icon: "⏳" }, { id: "weather", label: "Weather", icon: "🌦️" },
  { id: "visitor", label: "Visitor", icon: "👷" }, { id: "incident", label: "Incident", icon: "⚠️" }, { id: "note", label: "Note", icon: "📝" },
];

function Diary({ t, v, sites }: P) {
  const [siteId, setSiteId] = useState(sites[0]?.id ?? "");
  const [kind, setKind] = useState<DiaryKind>("progress");
  const [text, setText] = useState("");
  const entries = t.diary.filter((d) => d.siteId === siteId).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  return (
    <div className="space-y-3">
      {sites.length > 1 && <select className="input" value={siteId} onChange={(e) => setSiteId(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
      <div className="flex flex-wrap gap-1.5">{DIARY_KINDS.map((k) => <button key={k.id} onClick={() => setKind(k.id)} className={`rounded-full px-2.5 py-1 text-xs ${kind === k.id ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k.icon} {k.label}</button>)}</div>
      <div className="flex gap-2">
        <input className="input flex-1" placeholder="Add to today's site diary" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-brand" disabled={!text.trim()} onClick={() => { updateTeam((s) => ({ ...s, diary: [...s.diary, { id: newId(), siteId, at: new Date().toISOString(), author: v.name, authorTitle: v.title + (v.visitor ? " (visitor)" : ""), kind, text: text.trim() }] })); setText(""); }}>Add</button>
      </div>
      <ul className="space-y-2">
        {entries.map((d) => (
          <li key={d.id} className="flex gap-3 text-sm">
            <span className="text-lg">{DIARY_KINDS.find((k) => k.id === d.kind)?.icon}</span>
            <span><span className="text-xs text-slate-500">{day(d.at)} {time(d.at)} · {d.author}, {d.authorTitle}</span><span className="block">{d.text}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SEV: Record<Severity, string> = { high: "bg-red-100 text-red-800", medium: "bg-amber-100 text-amber-800", low: "bg-slate-100 text-slate-700" };

function companiesOn(f: FirmState, siteId: string): string[] {
  return [...new Set(f.workers.filter((w) => w.siteId === siteId && w.company !== "Direct").map((w) => w.company))].sort();
}

function Inspections({ f, t, v, sites }: P) {
  const ids = new Set(sites.map((s) => s.id));
  const scoped = (list: Issue[]) => {
    const inSites = list.filter((i) => ids.has(i.siteId));
    if (v.view !== "package") return inSites;
    const cos = new Set(inPackage(v.roleId, f.workers.filter((w) => ids.has(w.siteId))).map((w) => w.company));
    return inSites.filter((i) => cos.has(i.company));
  };
  const issues = scoped(t.issues);
  const sum = issueSummary(issues, today());
  const canInspect = v.view === "inspector" || v.view === "site" || v.view === "engineer";
  const [running, setRunning] = useState<string | null>(null);
  const [raising, setRaising] = useState(false);
  const [filter, setFilter] = useState<"open" | "fixed" | "closed">("open");
  const shown = issues.filter((i) => i.state === filter).sort((a, b) => (a.severity === "high" ? -1 : 0) - (b.severity === "high" ? -1 : 0) || a.due.localeCompare(b.due));
  const act = (id: string, state: Issue["state"], text: string, by = v.name) => updateTeam((s) => ({ ...s, issues: s.issues.map((i) => (i.id === id ? { ...i, state, closedAt: state === "closed" ? new Date().toISOString() : null, history: [...i.history, { at: new Date().toISOString(), by, text }] } : i)) }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Open" value={sum.open} tone={sum.open ? "warn" : "good"} />
        <Stat label="Overdue" value={sum.overdue} tone={sum.overdue ? "bad" : "good"} />
        <Stat label="Fixed, to check" value={sum.awaitingCheck} />
        <Stat label="High risk open" value={sum.high} tone={sum.high ? "bad" : "good"} />
      </div>
      {sum.byCompany.length > 0 && <p className="text-sm text-slate-600">Open by subcontractor: {sum.byCompany.map((c) => `${c.company} ${c.open}`).join(" · ")}</p>}
      {canInspect && (
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto" value="" onChange={(e) => setRunning(e.target.value || null)}>
            <option value="">Start an inspection…</option>
            {INSPECTION_TEMPLATES.map((tp) => <option key={tp.id} value={tp.id}>{tp.kind}: {tp.name}</option>)}
          </select>
          <button className="btn-ghost" onClick={() => setRaising(true)}>+ Raise a snag</button>
        </div>
      )}
      {running && <RunInspection f={f} v={v} sites={sites} templateId={running} onDone={() => setRunning(null)} />}
      {raising && <RaiseIssue f={f} v={v} sites={sites} onDone={() => setRaising(false)} />}
      <div className="flex gap-1 text-sm">{(["open", "fixed", "closed"] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1 ${filter === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "fixed" ? "Fixed, to check" : k[0].toUpperCase() + k.slice(1)} ({issues.filter((i) => i.state === k).length})</button>)}</div>
      <ul className="space-y-2">
        {shown.map((i) => {
          const overdue = i.state === "open" && i.due < today();
          return (
            <li key={i.id} className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex gap-3">
                  {i.photo && <img src={i.photo} alt="" className="h-14 w-14 rounded object-cover" />}
                  <div><b>{i.title}</b><div className="text-xs text-slate-500">{i.location} · {sites.find((s) => s.id === i.siteId)?.name}</div>
                    <div className="mt-0.5 text-xs">Assigned to <b>{i.company}</b> · raised by {i.raisedBy} {day(i.raisedAt)}</div></div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEV[i.severity]}`}>{i.severity}</span>
                  <span className={`text-xs ${overdue ? "font-semibold text-red-700" : "text-slate-500"}`}>{overdue ? `Overdue ${-daysFrom(i.due)}d` : `Due ${day(i.due + "T12:00:00")}`}</span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-xs">
                {i.state === "open" && <button className="underline" onClick={() => act(i.id, "fixed", "Marked fixed", i.company)}>Subcontractor marks fixed (demo)</button>}
                {i.state === "fixed" && canInspect && <><button className="font-semibold text-green-700 underline" onClick={() => act(i.id, "closed", "Checked and closed")}>Check and close</button><button className="text-red-700 underline" onClick={() => act(i.id, "open", "Reopened: not fixed")}>Reopen</button></>}
                <span className="text-slate-400">{i.history.map((h) => `${h.text} (${h.by})`).join(" → ")}</span>
              </div>
            </li>
          );
        })}
        {!shown.length && <li className="text-sm text-slate-500">Nothing here.</li>}
      </ul>
      {t.inspections.filter((x) => ids.has(x.siteId)).length > 0 && (
        <div className="text-sm"><b>Recent inspections</b>
          <ul className="mt-1 text-slate-600">{t.inspections.filter((x) => ids.has(x.siteId)).slice(-4).reverse().map((x) => <li key={x.id}>{day(x.at)} · {INSPECTION_TEMPLATES.find((tp) => tp.id === x.templateId)?.name} · {sites.find((s) => s.id === x.siteId)?.name} · {x.by}: {x.passed} pass, <span className={x.failed ? "text-red-700" : ""}>{x.failed} fail</span></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function RunInspection({ f, v, sites, templateId, onDone }: { f: FirmState; v: Viewer; sites: ManagedSite[]; templateId: string; onDone: () => void }) {
  const tp = INSPECTION_TEMPLATES.find((x) => x.id === templateId)!;
  const [siteId, setSiteId] = useState(sites[0].id);
  const [res, setRes] = useState<Record<number, "pass" | "fail" | "na">>({});
  const [fails, setFails] = useState<Record<number, { company: string; location: string; photo: string | null }>>({});
  const cos = companiesOn(f, siteId);
  const done = tp.items.every((_, i) => res[i]);
  function finish() {
    const now = new Date().toISOString();
    const vals = Object.values(res);
    updateTeam((s) => ({
      ...s,
      inspections: [...s.inspections, { id: newId(), siteId, templateId, by: v.name, at: now, passed: vals.filter((x) => x === "pass").length, failed: vals.filter((x) => x === "fail").length, na: vals.filter((x) => x === "na").length }],
      issues: [...s.issues, ...tp.items.flatMap((item, i) => res[i] !== "fail" ? [] : [{
        id: newId(), siteId, title: item, location: fails[i]?.location || "Not given", company: fails[i]?.company || cos[0] || "Direct", severity: (tp.kind === "H&S" ? "high" : "medium") as Severity,
        due: isoDay(new Date(Date.now() + (tp.kind === "H&S" ? 1 : 3) * 864e5)), state: "open" as const, photo: fails[i]?.photo ?? null, raisedBy: v.name, raisedAt: now, source: "inspection" as const,
        history: [{ at: now, by: v.name, text: `Raised in ${tp.name}` }],
      }])],
    }));
    onDone();
  }
  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50/40 p-4">
      <div className="mb-2 flex items-center justify-between gap-2"><b>{tp.name}</b><button className="text-sm underline" onClick={onDone}>Cancel</button></div>
      {sites.length > 1 && <select className="input mb-2" value={siteId} onChange={(e) => setSiteId(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
      <ol className="space-y-2">
        {tp.items.map((item, i) => (
          <li key={item} className="rounded-lg bg-white p-2.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><span>{item}</span>
              <span className="flex gap-1">{(["pass", "fail", "na"] as const).map((r) => <button key={r} onClick={() => setRes({ ...res, [i]: r })} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${res[i] === r ? (r === "pass" ? "bg-green-600 text-white" : r === "fail" ? "bg-red-600 text-white" : "bg-slate-600 text-white") : "bg-slate-100"}`}>{r === "na" ? "N/A" : r[0].toUpperCase() + r.slice(1)}</button>)}</span></div>
            {res[i] === "fail" && (
              <div className="mt-2 grid items-start gap-2 sm:grid-cols-[1fr_1fr_120px]">
                <select className="input" value={fails[i]?.company ?? ""} onChange={(e) => setFails({ ...fails, [i]: { ...{ location: "", photo: null }, ...fails[i], company: e.target.value } })}>
                  <option value="">Assign to subcontractor…</option>{cos.map((c) => <option key={c}>{c}</option>)}<option value="Direct">Our own staff</option>
                </select>
                <input className="input" placeholder="Where? e.g. Level 3, flat 3.02" value={fails[i]?.location ?? ""} onChange={(e) => setFails({ ...fails, [i]: { ...{ company: "", photo: null }, ...fails[i], location: e.target.value } })} />
                <PhotoInput label="Photo" capture="environment" value={fails[i]?.photo ?? null} onChange={(photo) => setFails({ ...fails, [i]: { ...{ company: "", location: "" }, ...fails[i], photo } })} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <button className="btn-brand mt-3 w-full" disabled={!done} onClick={finish}>Finish: {Object.values(res).filter((x) => x === "fail").length} issue(s) will be sent to subcontractors</button>
    </div>
  );
}

function RaiseIssue({ f, v, sites, onDone }: { f: FirmState; v: Viewer; sites: ManagedSite[]; onDone: () => void }) {
  const [form, setForm] = useState(() => ({ siteId: sites[0].id, title: "", location: "", company: "", severity: "medium" as Severity, due: isoDay(new Date(Date.now() + 3 * 864e5)), photo: null as string | null }));
  const cos = companiesOn(f, form.siteId);
  return (
    <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-4 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const now = new Date().toISOString();
      updateTeam((s) => ({ ...s, issues: [...s.issues, { id: newId(), siteId: form.siteId, title: form.title, location: form.location, company: form.company || cos[0] || "Direct", severity: form.severity, due: form.due, state: "open", photo: form.photo, raisedBy: v.name, raisedAt: now, source: "snag", history: [{ at: now, by: v.name, text: "Raised" }] }] }));
      onDone();
    }}>
      <input className="input sm:col-span-2" placeholder="What's wrong?" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <input className="input" placeholder="Where?" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
      {sites.length > 1 ? <select className="input" value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> : <span />}
      <select className="input" required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })}><option value="">Assign to…</option>{cos.map((c) => <option key={c}>{c}</option>)}<option value="Direct">Our own staff</option></select>
      <div className="flex gap-2"><select className="input" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as Severity })}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
        <input className="input" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} aria-label="Due" /></div>
      <PhotoInput label="Photo" capture="environment" value={form.photo} onChange={(photo) => setForm({ ...form, photo })} />
      <div className="flex items-end gap-2"><button className="btn-brand flex-1">Send to subcontractor</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

function SpotChecks({ f, t, v, sites }: P) {
  const [siteId, setSiteId] = useState(sites[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const people = peopleOn(f, siteId);
  const matches = q.trim() ? people.filter((w) => w.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const w = people.find((x) => x.id === picked);
  const expiry = w ? demoCardExpiry(w.id) : "";
  const state = expiry ? expiryState(expiry) : "missing";
  const scan = () => { const x = people[Math.floor(Math.random() * people.length)]; if (x) { setPicked(x.id); setQ(""); } };
  function record(result: "pass" | "fail") {
    if (!w) return;
    const now = new Date().toISOString();
    updateTeam((s) => ({
      ...s,
      spotChecks: [...s.spotChecks, { id: newId(), siteId, workerId: w.id, by: v.name, at: now, result, note: result === "fail" ? `CSCS card ${state}` : "" }],
      issues: result === "pass" ? s.issues : [...s.issues, { id: newId(), siteId, title: `${w.name}: CSCS card ${state === "expired" ? "expired" : "needs renewing"}`, location: "Spot-check", company: w.company, severity: state === "expired" ? "high" : "medium", due: isoDay(new Date(Date.now() + 864e5)), state: "open", photo: null, raisedBy: v.name, raisedAt: now, source: "spot-check", history: [{ at: now, by: v.name, text: "Raised at spot-check" }] }],
    }));
    setPicked(null);
  }
  const checks = t.spotChecks.filter((c) => sites.some((s) => s.id === c.siteId)).slice(-5).reverse();
  return (
    <div className="space-y-3">
      {sites.length > 1 && <select className="input" value={siteId} onChange={(e) => { setSiteId(e.target.value); setPicked(null); }}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
      <div className="flex gap-2">
        <button className="btn-brand" onClick={scan}>📷 Scan Intrades QR</button>
        <input className="input flex-1" placeholder="or search who's on site" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {matches.length > 0 && <ul className="rounded-lg border border-slate-200 text-sm">{matches.map((m) => <li key={m.id}><button className="w-full px-3 py-1.5 text-left hover:bg-slate-50" onClick={() => { setPicked(m.id); setQ(""); }}>{m.name} · {m.trade}</button></li>)}</ul>}
      {w && (
        <div className="rounded-xl border-2 border-slate-900 p-4">
          <div className="flex items-center gap-3"><Initials name={w.name} className="h-12 w-12" /><div><b className="text-lg">{w.name}</b><div className="text-sm text-slate-500">{w.trade} · {firmName(w.company)}</div></div></div>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className="flex justify-between"><span>CSCS card ({w.trade === "General labourer" ? "Green" : "Blue"}) · expires {expiry}</span><ExpiryPill state={state} days={daysFrom(expiry)} /></li>
            <li className="flex justify-between"><span>Site induction</span><span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Done</span></li>
            <li className="flex justify-between"><span>Checked in today</span><span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Yes</span></li>
          </ul>
          <div className="mt-3 flex gap-2"><button className="btn flex-1 bg-green-600 text-white" onClick={() => record("pass")}>Pass</button><button className="btn flex-1 bg-red-600 text-white" onClick={() => record("fail")}>Fail and raise issue</button></div>
        </div>
      )}
      {checks.length > 0 && <ul className="text-sm text-slate-600">{checks.map((c) => <li key={c.id}>{time(c.at)} · {f.workers.find((x) => x.id === c.workerId)?.name} · <b className={c.result === "pass" ? "text-green-700" : "text-red-700"}>{c.result}</b>{c.note && ` (${c.note})`}</li>)}</ul>}
      <p className="text-xs text-slate-500">Every operative has a QR code on their Intrades profile. Scanning it shows their cards and tickets, checked against the issuer.</p>
    </div>
  );
}

function Toolbox({ f, t, v, sites }: P) {
  const [topic, setTopic] = useState(TOOLBOX_TOPICS[0]);
  const [text, setText] = useState("");
  const [to, setTo] = useState<string[]>(sites.map((s) => s.id));
  const count = to.reduce((a, id) => a + f.workers.filter((w) => w.siteId === id).length, 0);
  const talks = t.talks.filter((x) => x.siteIds.some((id) => sites.some((s) => s.id === id))).slice(-4).reverse();
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>{TOOLBOX_TOPICS.map((x) => <option key={x}>{x}</option>)}</select>
        <div className="flex flex-wrap items-center gap-3 text-sm">{sites.map((s) => <label key={s.id} className="flex items-center gap-1.5"><input type="checkbox" checked={to.includes(s.id)} onChange={(e) => setTo(e.target.checked ? [...to, s.id] : to.filter((x) => x !== s.id))} />{s.name}</label>)}</div>
      </div>
      <textarea className="input min-h-20" placeholder="The key points, in plain words. Operatives read it on their phone and tap to confirm." value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn-brand" disabled={!text.trim() || !to.length} onClick={() => {
        updateTeam((s) => ({ ...s, talks: [...s.talks, { id: newId(), siteIds: to, topic, text: text.trim(), by: v.name, at: new Date().toISOString(), sentTo: count, acknowledged: 0 }] }));
        setText("");
      }}>Send to {count} operatives</button>
      <ul className="space-y-2">{talks.map((x) => (
        <li key={x.id} className="rounded-lg bg-slate-50 p-3 text-sm"><div className="flex justify-between gap-2"><b>{x.topic}</b><span className="text-xs text-slate-500">{x.acknowledged}/{x.sentTo} confirmed read</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-green-500" style={{ width: `${(x.acknowledged / Math.max(1, x.sentTo)) * 100}%` }} /></div>
          <p className="mt-1 text-slate-600">{x.text}</p><div className="text-xs text-slate-400">{x.by} · {day(x.at)}</div></li>
      ))}</ul>
    </div>
  );
}

function LabourReport({ f, sites }: P) {
  const rows = sites.flatMap((site) => {
    const here = new Set(peopleOn(f, site.id).map((w) => w.id));
    const byCo = new Map<string, { people: number; today: number; days: number }>();
    f.workers.filter((w) => w.siteId === site.id).forEach((w) => { const c = byCo.get(w.company) ?? { people: 0, today: 0, days: 0 }; c.people++; if (here.has(w.id)) c.today++; c.days += w.daysWorked; byCo.set(w.company, c); });
    return [...byCo].map(([company, c]) => ({ site: site.name, company, ...c }));
  });
  const csv = () => downloadText("labour-report.csv", [csvRow(["Site", "Company", "People", "On site today", "Days worked"]), ...rows.map((r) => csvRow([r.site, firmName(r.company), r.people, r.today, r.days]))].join("\n"));
  return (
    <div>
      <table className="w-full text-sm"><thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-1">Company</th><th>Site</th><th className="text-right">Today</th><th className="text-right">Days worked</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.sort((a, b) => b.days - a.days).map((r) => <tr key={r.site + r.company}><td className="py-1.5 font-medium">{firmName(r.company)}</td><td className="text-slate-500">{r.site}</td><td className="text-right">{r.today}/{r.people}</td><td className="text-right tabular-nums">{r.days}</td></tr>)}</tbody></table>
      <button className="btn-ghost mt-3 text-sm" onClick={csv}>Download CSV</button>
    </div>
  );
}

function VisitorsOnSite({ t, sites }: P) {
  const list = t.visitors.filter((x) => sites.some((s) => visitorAllowed(x, s.id, today())));
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {list.map((x) => <li key={x.id} className="flex justify-between gap-2 py-2"><span><b>{x.name}</b> · {x.trade}<span className="block text-xs text-slate-500">{x.company}</span></span><span className="text-xs text-slate-500">until {x.until}</span></li>)}
      {!list.length && <li className="text-slate-500">No visitors with access right now.</li>}
    </ul>
  );
}
