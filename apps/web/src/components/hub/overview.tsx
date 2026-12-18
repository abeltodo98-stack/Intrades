"use client";
// The hub's first tab: each person's own slice. Operatives: their snags and talks. QC: fixes to check and hold points.
// H&S: permits, incidents and overdue checks. Managers: open issues by subcontractor and zone, overdue items, trends.
import { useState } from "react";
import { auditRating, checkDueState, checkType, itpStatus, livePermits, locationPath, permitState } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { useTeam } from "@/lib/team";
import { useQuality } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";
import { Empty, IssueCard, Pill, ScanButton, today, useNow } from "./common";
import { ReportIncidentForm } from "./forms";
import { readiness } from "./qc";
import { PermitCard } from "./safety";
import { Bars, isMine, zoneOf } from "./tabs";

type Go = (tab: string) => void;
export type HubSection = "qc" | "hs";

/** The first tab of a site's QC or H&S section, shaped to who is looking. */
export function Overview({ v, siteId, go, section }: { v: HubViewer; siteId: string; go: Go; section: HubSection }) {
  if (v.lens === "operative") return <OperativeHome v={v} siteId={siteId} go={go} section={section} />;
  const home = section === "qc" ? <QcHome v={v} siteId={siteId} go={go} /> : <HsHome v={v} siteId={siteId} go={go} />;
  if (v.lens !== "manager") return home;
  return <div className="space-y-4"><Breakdown siteId={siteId} category={section === "qc" ? "quality" : "safety"} />{home}</div>;
}

/** For managers: what's open in this section, by subcontractor and by zone, and the trend. */
function Breakdown({ siteId, category }: { siteId: string; category: "quality" | "safety" }) {
  const q = useQuality();
  const t = useTeam();
  const open = t.issues.filter((i) => i.siteId === siteId && (i.category ?? "quality") === category && i.state !== "closed");
  const count = (key: (i: (typeof open)[number]) => string) => [...open.reduce((m, i) => m.set(key(i), (m.get(key(i)) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const label = category === "quality" ? "snags" : "safety issues";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Section title={`Open ${label} by subcontractor`}><Bars rows={count((i) => i.company)} /></Section>
      <Section title={`Open ${label} by zone`}><Bars rows={count((i) => zoneOf(q.locations, i.locationId))} /></Section>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="card p-4"><div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-bold">{title}</h2>{action}</div>{children}</section>;
}

const More = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <button className="text-sm font-semibold underline" onClick={onClick}>{children}</button>;

function OperativeHome({ v, siteId, go, section }: { v: HubViewer; siteId: string; go: Go; section: HubSection }) {
  const q = useQuality();
  const t = useTeam();
  const now = useNow();
  const [reporting, setReporting] = useState(false);
  const category = section === "qc" ? "quality" : "safety";
  const mine = t.issues.filter((i) => i.siteId === siteId && (i.category ?? "quality") === category && isMine(i, v));
  const todo = mine.filter((i) => i.state === "open").sort((a, b) => a.due.localeCompare(b.due));
  const waiting = mine.filter((i) => i.state === "fixed");
  const talks = t.talks.filter((x) => x.siteIds.includes(siteId) && !(q.talkSigns[x.id] ?? []).includes(v.name));
  const live = livePermits(q.permits.filter((p) => p.siteId === siteId), now).filter((p) => permitState(p, now) !== "expired");
  const snags = (
    <Section title={section === "qc" ? "Your snags to fix" : "Safety issues for you to fix"} action={<More onClick={() => go("snags")}>See all</More>}>
      <ul className="space-y-2">{todo.map((i) => <IssueCard key={i.id} i={i} v={v} locations={q.locations} canVerify={false} />)}{!todo.length && <Empty>Nothing assigned to you. Nice work.</Empty>}</ul>
    </Section>
  );
  if (section === "qc") return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="To fix" value={todo.length} tone={todo.some((i) => i.due < today()) ? "bad" : todo.length ? "warn" : "good"} />
        <Stat label="Waiting for check" value={waiting.length} />
      </div>
      <div className="flex flex-wrap gap-2"><ScanButton /></div>
      {snags}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Talks to sign" value={talks.length} tone={talks.length ? "warn" : "good"} />
        <Stat label="Live permits" value={live.length} />
        <Stat label="Safety issues to fix" value={todo.length} tone={todo.length ? "warn" : "good"} />
      </div>
      <div className="flex flex-wrap gap-2"><button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => setReporting(!reporting)}>⚠️ Report a near miss</button><ScanButton className="btn-ghost" /></div>
      {reporting && <ReportIncidentForm v={v} siteId={siteId} onDone={() => setReporting(false)} />}
      {talks.length > 0 && <Section title="Toolbox talks to sign" action={<More onClick={() => go("talks")}>Read and sign</More>}><ul className="text-sm">{talks.map((x) => <li key={x.id}>🗣️ {x.topic} <span className="text-slate-500">· from {x.by}</span></li>)}</ul></Section>}
      <Section title="Live permits on site today"><p className="mb-2 text-xs text-slate-500">So you know where hot works, isolations and lifts are happening.</p><ul className="space-y-2">{live.map((p) => <PermitCard key={p.id} p={p} v={v} />)}{!live.length && <Empty>No live permits.</Empty>}</ul></Section>
      {todo.length > 0 && snags}
    </div>
  );
}

function holdPointsWaiting(q: ReturnType<typeof useQuality>, siteId: string) {
  return q.itps.filter((p) => p.siteId === siteId).flatMap((p) => p.locationIds.flatMap((l) => {
    const rows = itpStatus(p.steps, q.signoffs.filter((s) => s.itpId === p.id), l);
    const firstOpen = rows.find((r) => r.state !== "accepted");
    return firstOpen && firstOpen.step.kind === "hold" ? [{ p, l, step: firstOpen.step, state: firstOpen.state }] : [];
  }));
}

function QcHome({ v, siteId, go }: { v: HubViewer; siteId: string; go: Go }) {
  const q = useQuality();
  const t = useTeam();
  const issues = t.issues.filter((i) => i.siteId === siteId && (i.category ?? "quality") === "quality");
  const toCheck = issues.filter((i) => i.state === "fixed");
  const holds = holdPointsWaiting(q, siteId);
  const levels = [...new Set(q.itps.filter((x) => x.siteId === siteId).flatMap((x) => x.locationIds))];
  const ready = levels.map((l) => ({ l, r: readiness(q, t.issues, l) }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Fixes to check" value={toCheck.length} tone={toCheck.length ? "warn" : "good"} />
        <Stat label="Hold points next up" value={holds.length} />
        <Stat label="Open quality snags" value={issues.filter((i) => i.state === "open").length} />
        <Stat label="Areas ready to hand over" value={`${ready.filter((x) => x.r.ready).length}/${levels.length}`} />
      </div>
      <div className="flex flex-wrap gap-2"><ScanButton /><button className="btn-ghost" onClick={() => go("itp")}>Inspection and test plans</button></div>
      <Section title="Fixes waiting for you to check" action={<More onClick={() => go("snags")}>All snags</More>}>
        <ul className="space-y-2">{toCheck.map((i) => <IssueCard key={i.id} i={i} v={v} locations={q.locations} canVerify showFix={false} />)}{!toCheck.length && <Empty>No fixes waiting.</Empty>}</ul>
      </Section>
      <Section title="Hold points next up" action={<More onClick={() => go("itp")}>Sign off</More>}>
        <ul className="space-y-1.5 text-sm">{holds.map(({ p, l, step, state }) => <li key={p.id + l} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><span><b>{q.locations.find((x) => x.id === l)?.name}</b> · {p.name}: {step.text}</span>{state === "rejected" ? <Pill tone="bad">Rejected, re-inspect</Pill> : <Pill tone="warn">Waiting</Pill>}</li>)}{!holds.length && <Empty>No hold points waiting.</Empty>}</ul>
      </Section>
      <Section title="Handover readiness" action={<More onClick={() => go("handover")}>Handover packs</More>}>
        <ul className="grid gap-2 sm:grid-cols-4">{ready.map(({ l, r }) => <li key={l} className="rounded-xl border border-slate-200 p-3 text-sm"><b>{q.locations.find((x) => x.id === l)?.name}</b><div className="text-2xl font-bold">{r.percent}%</div><div className="text-xs text-slate-500">{r.ready ? "Ready" : r.blockers[0]}</div></li>)}</ul>
      </Section>
    </div>
  );
}

function overdueChecks(q: ReturnType<typeof useQuality>, siteId: string, now: Date) {
  return q.assets.filter((a) => a.siteId === siteId).map((a) => {
    const t = checkType(a.typeId)!;
    const last = q.checks.filter((c) => c.assetId === a.id).sort((x, y) => y.at.localeCompare(x.at))[0];
    return { a, t, last, due: last?.result === "fail" ? { state: "expired" as const, days: 0, due: null } : checkDueState(last?.at ?? null, t.intervalDays, now) };
  }).filter((x) => x.due.state !== "ok");
}

function HsHome({ v, siteId, go }: { v: HubViewer; siteId: string; go: Go }) {
  const q = useQuality();
  const t = useTeam();
  const now = useNow();
  const live = livePermits(q.permits.filter((p) => p.siteId === siteId), now);
  const toClose = live.filter((p) => ["expired", "ending"].includes(permitState(p, now)));
  const incidents = q.incidents.filter((i) => i.siteId === siteId && i.status !== "closed");
  const checks = overdueChecks(q, siteId, now);
  const safety = t.issues.filter((i) => i.siteId === siteId && i.category === "safety" && i.state !== "closed");
  const audit = q.audits.filter((a) => a.siteId === siteId && a.templateId === "hs-monthly").sort((a, b) => b.at.localeCompare(a.at))[0];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Live permits" value={live.length} sub={toClose.length ? `${toClose.length} to close out` : undefined} tone={toClose.length ? "warn" : "default"} />
        <Stat label="Open incidents" value={incidents.length} tone={incidents.length ? "warn" : "good"} />
        <Stat label="Checks due or overdue" value={checks.length} tone={checks.some((c) => c.due.state === "expired") ? "bad" : checks.length ? "warn" : "good"} />
        <Stat label="Safety issues open" value={safety.length} tone={safety.length ? "bad" : "good"} />
        <Stat label="Last H&S audit" value={audit ? `${audit.score}%` : "–"} sub={audit ? auditRating(audit.score).label : undefined} />
      </div>
      <div className="flex flex-wrap gap-2"><button className="btn-brand" onClick={() => go("permits")}>+ Issue a permit</button><ScanButton className="btn-ghost" /><button className="btn-ghost" onClick={() => go("audits")}>Start an audit</button></div>
      {toClose.length > 0 && <Section title="Permits to close out or extend" action={<More onClick={() => go("permits")}>All permits</More>}><ul className="space-y-2">{toClose.map((p) => <PermitCard key={p.id} p={p} v={v} />)}</ul></Section>}
      <Section title="Checks due" action={<More onClick={() => go("equipment")}>Equipment</More>}>
        <ul className="space-y-1.5 text-sm">{checks.map(({ a, t, due }) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><span>{t.icon} <b>{a.name}</b> <span className="text-xs text-slate-500">· {t.name} · {a.owner.replace(" (demo)", "")}</span></span><Pill tone={due.state === "expiring" ? "warn" : "bad"}>{due.state === "missing" ? "Never checked" : due.state === "expired" ? `Overdue${due.days ? ` ${-due.days}d` : ""}` : due.days === 0 ? "Due today" : `Due in ${due.days}d`}</Pill></li>)}{!checks.length && <Empty>Everything in date.</Empty>}</ul>
      </Section>
      <Section title="Open incidents" action={<More onClick={() => go("incidents")}>Investigate</More>}>
        <ul className="space-y-1.5 text-sm">{incidents.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"><span><b>{i.title}</b> <span className="text-xs text-slate-500">· {locationPath(q.locations, i.locationId)}</span></span><span className="text-xs">{i.actions.filter((a) => !a.done).length} action(s) open</span></li>)}{!incidents.length && <Empty>No open incidents.</Empty>}</ul>
      </Section>
      <Section title="Safety issues open" action={<More onClick={() => go("snags")}>All issues</More>}>
        <ul className="space-y-2">{safety.slice(0, 5).map((i) => <IssueCard key={i.id} i={i} v={v} locations={q.locations} canVerify showFix={false} />)}{!safety.length && <Empty>None open.</Empty>}</ul>
      </Section>
    </div>
  );
}
