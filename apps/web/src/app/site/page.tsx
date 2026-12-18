"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, Initials } from "@/components/FirmUI";
import { TodayTab } from "@/components/ops/today";
import { BookingsTab } from "@/components/ops/bookings";
import { LabourTab } from "@/components/ops/labour";
import { DayworkTab, PaymentsTab } from "@/components/ops/money";
import { WeatherTab } from "@/components/ops/weather";
import { TalksTab, WelfareTab } from "@/components/ops/welfare";
import { LangPicker, useLang } from "@/components/ops/common";
import { useFirm } from "@/lib/firm";
import { useOps } from "@/lib/siteops";
import { tr } from "@/lib/i18n";
import { OPS_LENS_LABEL, useOpsViewer, type OpsLens, type OpsViewer } from "@/lib/opsViewer";

export default function SitePage() {
  return <RequireAccount><NavBar /><Suspense fallback={null}><Site /></Suspense></RequireAccount>;
}

type Tab = { id: string; label: string };

/** Each person gets their own tabs, most used first. */
function tabsFor(lens: OpsLens, lang: ReturnType<typeof useLang>): Tab[] {
  const t = (id: string, label: string) => ({ id, label });
  switch (lens) {
    case "operative": return [t("today", tr(lang, "tabToday")), t("weather", tr(lang, "tabWeather")), t("welfare", tr(lang, "tabWelfare")), t("talks", tr(lang, "tabTalks"))];
    case "subcontractor": return [t("today", "Today"), t("bookings", "Book deliveries and lifts"), t("labour", "Labour forecast"), t("daywork", "Daywork and variations"), t("payments", "Payments"), t("weather", "Weather"), t("welfare", "Welfare")];
    case "logistics": return [t("bookings", "Gate and crane bookings"), t("today", "Today"), t("weather", "Weather"), t("welfare", "Welfare")];
    case "commercial": return [t("payments", "Payments and CIS"), t("daywork", "Daywork and variations"), t("labour", "Labour forecast"), t("today", "Today")];
    default: return [t("today", "Daily plan and briefing"), t("bookings", "Bookings"), t("labour", "Labour forecast"), t("daywork", "Daywork and variations"), t("payments", "Payments"), t("weather", "Weather"), t("welfare", "Welfare"), t("talks", "Toolbox talks")];
  }
}

function Site() {
  const params = useSearchParams();
  const router = useRouter();
  const asId = params.get("as");
  const lensParam = (params.get("lens") as OpsLens | null) ?? null;
  const v = useOpsViewer(asId, lensParam);
  const f = useFirm();
  const o = useOps();
  const lang = useLang();
  if (!v || !o.hydrated) return null;
  const sites = f.sites.filter((s) => v.siteIds.includes(s.id));
  const siteId = params.get("site") && sites.some((s) => s.id === params.get("site")) ? params.get("site")! : sites[0]?.id ?? "";
  const tabs = tabsFor(v.lens, lang);
  const tab = tabs.some((x) => x.id === params.get("tab")) ? params.get("tab")! : tabs[0].id;
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, val] of Object.entries(patch)) { if (val == null) p.delete(k); else p.set(k, val); }
    router.replace(`/site?${p.toString()}`, { scroll: false });
  };
  const go = (id: string) => { set({ tab: id }); window.scrollTo({ top: 0 }); };
  const site = sites.find((s) => s.id === siteId);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4 pb-24">
      <header className="card flex flex-wrap items-center gap-4 bg-[#0b1220] p-5 text-white">
        <Initials name={v.name} className="h-12 w-12 bg-amber-400 text-slate-900" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">Running the site</h1>
          <p className="text-sm text-slate-300">{v.name} · {v.title}</p>
        </div>
        <LangPicker />
        {sites.length > 1 ? <select className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/20" value={siteId} onChange={(e) => set({ site: e.target.value })} aria-label="Site">{sites.map((s) => <option key={s.id} value={s.id} className="text-slate-900">{s.name}</option>)}</select> : <span className="text-sm text-slate-300">{sites[0]?.name}</span>}
      </header>
      <LensSwitch v={v} onPick={(l) => set({ lens: l, tab: null })} />
      <nav className="sticky top-14 z-20 -mx-4 flex gap-1 overflow-x-auto bg-[#f5f6f8]/95 px-4 py-2 text-sm backdrop-blur">
        {tabs.map((x) => <button key={x.id} onClick={() => go(x.id)} className={`shrink-0 rounded-full px-3 py-1.5 ${tab === x.id ? "bg-slate-900 font-semibold text-white" : "bg-white ring-1 ring-slate-200 hover:ring-amber-400"}`}>{x.label}</button>)}
      </nav>
      {!site ? <div className="card p-8 text-center text-slate-600">No sites yet. <Link className="underline" href="/my-sites">Add a site</Link></div> : <Body tab={tab} v={v} siteId={site.id} go={go} />}
      <DemoNote>plans, bookings, forecasts, daywork, payments and concerns are made up and saved only in this browser. In the full app the 6am briefing is a phone notification, bookings and sign-offs sync between phones, and payments link to the accounts system.</DemoNote>
    </main>
  );
}

function Body({ tab, v, siteId, go }: { tab: string; v: OpsViewer; siteId: string; go: (t: string) => void }) {
  switch (tab) {
    case "bookings": return <BookingsTab v={v} siteId={siteId} />;
    case "labour": return <LabourTab v={v} siteId={siteId} />;
    case "daywork": return <DayworkTab v={v} siteId={siteId} />;
    case "payments": return <PaymentsTab v={v} siteId={siteId} />;
    case "weather": return <WeatherTab v={v} siteId={siteId} />;
    case "welfare": return <WelfareTab v={v} siteId={siteId} />;
    case "talks": return <TalksTab v={v} siteId={siteId} />;
    default: return <TodayTab v={v} siteId={siteId} go={go} />;
  }
}

/** Demo: see each person's slice. */
function LensSwitch({ v, onPick }: { v: OpsViewer; onPick: (l: OpsLens) => void }) {
  return (
    <div className="print:hidden flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
      <span className="mr-1">Each person sees their own slice. Demo, see it as:</span>
      {(Object.keys(OPS_LENS_LABEL) as OpsLens[]).map((l) => <button key={l} onClick={() => onPick(l)} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.lens === l ? "bg-sky-900 text-white" : "bg-white ring-1 ring-sky-200"}`}>{OPS_LENS_LABEL[l]}</button>)}
    </div>
  );
}
