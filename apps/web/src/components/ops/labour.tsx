"use client";
// Labour forecasting: subcontractors post next week's headcount by trade, the principal contractor sees shortfalls early.
import { useState } from "react";
import { labourGaps, missingForecasts, nextWorkWeek, shortfalls, workWeek, type LabourForecast } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { Pill, day as dayLabel, today as todayIso } from "@/components/hub/common";
import { updateOps, useOps, SITE_COMPANIES } from "@/lib/siteops";
import type { OpsViewer } from "@/lib/opsViewer";
import { Section } from "./common";

const short = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });

export function LabourTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const o = useOps();
  const [which, setWhich] = useState<"next" | "this">("next");
  const days = which === "next" ? nextWorkWeek(todayIso()) : workWeek(todayIso());
  const companies = SITE_COMPANIES[siteId] ?? [];
  const needs = o.needs.filter((n) => n.siteId === siteId && days.includes(n.day));
  const fc = o.forecasts.filter((f) => f.siteId === siteId && days.includes(f.day));
  const gaps = labourGaps(needs, fc);
  const shorts = shortfalls(gaps);
  const missing = missingForecasts(companies.map((c) => c.company), fc, days);
  const [reminded, setReminded] = useState<string[]>([]);
  const [editNeeds, setEditNeeds] = useState(false);
  const trades = [...new Set(gaps.map((g) => g.trade))].sort();
  const cell = (trade: string, day: string) => gaps.find((g) => g.trade === trade && g.day === day);
  const setNeed = (trade: string, day: string, heads: number) => updateOps((s) => ({ ...s, needs: [...s.needs.filter((n) => !(n.siteId === siteId && n.trade === trade && n.day === day)), { siteId, trade, day, heads }] }));
  return (
    <div className="space-y-4">
      <div className="flex gap-1 text-sm">{(["next", "this"] as const).map((k) => <button key={k} onClick={() => setWhich(k)} className={`rounded-lg px-3 py-1 ${which === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "next" ? "Next week" : "This week"} · {dayLabel(k === "next" ? nextWorkWeek(todayIso())[0] : workWeek(todayIso())[0])}</button>)}</div>
      {v.lens === "subcontractor" && <MyForecast v={v} siteId={siteId} days={days} />}
      {v.lens !== "subcontractor" && <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Heads needed (week)" value={gaps.reduce((a, g) => a + g.needed, 0)} />
          <Stat label="Heads forecast" value={gaps.reduce((a, g) => a + g.forecast, 0)} />
          <Stat label="Trades short" value={shorts.length} tone={shorts.length ? "bad" : "good"} />
          <Stat label="Not forecast yet" value={missing.length} tone={missing.length ? "warn" : "good"} />
        </div>
        {(shorts.length > 0 || missing.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {shorts.length > 0 && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"><b>Short next week</b><ul className="mt-1 space-y-1">{shorts.map((s) => <li key={s.trade}><b>{s.trade}</b>: up to {-s.worst} short on {s.days.map(short).join(", ")}{(() => { const c = companies.find((x) => x.trades.includes(s.trade)); return c ? <span className="text-red-700"> · {c.company.replace(" (demo)", "")}</span> : null; })()}</li>)}</ul><p className="mt-2 text-xs">Ask the subcontractor to top up, or post the shifts to nearby operatives on the job board.</p></div>}
            {missing.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><b>No forecast yet</b><ul className="mt-1 space-y-1">{missing.map((c) => <li key={c} className="flex items-center justify-between gap-2">{c.replace(" (demo)", "")}<button className="btn-ghost py-0.5 text-xs" disabled={reminded.includes(c)} onClick={() => setReminded([...reminded, c])}>{reminded.includes(c) ? "✓ Reminder sent" : "Send reminder"}</button></li>)}</ul><p className="mt-2 text-xs">Forecasts are due by Thursday 12:00 for the week after.</p></div>}
          </div>
        )}
        <Section title="Forecast against programme, by trade" action={v.lens === "manager" && <button className="btn-ghost py-1" onClick={() => setEditNeeds(!editNeeds)}>{editNeeds ? "Done" : "Edit what the programme needs"}</button>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 font-normal">Trade</th>{days.map((d) => <th key={d} className="text-center font-normal">{short(d)}</th>)}</tr></thead>
              <tbody>{trades.map((t) => (
                <tr key={t} className="border-t border-slate-100">
                  <td className="py-1.5 pr-2">{t}</td>
                  {days.map((d) => {
                    const c = cell(t, d);
                    if (editNeeds) return <td key={d} className="px-1 text-center"><input className="input w-16 py-1 text-center" type="number" min={0} value={c?.needed ?? 0} onChange={(e) => setNeed(t, d, Number(e.target.value))} aria-label={`${t} needed ${d}`} /></td>;
                    const tone = !c || (c.needed === 0 && c.forecast === 0) ? "text-slate-300" : c.gap < 0 ? "bg-red-100 text-red-800 font-semibold" : c.gap > 0 ? "bg-sky-50 text-sky-800" : "bg-green-50 text-green-800";
                    return <td key={d} className="px-1 py-1 text-center"><span className={`inline-block min-w-14 rounded-md px-1.5 py-0.5 tabular-nums ${tone}`} title={`${t}, ${d}: ${c?.forecast ?? 0} forecast, ${c?.needed ?? 0} needed`}>{c?.forecast ?? 0}/{c?.needed ?? 0}</span></td>;
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Forecast / needed. <span className="rounded bg-red-100 px-1 text-red-800">Red</span> short, <span className="rounded bg-green-50 px-1 text-green-800">green</span> covered, <span className="rounded bg-sky-50 px-1 text-sky-800">blue</span> more than needed.</p>
        </Section>
        <Section title="Forecasts by subcontractor">
          <ul className="divide-y divide-slate-100 text-sm">{companies.map((c) => {
            const mine = fc.filter((f) => f.company === c.company);
            const total = mine.reduce((a, f) => a + f.heads, 0);
            return <li key={c.company} className="flex items-center justify-between gap-2 py-1.5"><span>{c.company.replace(" (demo)", "")} <span className="text-slate-500">· {c.trades.join(", ")}</span></span>{mine.length ? <span className="tabular-nums">{total} person-days</span> : <Pill tone="warn">Not sent</Pill>}</li>;
          })}</ul>
        </Section>
      </>}
    </div>
  );
}

function MyForecast({ v, siteId, days }: { v: OpsViewer; siteId: string; days: string[] }) {
  const o = useOps();
  const trades = (SITE_COMPANIES[siteId] ?? []).find((c) => c.company === v.company)?.trades ?? ["General labourer"];
  const current = (trade: string, day: string) => o.forecasts.find((f) => f.siteId === siteId && f.company === v.company && f.trade === trade && f.day === day)?.heads;
  const [grid, setGrid] = useState<Record<string, number>>(() => Object.fromEntries(trades.flatMap((t) => days.map((d) => [`${t}|${d}`, current(t, d) ?? 0]))));
  const [saved, setSaved] = useState(false);
  const sent = o.forecasts.some((f) => f.siteId === siteId && f.company === v.company && days.includes(f.day));
  const need = (trade: string, day: string) => o.needs.filter((n) => n.siteId === siteId && n.trade === trade && n.day === day).reduce((a, n) => a + n.heads, 0);
  return (
    <Section title={`${v.company.replace(" (demo)", "")}: your headcount`} action={sent ? <Pill tone="good">✓ Sent</Pill> : <Pill tone="warn">Due Thursday 12:00</Pill>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="font-normal">Trade</th>{days.map((d) => <th key={d} className="text-center font-normal">{short(d)}</th>)}</tr></thead>
          <tbody>{trades.map((t) => (
            <tr key={t} className="border-t border-slate-100"><td className="py-1.5 pr-2">{t}</td>{days.map((d) => {
              const n = need(t, d), val = grid[`${t}|${d}`] ?? 0;
              return <td key={d} className="px-1 text-center"><input className={`input w-16 py-1 text-center ${n && val < n ? "border-red-300 bg-red-50" : ""}`} type="number" min={0} value={val} onChange={(e) => { setSaved(false); setGrid({ ...grid, [`${t}|${d}`]: Number(e.target.value) }); }} aria-label={`${t} ${d}`} /><span className="block text-[10px] text-slate-500">needs {n}</span></td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className="btn-brand" onClick={() => {
          const rows: LabourForecast[] = trades.flatMap((trade) => days.map((day) => ({ siteId, day, trade, company: v.company, heads: grid[`${trade}|${day}`] ?? 0 })));
          updateOps((s) => ({ ...s, forecasts: [...s.forecasts.filter((f) => !(f.siteId === siteId && f.company === v.company && days.includes(f.day))), ...rows] }));
          setSaved(true);
        }}>{sent ? "Update forecast" : "Send forecast"}</button>
        {saved && <span className="text-sm text-green-700">✓ Sent to the site team</span>}
      </div>
      <p className="mt-2 text-xs text-slate-500">&ldquo;Needs&rdquo; is what the programme calls for. If you can&apos;t cover it, say so early: the site team can help you find people on Intrades.</p>
    </Section>
  );
}
