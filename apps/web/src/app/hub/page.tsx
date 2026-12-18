"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, Initials } from "@/components/FirmUI";
import { OfflineBanner } from "@/components/hub/common";
import { Overview } from "@/components/hub/overview";
import { HandoverTab, QcTab } from "@/components/hub/qc";
import { AuditsTab, ChecksTab, IncidentsTab, PermitsTab, TalksTab } from "@/components/hub/safety";
import { LocationsTab, ReportTab, SnagsTab, TrailTab } from "@/components/hub/tabs";
import { useFirm } from "@/lib/firm";
import { useTeam } from "@/lib/team";
import { linkTeamIssues, useQuality, type Lens } from "@/lib/quality";
import { LENS_LABEL, rememberHubAs, useHubViewer, type HubViewer } from "@/lib/hubViewer";

export default function HubPage() {
  return <RequireAccount><NavBar /><Suspense fallback={null}><Hub /></Suspense></RequireAccount>;
}

type Tab = { id: string; label: string };

/** Each lens gets its own tabs, most used first. */
const TABS: Record<Lens, Tab[]> = {
  operative: [{ id: "home", label: "My hub" }, { id: "snags", label: "Snags and fixes" }, { id: "talks", label: "Toolbox talks" }, { id: "incidents", label: "Report an incident" }, { id: "equipment", label: "Equipment checks" }],
  qc: [{ id: "home", label: "Overview" }, { id: "snags", label: "Snags and fixes" }, { id: "itp", label: "ITPs and hold points" }, { id: "handover", label: "Handover" }, { id: "audits", label: "Audits" }, { id: "locations", label: "Locations and QR" }, { id: "trail", label: "Audit trail" }],
  hs: [{ id: "home", label: "Overview" }, { id: "permits", label: "Permits" }, { id: "incidents", label: "Incidents" }, { id: "audits", label: "Audits" }, { id: "fire", label: "Fire and first aid" }, { id: "equipment", label: "Equipment" }, { id: "talks", label: "Toolbox talks" }, { id: "snags", label: "Safety issues" }, { id: "locations", label: "Locations and QR" }, { id: "trail", label: "Audit trail" }],
  manager: [{ id: "home", label: "Overview" }, { id: "snags", label: "Snags" }, { id: "itp", label: "ITPs" }, { id: "handover", label: "Handover" }, { id: "permits", label: "Permits" }, { id: "incidents", label: "Incidents" }, { id: "audits", label: "Audits" }, { id: "equipment", label: "Equipment" }, { id: "fire", label: "Fire and first aid" }, { id: "report", label: "Weekly report" }, { id: "trail", label: "Audit trail" }, { id: "locations", label: "Locations and QR" }],
};

function Hub() {
  const params = useSearchParams();
  const router = useRouter();
  const asId = params.get("as");
  const lensParam = (params.get("lens") as Lens | null) ?? null;
  const v = useHubViewer(asId, lensParam);
  const f = useFirm();
  const t = useTeam();
  const q = useQuality();
  useEffect(() => { if (t.hydrated) linkTeamIssues(t); }, [t]);
  useEffect(() => { rememberHubAs(asId, lensParam); }, [asId, lensParam]);
  if (!v || !q.hydrated) return null;
  const sites = f.sites.filter((s) => v.siteIds.includes(s.id));
  const siteId = params.get("site") && sites.some((s) => s.id === params.get("site")) ? params.get("site")! : sites[0]?.id ?? "";
  const tabs = TABS[v.lens];
  const tab = tabs.some((x) => x.id === params.get("tab")) ? params.get("tab")! : "home";
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, val] of Object.entries(patch)) { if (val == null) p.delete(k); else p.set(k, val); }
    router.replace(`/hub?${p.toString()}`, { scroll: false });
  };
  const go = (id: string) => { set({ tab: id }); window.scrollTo({ top: 0 }); };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4 pb-24">
      <header className="card flex flex-wrap items-center gap-4 bg-[#0b1220] p-5 text-white">
        <Initials name={v.name} className="h-12 w-12 bg-amber-400 text-slate-900" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">Quality and safety</h1>
          <p className="text-sm text-slate-300">{v.name} · {v.title}</p>
        </div>
        {sites.length > 1 ? <select className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/20" value={siteId} onChange={(e) => set({ site: e.target.value })} aria-label="Site">{sites.map((s) => <option key={s.id} value={s.id} className="text-slate-900">{s.name}</option>)}</select> : <span className="text-sm text-slate-300">{sites[0]?.name}</span>}
      </header>
      <LensSwitch v={v} onPick={(l) => set({ lens: l, tab: null })} />
      <OfflineBanner demoSwitch />
      <nav className="sticky top-14 z-20 -mx-4 flex gap-1 overflow-x-auto bg-[#f5f6f8]/95 px-4 py-2 text-sm backdrop-blur">
        {tabs.map((x) => <button key={x.id} onClick={() => go(x.id)} className={`shrink-0 rounded-full px-3 py-1.5 ${tab === x.id ? "bg-slate-900 font-semibold text-white" : "bg-white ring-1 ring-slate-200 hover:ring-amber-400"}`}>{x.label}</button>)}
      </nav>
      {!siteId ? <div className="card p-8 text-center text-slate-600">No sites yet. <Link className="underline" href="/my-sites">Add a site</Link></div> : <Body tab={tab} v={v} siteId={siteId} go={go} />}
      <DemoNote>people, permits, incidents and checks are made up and saved only in this browser. In the full app everything syncs between phones, works with no signal, and photos are stored securely.</DemoNote>
    </main>
  );
}

function Body({ tab, v, siteId, go }: { tab: string; v: HubViewer; siteId: string; go: (t: string) => void }) {
  switch (tab) {
    case "snags": return <SnagsTab v={v} siteId={siteId} />;
    case "itp": return <QcTab v={v} siteId={siteId} />;
    case "handover": return <HandoverTab v={v} siteId={siteId} />;
    case "permits": return <PermitsTab v={v} siteId={siteId} />;
    case "incidents": return <IncidentsTab v={v} siteId={siteId} />;
    case "audits": return <AuditsTab v={v} siteId={siteId} />;
    case "equipment": return <ChecksTab key="eq" v={v} siteId={siteId} groups={["equipment"]} />;
    case "fire": return <ChecksTab key="fire" v={v} siteId={siteId} groups={["fire", "first-aid"]} />;
    case "talks": return <TalksTab v={v} siteId={siteId} />;
    case "report": return <ReportTab v={v} siteId={siteId} />;
    case "trail": return <TrailTab v={v} siteId={siteId} />;
    case "locations": return <LocationsTab v={v} siteId={siteId} />;
    default: return <Overview v={v} siteId={siteId} go={go} />;
  }
}

/** Demo: see each person's slice of the hub. */
function LensSwitch({ v, onPick }: { v: HubViewer; onPick: (l: Lens) => void }) {
  return (
    <div className="print:hidden flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
      <span className="mr-1">Each person sees their own slice. Demo, see it as:</span>
      {(Object.keys(LENS_LABEL) as Lens[]).map((l) => <button key={l} onClick={() => onPick(l)} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.lens === l ? "bg-sky-900 text-white" : "bg-white ring-1 ring-sky-200"}`}>{LENS_LABEL[l]}</button>)}
    </div>
  );
}
