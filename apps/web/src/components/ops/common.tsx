"use client";
// Small pieces shared by the site running tabs.
import { weatherRisks, type WeatherRisk } from "@intrades/shared";
import { useDemo } from "@/lib/store";
import { useFirm } from "@/lib/firm";
import { updateOps, useOps } from "@/lib/siteops";
import { LANGS, langFromProfile, tr, type LangCode } from "@/lib/i18n";
import { useWeather, type WeatherSource } from "@/lib/weather";

export function useLang(): LangCode {
  const o = useOps();
  const s = useDemo();
  return o.lang ?? langFromProfile(s.profile?.languages);
}

export function LangPicker({ light = false }: { light?: boolean }) {
  const lang = useLang();
  return (
    <label className={`flex items-center gap-1.5 text-sm ${light ? "text-slate-700" : "text-slate-300"}`}>
      <span aria-hidden>🌐</span><span className="sr-only">{tr(lang, "language")}</span>
      <select className={light ? "input w-auto py-1" : "rounded-lg bg-white/10 px-2 py-2 text-sm text-white ring-1 ring-white/20"} value={lang} onChange={(e) => updateOps((s) => ({ ...s, lang: e.target.value as LangCode }))} aria-label={tr(lang, "language")}>
        {LANGS.map((l) => <option key={l.code} value={l.code} className="text-slate-900">{l.name}</option>)}
      </select>
    </label>
  );
}

export function Section({ title, action, children, className = "" }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`card p-4 ${className}`}><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{title}</h2>{action}</div>{children}</section>;
}

export const gbp = (n: number, pence = false) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: pence ? 2 : 0, minimumFractionDigits: pence ? 2 : 0 });

export const hourOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** The site's forecast and the weather risks in it. */
export function useSiteWeather(siteId: string): { risks: WeatherRisk[]; source: WeatherSource; hours: ReturnType<typeof useWeather>["hours"] } {
  const f = useFirm();
  const o = useOps();
  const site = f.sites.find((s) => s.id === siteId);
  const w = useWeather(site?.lat ?? 51.5, site?.lng ?? -0.02, o.demoStorm);
  return { ...w, risks: weatherRisks(w.hours) };
}

export function RiskPill({ level, lang = "en" as LangCode }: { level: "caution" | "stop"; lang?: LangCode }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${level === "stop" ? "bg-red-600 text-white" : "bg-amber-200 text-amber-900"}`}>{tr(lang, level)}</span>;
}

/** The zones on a site in a sensible order: top floor first, then ground, then outside. */
export function zoneSort(a: string, b: string) {
  const rank = (z: string) => (z === "Roof" ? 0 : /^Level (\d+)/.test(z) ? 10 - Number(z.match(/\d+/)![0]) : z === "Ground floor" ? 20 : z === "Outside" ? 30 : 25);
  return rank(a) - rank(b) || a.localeCompare(b);
}
