"use client";
// Weather alerts: the next three days' working hours, the rules they break, and the planned work and lifts at risk.
import { useState } from "react";
import { WEATHER_RULES, bookingTags, workAtRisk, type WeatherHour } from "@intrades/shared";
import { Pill, day as dayLabel } from "@/components/hub/common";
import { updateOps, useOps } from "@/lib/siteops";
import { tr } from "@/lib/i18n";
import type { OpsViewer } from "@/lib/opsViewer";
import { RiskPill, Section, hourOf, useLang, useSiteWeather } from "./common";

export function WeatherTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const o = useOps();
  const lang = useLang();
  const w = useSiteWeather(siteId);
  const [pushed, setPushed] = useState<string[]>([]);
  const plan = o.plan.filter((p) => p.siteId === siteId);
  const bookings = o.bookings.filter((b) => b.siteId === siteId && b.status !== "declined").map((b) => ({ ...b, tags: bookingTags(b), activity: b.what }));
  const atRisk = workAtRisk([...plan, ...bookings], w.risks);
  const days = [...new Set(w.hours.map((h) => h.time.slice(0, 10)))].slice(0, 3);
  const op = v.lens === "operative";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-600">{w.source === "live" ? "Live forecast for this site" : w.source === "loading" ? "Loading the forecast…" : w.source === "offline" ? "Couldn't reach the forecast, showing the demo day" : "Demo: a stormy, freezing day"}</span>
        <div className="ml-auto flex gap-1">{([[true, "Demo storm"], [false, "Live forecast"]] as const).map(([storm, l]) => <button key={l} onClick={() => updateOps((s) => ({ ...s, demoStorm: storm }))} className={`rounded-lg px-3 py-1 ${o.demoStorm === storm ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{l}</button>)}</div>
      </div>
      {!op && atRisk.length > 0 && (
        <Section title={`${tr(lang, "atRisk")} (${atRisk.length})`} className="border-red-200">
          <ul className="space-y-2 text-sm">{atRisk.map(({ item, risk }, i) => {
            const key = item.id + risk.rule.id;
            return (
              <li key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50/60 px-3 py-2">
                <RiskPill level={risk.level} />
                <span className="flex-1"><b>{"activity" in item ? item.activity : ""}</b> <span className="text-slate-500">· {dayLabel(item.day)} {item.start}–{item.end} · {item.company.replace(" (demo)", "")}</span><span className="block text-xs text-slate-600">{risk.rule.label}: {risk.rule.measure === "tempC" ? `down to ${risk.peak}°C` : risk.rule.measure === "rainMm" ? `${risk.peak}mm rain an hour` : `gusts to ${risk.peak} mph`} from {hourOf(risk.from)}. {risk.rule.advice}</span></span>
                {(v.lens === "manager" || v.lens === "logistics") && <button className="btn-ghost py-1 text-xs" disabled={pushed.includes(key)} onClick={() => setPushed([...pushed, key])}>{pushed.includes(key) ? "✓ Alert sent" : `Alert ${item.company.replace(" (demo)", "").split(" ")[0]}`}</button>}
              </li>
            );
          })}</ul>
        </Section>
      )}
      {days.map((d) => {
        const hours = w.hours.filter((h) => h.time.startsWith(d) && +h.time.slice(11, 13) >= 7 && +h.time.slice(11, 13) < 18);
        const risks = w.risks.filter((r) => r.from.startsWith(d));
        return (
          <Section key={d} title={dayLabel(d)} action={risks.length ? <span className="flex gap-1">{risks.some((r) => r.level === "stop") && <RiskPill level="stop" lang={lang} />}{risks.some((r) => r.level === "caution") && <RiskPill level="caution" lang={lang} />}</span> : <Pill tone="good">✓</Pill>}>
            <HourStrip hours={hours} />
            {risks.length > 0 ? <ul className="mt-3 space-y-1 text-sm">{risks.map((r, i) => <li key={i} className="flex items-start gap-2"><RiskPill level={r.level} lang={lang} /><span><b>{r.rule.label}</b> {hourOf(r.from)}–{hourOf(r.to).replace(/:00$/, ":59")} <span className="text-slate-500">· {r.rule.advice}</span></span></li>)}</ul> : <p className="mt-2 text-sm text-green-700">✓ {tr(lang, "noWarnings")}</p>}
          </Section>
        );
      })}
      {!op && (
        <Section title="Site limits">
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="font-normal">Work</th><th className="font-normal">Take care</th><th className="font-normal">Stop</th></tr></thead>
            <tbody>{WEATHER_RULES.map((r) => { const u = r.measure === "tempC" ? "°C" : r.measure === "rainMm" ? "mm/h rain" : " mph gusts"; return <tr key={r.id} className="border-t border-slate-100"><td className="py-1">{r.label}</td><td>{r.below ? "≤" : "≥"} {r.caution}{u}</td><td>{r.below ? "≤" : "≥"} {r.stop}{u}</td></tr>; })}</tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">Starting points only. Set your own from the lift plan, the crane and MEWP makers&apos; limits and the concrete and mortar specs. The anemometer on the crane always has the final say. Everyone on an affected trade gets a phone alert the evening before and in the 6am briefing.</p>
        </Section>
      )}
      <p className="text-xs text-slate-400">{w.source === "live" ? <>Weather data by <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0).</> : "Demo weather, made up to show the warnings."}</p>
    </div>
  );
}

function HourStrip({ hours }: { hours: WeatherHour[] }) {
  const level = (h: WeatherHour) => {
    const lv = WEATHER_RULES.map((r) => { const val = h[r.measure]; return r.below ? (val <= r.stop ? 2 : val <= r.caution ? 1 : 0) : (val >= r.stop ? 2 : val >= r.caution ? 1 : 0); });
    return Math.max(...lv);
  };
  return (
    <div className="grid grid-cols-11 gap-1 text-center text-[11px]">
      {hours.map((h) => {
        const lv = level(h);
        return (
          <div key={h.time} className={`rounded-lg px-0.5 py-1.5 ${lv === 2 ? "bg-red-100 text-red-900" : lv === 1 ? "bg-amber-50 text-amber-900" : "bg-slate-50"}`} title={`${h.time.slice(11, 16)}: gusts ${h.gustMph} mph, ${h.tempC}°C, ${h.rainMm}mm rain`}>
            <div className="text-slate-500">{h.time.slice(11, 13)}</div>
            <div className="font-semibold tabular-nums">{h.gustMph}<span className="font-normal text-slate-500">mph</span></div>
            <div className="tabular-nums">{Math.round(h.tempC)}°</div>
            <div>{h.rainMm >= 0.5 ? "🌧" : h.tempC <= 0 ? "❄️" : " "}</div>
          </div>
        );
      })}
    </div>
  );
}
