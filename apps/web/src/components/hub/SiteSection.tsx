"use client";
// A site's QC or H&S section. Each is its own part of the site, with tabs shaped to who is looking:
// operatives, QC, H&S or managers (principal contractor staff).
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { DemoNote } from "@/components/FirmUI";
import { useFirm } from "@/lib/firm";
import { useTeam } from "@/lib/team";
import { linkTeamIssues, useQuality, type Lens } from "@/lib/quality";
import { LENS_LABEL, rememberHubAs, useHubViewer, type HubViewer } from "@/lib/hubViewer";
import { Overview, type HubSection } from "./overview";
import { HandoverTab, QcTab } from "./qc";
import { AuditsTab, ChecksTab, IncidentsTab, PermitsTab, TalksTab } from "./safety";
import { LocationsTab, ReportTab, SnagsTab, TrailTab } from "./tabs";
import { ConcernsTab } from "@/components/ops/concerns";

type Tab = { id: string; label: string };

function tabsFor(section: HubSection, lens: Lens): Tab[] {
  if (section === "qc") {
    if (lens === "operative") return [{ id: "home", label: "My snags" }, { id: "snags", label: "Snags and fixes" }];
    return [
      { id: "home", label: "Overview" }, { id: "snags", label: "Snags and fixes" }, { id: "itp", label: "ITPs and hold points" }, { id: "handover", label: "Handover" },
      { id: "audits", label: "Quality audits" }, ...(lens === "manager" ? [{ id: "report", label: "Weekly report" }] : []), { id: "locations", label: "Locations and QR" }, { id: "trail", label: "Audit trail" },
    ];
  }
  if (lens === "operative") return [{ id: "home", label: "My safety" }, { id: "incidents", label: "Report an incident" }, { id: "concerns", label: "Raise a concern" }, { id: "talks", label: "Toolbox talks" }, { id: "equipment", label: "Equipment checks" }];
  return [
    { id: "home", label: "Overview" }, { id: "permits", label: "Permits" }, { id: "incidents", label: "Incidents" }, { id: "concerns", label: "Concerns" }, { id: "snags", label: "Safety issues" }, { id: "audits", label: "Audits" },
    { id: "fire", label: "Fire and first aid" }, { id: "equipment", label: "Equipment" }, { id: "talks", label: "Toolbox talks" },
    ...(lens === "manager" ? [{ id: "report", label: "Weekly report" }] : []), { id: "locations", label: "Locations and QR" }, { id: "trail", label: "Audit trail" },
  ];
}

export const SECTION_LABEL: Record<HubSection, string> = { qc: "QC", hs: "H&S" };

export function SiteSection({ siteId, section }: { siteId: string; section: HubSection }) {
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
  const site = f.sites.find((s) => s.id === siteId);
  if (!site) return <main className="p-8 text-center text-slate-600">Site not found. <Link href="/my-sites" className="underline">Back to your sites</Link></main>;
  const tabs = tabsFor(section, v.lens);
  const tab = tabs.some((x) => x.id === params.get("tab")) ? params.get("tab")! : "home";
  const keep = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, val] of Object.entries(patch)) { if (val == null) p.delete(k); else p.set(k, val); }
    const qs = p.toString();
    return qs ? `?${qs}` : "";
  };
  const go = (id: string) => { router.replace(`/my-sites/${siteId}/${section}${keep({ tab: id === "home" ? null : id })}`, { scroll: false }); window.scrollTo({ top: 0 }); };
  const other: HubSection = section === "qc" ? "hs" : "qc";

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4 pb-24">
      <div>
        {v.lens === "operative" && !v.staff ? <Link href="/work" className="text-sm text-slate-500 hover:text-slate-800">← My work</Link> : <Link href="/my-sites" className="text-sm text-slate-500 hover:text-slate-800">← Your sites</Link>}
        <h1 className="mt-1 text-2xl font-bold">{site.name}</h1>
        <p className="text-sm text-slate-500">{site.postcode} · {site.client} · {v.name}, {v.title}</p>
        <nav className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm">
          {v.lens !== "operative" && <Link href={`/my-sites/${siteId}`} className="shrink-0 rounded-lg px-3.5 py-1.5 text-slate-600 hover:text-slate-900">Site</Link>}
          {(["qc", "hs"] as const).map((x) => <Link key={x} href={`/my-sites/${siteId}/${x}${keep({ tab: null })}`} className={`shrink-0 rounded-lg px-3.5 py-1.5 transition ${x === section ? "bg-white font-semibold shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{x === "qc" ? "🔧 QC" : "🦺 H&S"}</Link>)}
        </nav>
      </div>
      <LensSwitch v={v} onPick={(l) => router.replace(`/my-sites/${siteId}/${section}${keep({ lens: l, tab: null })}`, { scroll: false })} />
      <nav className="sticky top-14 z-20 -mx-4 flex gap-1 overflow-x-auto bg-[#f5f6f8]/95 px-4 py-2 text-sm backdrop-blur" aria-label={`${SECTION_LABEL[section]} tabs`}>
        {tabs.map((x) => <button key={x.id} onClick={() => go(x.id)} className={`shrink-0 rounded-full px-3 py-1.5 ${tab === x.id ? "bg-slate-900 font-semibold text-white" : "bg-white ring-1 ring-slate-200 hover:ring-amber-400"}`}>{x.label}</button>)}
      </nav>
      <Body tab={tab} v={v} siteId={siteId} go={go} section={section} />
      <p className="text-sm text-slate-500">{section === "qc" ? "Permits, incidents and safety checks" : "Snags, inspection and test plans and handover"} are in <Link className="underline" href={`/my-sites/${siteId}/${other}${keep({ tab: null })}`}>{SECTION_LABEL[other]}</Link>.</p>
      <DemoNote>people, permits, incidents and checks are made up and saved only in this browser. In the full app everything syncs between phones and photos are stored securely.</DemoNote>
    </main>
  );
}

function Body({ tab, v, siteId, go, section }: { tab: string; v: HubViewer; siteId: string; go: (t: string) => void; section: HubSection }) {
  switch (tab) {
    case "snags": return <SnagsTab key={section} v={v} siteId={siteId} category={section === "qc" ? "quality" : "safety"} />;
    case "itp": return <QcTab v={v} siteId={siteId} />;
    case "handover": return <HandoverTab v={v} siteId={siteId} />;
    case "permits": return <PermitsTab v={v} siteId={siteId} />;
    case "incidents": return <IncidentsTab v={v} siteId={siteId} />;
    case "audits": return <AuditsTab key={section} v={v} siteId={siteId} kinds={section === "qc" ? ["Quality"] : ["H&S", "Environmental"]} />;
    case "equipment": return <ChecksTab key="eq" v={v} siteId={siteId} groups={["equipment"]} />;
    case "fire": return <ChecksTab key="fire" v={v} siteId={siteId} groups={["fire", "first-aid"]} />;
    case "concerns": return <ConcernsTab v={v} siteId={siteId} staff={v.lens !== "operative"} />;
    case "talks": return <TalksTab v={v} siteId={siteId} />;
    case "report": return <ReportTab v={v} siteId={siteId} />;
    case "trail": return <TrailTab key={section} v={v} siteId={siteId} />;
    case "locations": return <LocationsTab v={v} siteId={siteId} />;
    default: return <Overview v={v} siteId={siteId} go={go} section={section} />;
  }
}

/** Demo: see each person's slice of this section. */
function LensSwitch({ v, onPick }: { v: HubViewer; onPick: (l: Lens) => void }) {
  return (
    <div className="print:hidden flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
      <span className="mr-1">Each person sees their own slice. Demo, see it as:</span>
      {(Object.keys(LENS_LABEL) as Lens[]).map((l) => <button key={l} onClick={() => onPick(l)} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.lens === l ? "bg-sky-900 text-white" : "bg-white ring-1 ring-sky-200"}`}>{LENS_LABEL[l]}</button>)}
    </div>
  );
}
