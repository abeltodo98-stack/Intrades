"use client";
// What opens when someone scans a location's QR code: everything about that spot, and buttons to act on it.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { checkDueState, checkType, livePermits, locationAndChildren, locationAndParents, locationPath, qrUrl } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DuePill, Empty, IssueCard, OfflineBanner, Pill, QrImage, Trail, useNow } from "@/components/hub/common";
import { RaiseSnagForm, RecordCheck, ReportIncidentForm } from "@/components/hub/forms";
import { ItpChecklist, itpsFor } from "@/components/hub/qc";
import { PermitCard } from "@/components/hub/safety";
import { canVerify } from "@/components/hub/tabs";
import { useFirm } from "@/lib/firm";
import { useTeam } from "@/lib/team";
import { linkTeamIssues, useQuality } from "@/lib/quality";
import { LENS_LABEL, rememberedHubAs, useHubViewer } from "@/lib/hubViewer";

export default function LocationPage() {
  return <RequireAccount><NavBar /><Location /></RequireAccount>;
}

const noop = () => () => {};

function Location() {
  const { id } = useParams<{ id: string }>();
  const remembered = useSyncExternalStore(noop, () => sessionStorage.getItem("intrades-hub-as") ?? "", () => "");
  const as = remembered ? rememberedHubAs() : { asId: null, lens: null };
  const v = useHubViewer(as.asId, as.lens);
  const q = useQuality();
  const t = useTeam();
  const f = useFirm();
  const now = useNow();
  const [mode, setMode] = useState<"" | "snag" | "safety" | "incident">("");
  const [checking, setChecking] = useState<string | null>(null);
  useEffect(() => { if (t.hydrated) linkTeamIssues(t); }, [t]);
  if (!v || !q.hydrated || !t.hydrated) return null;
  const loc = q.locations.find((l) => l.id === id);
  if (!loc) return <main className="p-8 text-center text-slate-600">This QR code isn&apos;t linked to a location. <Link href="/hub" className="underline">Back to your site</Link></main>;
  const site = f.sites.find((s) => s.id === loc.siteId);
  const inside = new Set(locationAndChildren(q.locations, id));
  const up = locationAndParents(q.locations, id);
  const issues = t.issues.filter((i) => i.locationId && inside.has(i.locationId));
  const open = issues.filter((i) => i.state !== "closed").sort((a, b) => a.state.localeCompare(b.state) || a.due.localeCompare(b.due));
  const permits = livePermits(q.permits.filter((p) => inside.has(p.locationId) || up.includes(p.locationId)), now);
  const itps = itpsFor(q, id);
  const assets = q.assets.filter((a) => inside.has(a.locationId));
  const kids = q.locations.filter((l) => l.parentId === id);
  const parent = loc.parentId ? q.locations.find((l) => l.id === loc.parentId) : null;
  const trail = [
    ...issues.flatMap((i) => i.history.map((h) => ({ ...h, text: `${h.text}: ${i.title}` }))),
    ...q.events.filter((e) => e.locationId && inside.has(e.locationId) && e.area !== "snag"),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 pb-24">
      <header className="card flex items-center gap-4 bg-[#0b1220] p-4 text-white">
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-amber-300">📍 {site?.name}</p>
          <h1 className="text-xl font-bold">{loc.name}</h1>
          <p className="text-sm text-slate-300">{locationPath(q.locations, id)}</p>
          {parent && <Link href={`/q/${parent.id}`} className="mt-1 inline-block text-xs text-slate-400 underline">↑ {parent.name}</Link>}
        </div>
        <div className="rounded-lg bg-white p-1"><QrImage text={qrUrl(origin, id)} size={72} /></div>
      </header>
      <p className="text-xs text-slate-500">Signed in as <b>{v.name}</b> ({LENS_LABEL[v.lens]}). <Link className="underline" href={`/my-sites/${loc.siteId}/qc`}>Site QC</Link> · <Link className="underline" href={`/my-sites/${loc.siteId}/hs`}>Site H&amp;S</Link></p>
      <OfflineBanner />

      <div className="grid grid-cols-3 gap-2">
        <button className="btn-brand flex-col py-3 text-sm" onClick={() => setMode(mode === "snag" ? "" : "snag")}>🔧<span>Raise a snag</span></button>
        <button className="btn flex-col bg-amber-500 py-3 text-sm text-slate-900 hover:bg-amber-400" onClick={() => setMode(mode === "safety" ? "" : "safety")}>⚠️<span>Safety issue</span></button>
        <button className="btn flex-col bg-red-600 py-3 text-sm text-white hover:bg-red-700" onClick={() => setMode(mode === "incident" ? "" : "incident")}>🚨<span>Near miss</span></button>
      </div>
      {mode === "snag" && <RaiseSnagForm v={v} siteId={loc.siteId} locationId={id} onDone={() => setMode("")} />}
      {mode === "safety" && <RaiseSnagForm v={v} siteId={loc.siteId} locationId={id} category="safety" onDone={() => setMode("")} />}
      {mode === "incident" && <ReportIncidentForm v={v} siteId={loc.siteId} locationId={id} onDone={() => setMode("")} />}

      {permits.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">🚧 Live permits here</h2>
          <ul className="space-y-2">{permits.map((p) => <PermitCard key={p.id} p={p} v={v} />)}</ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-bold">Open snags and issues here <span className="font-normal text-slate-500">({open.length})</span></h2>
        <ul className="space-y-2">{open.map((i) => <IssueCard key={i.id} i={i} v={v} locations={q.locations} canVerify={canVerify(v)} />)}{!open.length && <Empty>Nothing open here.</Empty>}</ul>
      </section>

      {itps.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">Inspection and test plans</h2>
          <p className="text-xs text-slate-500">Hold points must be signed by QC before this area is closed up.</p>
          {itps.map(({ itp, at }) => <ItpChecklist key={itp.id} itp={itp} locationId={at} v={v} compact />)}
        </section>
      )}

      {assets.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">Equipment and fire points here</h2>
          <ul className="space-y-2">{assets.map((a) => {
            const ct = checkType(a.typeId)!;
            const last = q.checks.filter((c) => c.assetId === a.id).sort((x, y) => y.at.localeCompare(x.at))[0];
            const due = checkDueState(last?.at ?? null, ct.intervalDays, now);
            return (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                <div className="flex items-start justify-between gap-2"><span>{ct.icon} <b>{a.name}</b><span className="block text-xs text-slate-500">{ct.name} · {a.ref}</span></span>
                  <span className="flex flex-col items-end gap-1">{last?.result === "fail" ? <Pill tone="bad">Out of use</Pill> : <DuePill state={due.state} days={due.days} />}{checking !== a.id && <button className="text-xs font-semibold underline" onClick={() => setChecking(a.id)}>Record check</button>}</span></div>
                {checking === a.id && <RecordCheck v={v} asset={a} onDone={() => setChecking(null)} />}
              </li>
            );
          })}</ul>
        </section>
      )}

      {kids.length > 0 && (
        <section>
          <h2 className="mb-2 font-bold">Inside {loc.name}</h2>
          <div className="flex flex-wrap gap-1.5">{kids.map((k) => {
            const n = t.issues.filter((i) => i.locationId && i.state !== "closed" && locationAndChildren(q.locations, k.id).includes(i.locationId)).length;
            return <Link key={k.id} href={`/q/${k.id}`} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-slate-200 hover:ring-amber-400">{k.name}{n > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">{n}</span>}</Link>;
          })}</div>
        </section>
      )}

      {trail.length > 0 && <section><h2 className="font-bold">Recent activity here</h2><Trail items={trail} /></section>}
    </main>
  );
}
