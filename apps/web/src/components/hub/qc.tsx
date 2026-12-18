"use client";
// QC: inspection and test plans (ITPs) with hold points per location, certificates, and handover packs.
import Link from "next/link";
import { useState } from "react";
import { canCloseUp, handoverReadiness, itpProgress, itpStatus, locationAndChildren, locationAndParents, locationPath, type ItpPointKind } from "@intrades/shared";
import { PhotoInput } from "@/components/PhotoInput";
import { newId } from "@/lib/firm";
import { useTeam } from "@/lib/team";
import { logEvent, updateQuality, useQuality, type Itp, type QualityState } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";
import { Empty, Pill, Trail, day } from "./common";

const KIND: Record<ItpPointKind, { label: string; tone: string; hint: string }> = {
  hold: { label: "Hold point", tone: "bad", hint: "Work stops until QC signs" },
  witness: { label: "Witness", tone: "warn", hint: "QC is told and may attend" },
  review: { label: "Review", tone: "muted", hint: "Paperwork checked" },
};

/** ITPs that cover a location: those issued for it or for a place above it (a level covers its rooms). */
export function itpsFor(q: QualityState, locationId: string): { itp: Itp; at: string }[] {
  const up = locationAndParents(q.locations, locationId);
  return q.itps.flatMap((itp) => { const at = up.find((id) => itp.locationIds.includes(id)); return at ? [{ itp, at }] : []; });
}

export function canSign(v: HubViewer) {
  return v.lens === "qc" || v.lens === "manager";
}

/** The ITP steps for one place, with sign-off buttons for QC. */
export function ItpChecklist({ itp, locationId, v, compact = false }: { itp: Itp; locationId: string; v: HubViewer; compact?: boolean }) {
  const q = useQuality();
  const [signing, setSigning] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const rows = itpStatus(itp.steps, q.signoffs.filter((s) => s.itpId === itp.id), locationId);
  const prog = itpProgress(itp.steps, q.signoffs.filter((s) => s.itpId === itp.id), locationId);
  const close = canCloseUp(itp.steps, q.signoffs.filter((s) => s.itpId === itp.id), locationId);
  const place = locationPath(q.locations, locationId);
  const sign = (stepId: string, result: "accepted" | "rejected") => {
    const step = itp.steps.find((s) => s.id === stepId)!;
    updateQuality((s) => ({ ...s, signoffs: [...s.signoffs, { id: newId(), itpId: itp.id, stepId, locationId, by: v.name, at: new Date().toISOString(), result, note: note.trim(), photo }] }));
    logEvent({ by: v.name, siteId: itp.siteId, locationId, ref: itp.id, area: "itp", text: `${result === "accepted" ? "Accepted" : "Rejected"} ${KIND[step.kind].label.toLowerCase()}: ${step.text} (${itp.name}, ${place})${note.trim() ? `. ${note.trim()}` : ""}`, photo });
    setSigning(null); setNote(""); setPhoto(null);
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><b>{itp.name}</b> <span className="text-xs text-slate-500">· {itp.company}{compact ? "" : ` · ${place}`}</span></div>
        <div className="flex items-center gap-2"><span className="text-xs text-slate-500">{prog.done}/{prog.total}</span>{close.ok ? <Pill tone="good">OK to close up</Pill> : <Pill tone="bad">Don&apos;t close up</Pill>}</div>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-green-500" style={{ width: `${prog.percent}%` }} /></div>
      <ol className="mt-2 space-y-1.5 text-sm">
        {rows.map(({ step, state, last }) => (
          <li key={step.id} className="rounded-lg bg-slate-50 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0"><Pill tone={KIND[step.kind].tone}>{KIND[step.kind].label}</Pill> {step.text}{step.by === "client" && <span className="text-xs text-slate-500"> (client)</span>}</span>
              <span className="flex items-center gap-2">
                {state === "accepted" && <Pill tone="good">✓ {last?.by.split(" ")[0]} {last && day(last.at)}</Pill>}
                {state === "rejected" && <Pill tone="bad">✗ Rejected {last && day(last.at)}</Pill>}
                {state === "pending" && <Pill>Waiting</Pill>}
                {canSign(v) && state !== "accepted" && signing !== step.id && <button className="text-xs font-semibold underline" onClick={() => setSigning(step.id)}>Sign</button>}
              </span>
            </div>
            {last?.note && <p className="mt-1 text-xs text-slate-600">“{last.note}”</p>}
            {signing === step.id && (
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_140px]">
                <div className="space-y-2"><input className="input" placeholder="Note (what you checked, or why it's rejected)" value={note} onChange={(e) => setNote(e.target.value)} />
                  <div className="flex gap-2"><button className="btn flex-1 bg-green-600 text-white" onClick={() => sign(step.id, "accepted")}>Accept</button><button className="btn flex-1 bg-red-600 text-white" onClick={() => sign(step.id, "rejected")}>Reject</button><button className="btn-ghost" onClick={() => setSigning(null)}>Cancel</button></div></div>
                <PhotoInput label="Evidence photo" capture="environment" value={photo} onChange={setPhoto} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {!close.ok && close.blockedBy && <p className="mt-2 text-xs text-red-700">Held at: {close.blockedBy.text}</p>}
    </div>
  );
}

export function QcTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const itps = q.itps.filter((x) => x.siteId === siteId);
  const [itpId, setItpId] = useState(itps[0]?.id ?? "");
  const [loc, setLoc] = useState<string | null>(null);
  const itp = itps.find((x) => x.id === itpId);
  if (!itps.length) return <Empty>No inspection and test plans on this site yet.</Empty>;
  const holdsWaiting = itps.flatMap((p) => p.locationIds.flatMap((l) => itpStatus(p.steps, q.signoffs.filter((s) => s.itpId === p.id), l).filter((r) => r.step.kind === "hold" && r.state !== "accepted").map((r) => ({ p, l, r }))));
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900 p-4 text-sm text-slate-200"><b className="text-white">{holdsWaiting.length} hold points waiting.</b> Areas can&apos;t be boarded, screeded or covered until QC signs the hold point. Subcontractors see this on the location&apos;s QR page too.</div>
      <div className="flex flex-wrap gap-1">{itps.map((x) => <button key={x.id} onClick={() => { setItpId(x.id); setLoc(null); }} className={`rounded-full px-3 py-1 text-sm ${x.id === itpId ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{x.name}</button>)}</div>
      {itp && (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-4">
            {itp.locationIds.map((l) => {
              const p = itpProgress(itp.steps, q.signoffs.filter((s) => s.itpId === itp.id), l);
              const c = canCloseUp(itp.steps, q.signoffs.filter((s) => s.itpId === itp.id), l);
              return (
                <button key={l} onClick={() => setLoc(l)} className={`rounded-xl border p-3 text-left text-sm ${loc === l ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white"}`}>
                  <b>{q.locations.find((x) => x.id === l)?.name}</b>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-green-500" style={{ width: `${p.percent}%` }} /></div>
                  <div className="mt-1 text-xs">{p.done}/{p.total} signed · {c.ok ? <span className="text-green-700">OK to close up</span> : <span className="text-red-700">held</span>}</div>
                </button>
              );
            })}
          </div>
          {loc ? <ItpChecklist itp={itp} locationId={loc} v={v} /> : <p className="text-sm text-slate-500">Pick a level to sign its steps.</p>}
        </div>
      )}
      <ItpLog siteId={siteId} />
    </div>
  );
}

function ItpLog({ siteId }: { siteId: string }) {
  const q = useQuality();
  const list = q.events.filter((e) => e.siteId === siteId && e.area === "itp").sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  if (!list.length) return null;
  return <div><b className="text-sm">Recent sign-offs</b><Trail items={list} /></div>;
}

/** Handover: per level, how ready it is (ITPs signed, snags closed, certificates in) and a printable pack. */
export function HandoverTab({ v, siteId }: { v: HubViewer; siteId: string }) {
  const q = useQuality();
  const t = useTeam();
  const levels = [...new Set(q.itps.filter((x) => x.siteId === siteId).flatMap((x) => x.locationIds))];
  if (!levels.length) return <Empty>No areas set up for handover on this site yet.</Empty>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">An area is ready to hand over when every ITP step is signed, every snag in it is closed and every certificate is in. The pack collects all of it, with photos and who signed what.</p>
      {levels.map((l) => {
        const r = readiness(q, t.issues, l);
        return (
          <div key={l} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b>{locationPath(q.locations, l)}</b><div className="text-xs text-slate-500">{r.itpAccepted}/{r.itpTotal} ITP steps · {r.certsReceived}/{r.certsNeeded} certificates · {r.openSnags} open snags</div></div>
              <div className="flex items-center gap-3"><span className={`text-2xl font-bold ${r.ready ? "text-green-700" : ""}`}>{r.percent}%</span>
                <Link className="btn-ghost text-sm" href={`/hub/print?doc=handover&loc=${l}`}>📄 Handover pack</Link></div>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${r.ready ? "bg-green-500" : "bg-amber-400"}`} style={{ width: `${r.percent}%` }} /></div>
            {r.blockers.length > 0 ? <ul className="mt-2 flex flex-wrap gap-1.5">{r.blockers.map((b) => <li key={b}><Pill tone="warn">{b}</Pill></li>)}</ul> : <p className="mt-2 text-sm text-green-700">✓ Ready to hand over.</p>}
            <Certs siteId={siteId} locationId={l} v={v} />
          </div>
        );
      })}
    </div>
  );
}

export function readiness(q: QualityState, issues: { locationId?: string; state: string }[], l: string) {
  const inside = new Set(locationAndChildren(q.locations, l));
  const its = q.itps.filter((x) => x.locationIds.includes(l));
  let itpAccepted = 0, itpTotal = 0, holdPointsOpen = 0, certsNeeded = 0, certsReceived = 0;
  for (const p of its) {
    const rows = itpStatus(p.steps, q.signoffs.filter((s) => s.itpId === p.id), l);
    itpTotal += rows.length;
    itpAccepted += rows.filter((r) => r.state === "accepted").length;
    holdPointsOpen += rows.filter((r) => r.step.kind === "hold" && r.state !== "accepted").length;
    certsNeeded += p.certs.length;
    certsReceived += p.certs.filter((c) => q.certs.some((x) => x.itpId === p.id && x.locationId === l && x.name === c)).length;
  }
  const openSnags = issues.filter((i) => i.locationId && inside.has(i.locationId) && i.state !== "closed").length;
  return { ...handoverReadiness({ openSnags, itpAccepted, itpTotal, holdPointsOpen, certsReceived, certsNeeded }), openSnags, itpAccepted, itpTotal, holdPointsOpen, certsReceived, certsNeeded, itps: its };
}

function Certs({ siteId, locationId, v }: { siteId: string; locationId: string; v: HubViewer }) {
  const q = useQuality();
  const its = q.itps.filter((x) => x.locationIds.includes(locationId));
  const missing = its.flatMap((p) => p.certs.filter((c) => !q.certs.some((x) => x.itpId === p.id && x.locationId === locationId && x.name === c)).map((c) => ({ p, c })));
  if (!missing.length) return null;
  return (
    <ul className="mt-2 space-y-1 text-sm">
      {missing.map(({ p, c }) => (
        <li key={p.id + c} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
          <span>📎 {c} <span className="text-xs text-slate-500">· {p.company}</span></span>
          <button className="text-xs font-semibold underline" onClick={() => {
            updateQuality((s) => ({ ...s, certs: [...s.certs, { id: newId(), itpId: p.id, locationId, name: c, at: new Date().toISOString(), by: v.name }] }));
            logEvent({ by: v.name, siteId, locationId, ref: p.id, area: "itp", text: `Certificate received: ${c} (${p.company})` });
          }}>Mark received (demo upload)</button>
        </li>
      ))}
    </ul>
  );
}
