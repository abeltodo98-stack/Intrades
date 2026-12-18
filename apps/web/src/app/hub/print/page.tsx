"use client";
// Printable pages: a sheet of location QR codes, the weekly client report, and an area's handover pack.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { INCIDENT_KINDS, itpStatus, locationAndChildren, locationPath, qrUrl, weekOf } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { QrImage, day, time, today } from "@/components/hub/common";
import { readiness } from "@/components/hub/qc";
import { Bars, TrendChart, useWeekly } from "@/components/hub/tabs";
import { useFirm } from "@/lib/firm";
import { useTeam } from "@/lib/team";
import { linkTeamIssues, useQuality } from "@/lib/quality";

export default function PrintPage() {
  return <RequireAccount><NavBar /><Suspense fallback={null}><Doc /></Suspense></RequireAccount>;
}

function Doc() {
  const p = useSearchParams();
  const q = useQuality();
  const t = useTeam();
  const f = useFirm();
  useEffect(() => { if (t.hydrated) linkTeamIssues(t); }, [t]);
  if (!q.hydrated || !t.hydrated || !f.hydrated) return null;
  const doc = p.get("doc");
  return (
    <main className="mx-auto w-full max-w-4xl p-4 print:max-w-none print:p-0">
      <div className="print:hidden mb-4 flex items-center justify-between gap-2">
        <button className="text-sm underline" onClick={() => history.back()}>← Back</button>
        <button className="btn-brand" onClick={() => window.print()}>🖨️ Print or save as PDF</button>
      </div>
      {doc === "qr" && <QrSheet siteId={p.get("site") ?? "st0"} />}
      {doc === "report" && <Report siteId={p.get("site") ?? "st0"} week={p.get("week") ?? weekOf(today()).from} />}
      {doc === "handover" && <Handover locationId={p.get("loc") ?? ""} />}
    </main>
  );
}

function QrSheet({ siteId }: { siteId: string }) {
  const q = useQuality();
  const f = useFirm();
  const site = f.sites.find((s) => s.id === siteId);
  const origin = window.location.origin;
  const locs = q.locations.filter((l) => l.siteId === siteId);
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold print:hidden">QR codes for {site?.name}</h1>
      <p className="mb-4 text-sm text-slate-600 print:hidden">Print on weatherproof label sheets and fix one at the entrance to each level, zone and room. {locs.length} codes.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-2">
        {locs.map((l) => (
          <div key={l.id} className="flex break-inside-avoid flex-col items-center rounded-xl border-2 border-slate-900 bg-white p-3 text-center">
            <div className="flex w-full items-center justify-between text-[10px] font-bold uppercase tracking-wide"><span>Intrades</span><span className="text-slate-500">{site?.name}</span></div>
            <QrImage text={qrUrl(origin, l.id)} size={150} className="my-2" />
            <b className="leading-tight">{l.name}</b>
            <span className="text-[11px] text-slate-500">{locationPath(q.locations, l.id)}</span>
            <span className="mt-1 text-[10px] text-slate-600">Scan to raise a snag, report a near miss or see what&apos;s open here</span>
            <code className="mt-1 text-[10px] text-slate-400">{l.id}</code>
          </div>
        ))}
      </div>
    </div>
  );
}

function Report({ siteId, week }: { siteId: string; week: string }) {
  const f = useFirm();
  const q = useQuality();
  const r = useWeekly(siteId, week);
  const site = f.sites.find((s) => s.id === siteId);
  const s = r.stats;
  const high = r.open.filter((i) => i.severity === "high");
  const rows: [string, string | number][] = [["Snags raised", s.raised], ["Snags closed", s.closed], ["Open at week end", s.openAtEnd], ["High risk still open", s.highOpen], ["Near misses and unsafe conditions reported", s.nearMisses], ["Accidents", s.accidents], ["First aid cases", s.firstAid], ["Permits to work issued", s.permits], ["Inspections done", s.inspections], ["Average audit score", s.auditAvg != null ? `${s.auditAvg}%` : "No audit this week"], ["Toolbox talks signed", s.talkReadRate != null ? `${s.talkReadRate}%` : "No talk this week"]];
  return (
    <article className="space-y-5 bg-white p-6 print:p-0">
      <header className="flex items-start justify-between border-b-4 border-amber-400 pb-3">
        <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Weekly quality and safety report</p><h1 className="text-2xl font-bold">{site?.name}</h1><p className="text-sm text-slate-600">For {site?.client} · week of {day(r.w.from)} to {day(r.w.to)}</p></div>
        <div className="text-right text-xs text-slate-500">Created {day(new Date().toISOString())} {time(new Date().toISOString())}<br />by Intrades</div>
      </header>
      <section><h2 className="mb-2 font-bold">This week in numbers</h2>
        <table className="w-full text-sm"><tbody className="divide-y divide-slate-100">{rows.map(([k, val]) => <tr key={k}><td className="py-1.5">{k}</td><td className="py-1.5 text-right font-semibold tabular-nums">{val}</td></tr>)}</tbody></table></section>
      <div className="grid gap-5 sm:grid-cols-2 print:grid-cols-2">
        <section className="break-inside-avoid"><h2 className="mb-2 font-bold">Snags over 6 weeks</h2><TrendChart trend={r.trend} /></section>
        <section className="break-inside-avoid"><h2 className="mb-2 font-bold">Open by subcontractor</h2><Bars rows={r.byCo} /></section>
      </div>
      <section className="break-inside-avoid"><h2 className="mb-2 font-bold">High risk items still open</h2>
        {high.length ? <ul className="list-disc pl-5 text-sm">{high.map((i) => <li key={i.id}>{i.title} · {i.locationId ? locationPath(q.locations, i.locationId) : i.location} · {i.company.replace(" (demo)", "")} · due {day(i.due)}</li>)}</ul> : <p className="text-sm">None.</p>}</section>
      <section className="break-inside-avoid"><h2 className="mb-2 font-bold">Incidents this week</h2>
        {r.incidents.length ? <ul className="list-disc pl-5 text-sm">{r.incidents.map((i) => <li key={i.id}>{INCIDENT_KINDS.find((k) => k.id === i.kind)?.label}: {i.title} ({day(i.at)}) · {i.status}{i.rootCause ? ` · cause: ${i.rootCause}` : ""}</li>)}</ul> : <p className="text-sm">None reported.</p>}</section>
      <footer className="border-t border-slate-200 pt-3 text-xs text-slate-500">Every figure links back to a dated, photographed record in the Intrades audit trail.</footer>
    </article>
  );
}

function Handover({ locationId }: { locationId: string }) {
  const q = useQuality();
  const t = useTeam();
  const f = useFirm();
  const loc = q.locations.find((l) => l.id === locationId);
  if (!loc) return <p>Location not found.</p>;
  const site = f.sites.find((s) => s.id === loc.siteId);
  const r = readiness(q, t.issues, locationId);
  const inside = new Set(locationAndChildren(q.locations, locationId));
  const snags = t.issues.filter((i) => i.locationId && inside.has(i.locationId));
  return (
    <article className="space-y-5 bg-white p-6 print:p-0">
      <header className="flex items-start justify-between border-b-4 border-amber-400 pb-3">
        <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Handover pack</p><h1 className="text-2xl font-bold">{locationPath(q.locations, locationId)}</h1><p className="text-sm text-slate-600">{site?.name} · for {site?.client}</p></div>
        <div className="text-right"><div className={`text-3xl font-bold ${r.ready ? "text-green-700" : "text-amber-700"}`}>{r.percent}%</div><div className="text-xs">{r.ready ? "Ready to hand over" : "Not ready yet"}</div></div>
      </header>
      {!r.ready && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Outstanding: {r.blockers.join(", ")}.</p>}
      {r.itps.map((p) => (
        <section key={p.id} className="break-inside-avoid">
          <h2 className="font-bold">{p.name} <span className="text-sm font-normal text-slate-500">· {p.company}</span></h2>
          <table className="mt-1 w-full text-sm"><tbody className="divide-y divide-slate-100">{itpStatus(p.steps, q.signoffs.filter((s) => s.itpId === p.id), locationId).map(({ step, state, last }) => (
            <tr key={step.id}><td className="py-1">{step.kind === "hold" ? "⛔" : step.kind === "witness" ? "👁" : "📄"} {step.text}</td><td className="py-1 text-right">{state === "accepted" ? `✓ ${last?.by}, ${day(last!.at)}` : state === "rejected" ? "✗ Rejected" : "Not signed"}</td></tr>
          ))}</tbody></table>
          <ul className="mt-1 text-sm">{p.certs.map((c) => { const got = q.certs.find((x) => x.itpId === p.id && x.locationId === locationId && x.name === c); return <li key={c}>{got ? "📎" : "⬜"} {c}{got ? ` · received ${day(got.at)}` : " · missing"}</li>; })}</ul>
        </section>
      ))}
      <section className="break-inside-avoid"><h2 className="font-bold">Snags in this area ({snags.length})</h2>
        <table className="mt-1 w-full text-sm"><tbody className="divide-y divide-slate-100">{snags.map((i) => (
          <tr key={i.id}><td className="py-1">{i.title}<div className="text-xs text-slate-500">{locationPath(q.locations, i.locationId)} · {i.company.replace(" (demo)", "")}</div></td><td className="py-1 text-right text-xs">{i.state === "closed" ? `Closed ${i.closedAt ? day(i.closedAt) : ""}` : i.state === "fixed" ? "Fixed, awaiting check" : "Open"}</td>{(i.fixPhoto || i.photo) && <td className="w-14"><img src={(i.fixPhoto || i.photo)!} alt="" className="h-12 w-12 rounded object-cover" /></td>}</tr>
        ))}</tbody></table></section>
      <footer className="grid grid-cols-2 gap-8 border-t border-slate-200 pt-6 text-sm"><div>Handed over by<div className="mt-8 border-b border-slate-400" /></div><div>Accepted by (client)<div className="mt-8 border-b border-slate-400" /></div></footer>
    </article>
  );
}
