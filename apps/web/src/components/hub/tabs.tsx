"use client";
// Hub tabs: snags and fixes, locations and QR codes, the weekly report with trends, and the full audit trail.
import Link from "next/link";
import { useMemo, useState } from "react";
import { issueTrend, locationAndParents, locationPath, qrUrl, weekOf, weeklyStats, type LocationKind } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { csvRow, downloadText, isoDay, newId } from "@/lib/firm";
import { useTeam, type Issue } from "@/lib/team";
import { assigneeName, closedAtOf, logEvent, updateQuality, useQuality } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";
import { Empty, IssueCard, QrImage, ScanButton, Trail, day, time, today } from "./common";
import { RaiseSnagForm } from "./forms";

/** The top-level zone an issue sits in: the level, or the outside area, under the block. */
export function zoneOf(locs: ReturnType<typeof useQuality>["locations"], id?: string): string {
  if (!id) return "Not given";
  const up = locationAndParents(locs, id).reverse();
  const z = locs.find((l) => l.id === (up[1] ?? up[0]));
  return z?.name ?? "Not given";
}

export function isMine(i: Issue, v: HubViewer) {
  return assigneeName(i, v.name) === v.name || (!v.staff && v.title === "Subcontractor" && i.company === v.company);
}

export function canVerify(v: HubViewer) {
  return v.lens !== "operative";
}

export function SnagsTab({ v, siteId, category }: { v: HubViewer; siteId: string; category?: "quality" | "safety" }) {
  const q = useQuality();
  const t = useTeam();
  const [state, setState] = useState<Issue["state"]>("open");
  const [catPick, setCat] = useState<"all" | "quality" | "safety">("all");
  const cat = category ?? catPick;
  const [co, setCo] = useState("");
  const [zone, setZone] = useState("");
  const [mine, setMine] = useState(v.lens === "operative");
  const [raising, setRaising] = useState(false);
  const all = t.issues.filter((i) => i.siteId === siteId && (!category || (i.category ?? "quality") === category));
  const base = all.filter((i) => (cat === "all" || (i.category ?? "quality") === cat) && (!co || i.company === co) && (!zone || zoneOf(q.locations, i.locationId) === zone) && (!mine || isMine(i, v)));
  const shown = base.filter((i) => i.state === state).sort((a, b) => (a.severity === "high" ? -1 : 0) - (b.severity === "high" ? -1 : 0) || a.due.localeCompare(b.due));
  const cos = [...new Set(all.map((i) => i.company))].sort();
  const zones = [...new Set(all.map((i) => zoneOf(q.locations, i.locationId)))].sort();
  const open = all.filter((i) => i.state === "open");
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Open" value={open.length} tone={open.length ? "warn" : "good"} />
        <Stat label="Overdue" value={open.filter((i) => i.due < today()).length} tone={open.some((i) => i.due < today()) ? "bad" : "good"} />
        <Stat label="Fixed, to check" value={all.filter((i) => i.state === "fixed").length} />
        <Stat label="High risk, open" value={open.filter((i) => i.severity === "high").length} tone={open.some((i) => i.severity === "high") ? "bad" : "good"} />
      </div>
      <div className="flex flex-wrap gap-2">
        <ScanButton />
        <button className="btn-ghost" onClick={() => setRaising(true)}>+ Raise without scanning</button>
      </div>
      {raising && <RaiseSnagForm v={v} siteId={siteId} category={category} onDone={() => setRaising(false)} />}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {v.lens === "operative" && <label className="flex items-center gap-1.5"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only mine</label>}
        {!category && <select className="input w-auto py-1" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} aria-label="Type"><option value="all">Quality and safety</option><option value="quality">Quality snags</option><option value="safety">Safety issues</option></select>}
        <select className="input w-auto py-1" value={co} onChange={(e) => setCo(e.target.value)} aria-label="Company"><option value="">Every company</option>{cos.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input w-auto py-1" value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Zone"><option value="">Every zone</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>
      </div>
      <div className="flex gap-1 text-sm">{(["open", "fixed", "closed"] as const).map((k) => <button key={k} onClick={() => setState(k)} className={`rounded-lg px-3 py-1 ${state === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "fixed" ? "Fixed, to check" : k[0].toUpperCase() + k.slice(1)} ({base.filter((i) => i.state === k).length})</button>)}</div>
      <ul className="space-y-2">{shown.map((i) => <IssueCard key={i.id} i={i} v={v} locations={q.locations} canVerify={canVerify(v)} />)}{!shown.length && <Empty>Nothing here.</Empty>}</ul>
    </div>
  );
}

const KINDS: { id: LocationKind; label: string }[] = [{ id: "block", label: "Block" }, { id: "level", label: "Level" }, { id: "zone", label: "Zone" }, { id: "room", label: "Room or flat" }, { id: "area", label: "Outside area" }];

export function LocationsTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const t = useTeam();
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", parentId: "", kind: "room" as LocationKind });
  const mine = q.locations.filter((l) => l.siteId === siteId);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const count = (id: string) => t.issues.filter((i) => i.locationId && i.state !== "closed" && locationAndParents(q.locations, i.locationId).includes(id)).length;
  const Node = ({ id, depth }: { id: string; depth: number }) => {
    const l = mine.find((x) => x.id === id)!;
    const kids = mine.filter((x) => x.parentId === id);
    const isOpen = openIds.includes(id) || depth === 0;
    const n = count(id);
    return (
      <li>
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50" style={{ paddingLeft: depth * 18 + 8 }}>
          {kids.length ? <button className="w-4 text-slate-500" onClick={() => setOpenIds(isOpen ? openIds.filter((x) => x !== id) : [...openIds, id])} aria-label={isOpen ? "Collapse" : "Expand"}>{isOpen ? "▾" : "▸"}</button> : <span className="w-4" />}
          <Link href={`/q/${id}`} className="flex-1 text-sm hover:underline"><b>{l.name}</b> <span className="text-xs text-slate-400">{l.id}</span></Link>
          {n > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{n} open</span>}
          <Link href={`/q/${id}`} title="Open this location's page"><QrImage text={qrUrl(origin, id)} size={34} /></Link>
        </div>
        {isOpen && kids.length > 0 && <ul>{kids.map((k) => <Node key={k.id} id={k.id} depth={depth + 1} />)}</ul>}
      </li>
    );
  };
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-slate-900 p-4 text-sm text-slate-200"><b className="text-white">Print a QR for every floor, zone and room.</b> Anyone scanning it with their phone camera lands on that spot&apos;s page: raise a snag or near miss with a photo, see open issues, live permits and hold points there, and mark fixes done. Every issue is tagged to the exact place automatically.</div>
      <div className="flex flex-wrap gap-2">
        <Link className="btn-brand" href={`/hub/print?doc=qr&site=${siteId}`}>🖨️ Print QR sheet ({mine.length})</Link>
        <ScanButton className="btn-ghost" label="📷 Test a scan" />
        {v.lens !== "operative" && <button className="btn-ghost" onClick={() => setAdding(!adding)}>+ Add a location</button>}
      </div>
      {adding && (
        <form className="grid gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-3 sm:grid-cols-[1fr_1fr_160px_auto]" onSubmit={(e) => {
          e.preventDefault();
          const id = `${siteId}-${newId().slice(0, 5)}`;
          updateQuality((s) => ({ ...s, locations: [...s.locations, { id, siteId, parentId: f.parentId || null, name: f.name.trim(), kind: f.kind }] }));
          logEvent({ by: v.name, siteId, locationId: id, ref: id, area: "location", text: `Added location ${f.name.trim()} and its QR code` });
          setF({ ...f, name: "" });
          if (f.parentId) setOpenIds([...openIds, f.parentId, ...locationAndParents(q.locations, f.parentId)]);
        }}>
          <input className="input" placeholder="Name, e.g. Flat 5.05 or Bin store" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select className="input" value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}><option value="">Top level</option>{mine.map((l) => <option key={l.id} value={l.id}>{locationPath(q.locations, l.id)}</option>)}</select>
          <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as LocationKind })}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
          <button className="btn-brand">Add</button>
        </form>
      )}
      <ul className="card p-2">{mine.filter((l) => !l.parentId).map((l) => <Node key={l.id} id={l.id} depth={0} />)}</ul>
    </div>
  );
}

function shiftWeek(from: string, by: number) {
  return isoDay(new Date(new Date(from + "T12:00:00").getTime() + by * 7 * 864e5));
}

export function useWeekly(siteId: string, from: string) {
  const q = useQuality();
  const t = useTeam();
  return useMemo(() => {
    const w = weekOf(from);
    const issues = t.issues.filter((i) => i.siteId === siteId).map((i) => ({ ...i, closedAt: closedAtOf(i) }));
    const stats = weeklyStats({
      ...w, issues,
      incidents: q.incidents.filter((i) => i.siteId === siteId),
      permits: q.permits.filter((p) => p.siteId === siteId),
      audits: q.audits.filter((a) => a.siteId === siteId),
      inspections: t.inspections.filter((x) => x.siteId === siteId),
      talks: t.talks.filter((x) => x.siteIds.includes(siteId)),
    });
    const trend = issueTrend(issues, w.to, 6);
    const open = issues.filter((i) => i.state !== "closed");
    const byCo = [...open.reduce((m, i) => m.set(i.company, (m.get(i.company) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
    const byZone = [...open.reduce((m, i) => m.set(zoneOf(q.locations, i.locationId), (m.get(zoneOf(q.locations, i.locationId)) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
    const incidents = q.incidents.filter((i) => i.siteId === siteId && i.at.slice(0, 10) >= w.from && i.at.slice(0, 10) <= w.to);
    return { w, stats, trend, byCo, byZone, open, incidents };
  }, [q, t, siteId, from]);
}

/** Two series side by side: raised (slot 1, blue) and closed (slot 2, orange), with a legend and hover titles. */
export function TrendChart({ trend }: { trend: { week: string; raised: number; closed: number }[] }) {
  const max = Math.max(1, ...trend.flatMap((t) => [t.raised, t.closed]));
  return (
    <figure>
      <div className="mb-1 flex gap-4 text-xs text-slate-600"><span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#257de0]" />Raised</span><span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#f47230]" />Closed</span></div>
      <div className="flex h-32 items-end gap-3 border-b border-slate-200">
        {trend.map((t) => (
          <div key={t.week} className="flex h-full flex-1 items-end justify-center gap-0.5" title={`Week of ${day(t.week)}: ${t.raised} raised, ${t.closed} closed`}>
            <div className="w-full max-w-5 rounded-t bg-[#257de0]" style={{ height: `${(t.raised / max) * 100}%`, minHeight: t.raised ? 3 : 0 }} />
            <div className="w-full max-w-5 rounded-t bg-[#f47230]" style={{ height: `${(t.closed / max) * 100}%`, minHeight: t.closed ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-3 text-[11px] text-slate-500">{trend.map((t) => <span key={t.week} className="flex-1 text-center">{new Date(t.week + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>)}</div>
      <table className="sr-only"><caption>Issues raised and closed per week</caption><thead><tr><th>Week</th><th>Raised</th><th>Closed</th></tr></thead><tbody>{trend.map((t) => <tr key={t.week}><td>{t.week}</td><td>{t.raised}</td><td>{t.closed}</td></tr>)}</tbody></table>
    </figure>
  );
}

/** Horizontal bars, one series, value labels in text ink. */
export function Bars({ rows, empty = "None open" }: { rows: [string, number][]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="text-sm text-green-700">✓ {empty}</p>;
  return (
    <ul className="space-y-1.5 text-sm">{rows.map(([k, n]) => (
      <li key={k} title={`${k}: ${n}`}><div className="flex justify-between gap-2"><span className="truncate">{k.replace(" (demo)", "")}</span><b className="tabular-nums">{n}</b></div><div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#257de0]" style={{ width: `${(n / max) * 100}%` }} /></div></li>
    ))}</ul>
  );
}

export function ReportTab({ siteId }: { v: HubViewer; siteId: string }) {
  const [from, setFrom] = useState(weekOf(today()).from);
  const r = useWeekly(siteId, from);
  const s = r.stats;
  const csv = () => downloadText(`weekly-report-${r.w.from}.csv`, [csvRow(["Measure", "Value"]), ...Object.entries(s).map(([k, val]) => csvRow([k, val ?? ""]))].join("\n"));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><button className="btn-ghost px-2 py-1" onClick={() => setFrom(shiftWeek(from, -1))} aria-label="Previous week">‹</button><b>Week of {day(r.w.from)} to {day(r.w.to)}</b><button className="btn-ghost px-2 py-1" disabled={from >= weekOf(today()).from} onClick={() => setFrom(shiftWeek(from, 1))} aria-label="Next week">›</button></div>
        <div className="flex gap-2"><Link className="btn-brand" href={`/hub/print?doc=report&site=${siteId}&week=${r.w.from}`}>📄 Client report (PDF)</Link><button className="btn-ghost" onClick={csv}>CSV</button></div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Snags raised" value={s.raised} /><Stat label="Snags closed" value={s.closed} tone="good" />
        <Stat label="Open at week end" value={s.openAtEnd} sub={`${s.highOpen} high risk`} tone={s.highOpen ? "warn" : "default"} />
        <Stat label="Near misses reported" value={s.nearMisses} />
        <Stat label="Accidents" value={s.accidents} tone={s.accidents ? "bad" : "good"} /><Stat label="Permits issued" value={s.permits} />
        <Stat label="Audit score" value={s.auditAvg != null ? `${s.auditAvg}%` : "–"} /><Stat label="Toolbox talks signed" value={s.talkReadRate != null ? `${s.talkReadRate}%` : "–"} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4"><b className="text-sm">Snags raised and closed, last 6 weeks</b><div className="mt-2"><TrendChart trend={r.trend} /></div></div>
        <div className="card p-4"><b className="text-sm">Open by subcontractor</b><div className="mt-2"><Bars rows={r.byCo} /></div></div>
      </div>
      <p className="text-xs text-slate-500">The report is created every Friday at 4pm and emailed to the client and the project team. Download it any time.</p>
    </div>
  );
}

export function TrailTab({ siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const t = useTeam();
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const fromIssues = t.issues.filter((i) => i.siteId === siteId).flatMap((i) => i.history.map((h) => ({ at: h.at, by: h.by, text: `${h.text}: ${i.title}`, photo: h.photo, area: "snag", locationId: i.locationId ?? "", offline: !!h.offline })));
    const ev = q.events.filter((e) => e.siteId === siteId && e.area !== "snag");
    return [...fromIssues, ...ev].sort((a, b) => b.at.localeCompare(a.at));
  }, [q.events, t.issues, siteId]);
  const shown = rows.filter((r) => (!area || r.area === area) && (!search || (r.text + r.by).toLowerCase().includes(search.toLowerCase())));
  const csv = () => downloadText("audit-trail.csv", [csvRow(["When", "Who", "Area", "Where", "What"]), ...shown.map((r) => csvRow([r.at, r.by, r.area, locationPath(q.locations, r.locationId), r.text]))].join("\n"));
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Every action in the hub, who did it and when, with photos. Nothing can be edited or deleted, so it stands up in a dispute or an HSE visit.</p>
      <div className="flex flex-wrap gap-2">
        <select className="input w-auto" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area"><option value="">Everything</option>{["snag", "itp", "permit", "incident", "audit", "check", "talk", "location"].map((a) => <option key={a} value={a}>{({ snag: "Snags and fixes", itp: "ITPs and certificates", permit: "Permits", incident: "Incidents", audit: "Audits", check: "Checks", talk: "Toolbox talks", location: "Locations" } as Record<string, string>)[a]}</option>)}</select>
        <input className="input flex-1" placeholder="Search names or text" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn-ghost" onClick={csv}>Export CSV</button>
      </div>
      <div className="card p-4">{shown.length ? <Trail items={shown.slice(0, 150)} /> : <Empty>Nothing matches.</Empty>}</div>
      {shown.length > 150 && <p className="text-xs text-slate-500">Showing the latest 150 of {shown.length}. Export for the full list.</p>}
      <p className="text-xs text-slate-400">Times shown in your local time · {time(new Date().toISOString())} now</p>
    </div>
  );
}
