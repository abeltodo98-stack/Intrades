"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { locationCheck, shiftHours, summariseShifts, weekStart, formatDate, ON_SITE_MILES, type Shift } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { WorkTabs } from "@/components/WorkTabs";
import { useDemo, saveShifts, type Application } from "@/lib/store";
import { currentPosition } from "@/lib/geo";

export default function TimesheetPage() {
  return <RequireAccount><NavBar /><WorkTabs /><Suspense><Timesheet /></Suspense></RequireAccount>;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hrs = (h: number) => `${h % 1 ? h.toFixed(2).replace(/0$/, "") : h} h`;

function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function newShift(a: Application, clockIn: string, check: ReturnType<typeof locationCheck>, clockOut: string | null = null): Shift {
  return { id: crypto.randomUUID(), siteId: a.siteId, site: a.site, contractor: a.contractor, postcode: a.postcode, trade: a.trade, clockIn, clockOut, ...check };
}

function Timesheet() {
  const s = useDemo();
  const params = useSearchParams();
  const now = useNow(30_000);
  const offered = s.applications.filter((a) => a.status === "offered");
  const [siteId, setSiteId] = useState(params.get("site") ?? "");
  const chosen = offered.find((a) => a.siteId === siteId) ?? offered[0];
  const open = s.shifts.find((x) => !x.clockOut);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function clockIn(atGate = false) {
    if (!chosen) return;
    setBusy(true); setMsg("");
    let pos: { lat: number; lng: number } | null = atGate ? { lat: chosen.lat, lng: chosen.lng } : null;
    if (!atGate) { try { pos = await currentPosition(); } catch (e) { setMsg((e as Error).message + " Your shift is logged without a location."); } }
    const check = locationCheck(pos, chosen);
    saveShifts((list) => [...list, newShift(chosen, new Date().toISOString(), check)]);
    setBusy(false);
  }
  function clockOut() {
    saveShifts((list) => list.map((x) => (x.clockOut ? x : { ...x, clockOut: new Date().toISOString() })));
  }
  /** Demo: last week's five shifts at this site, so the history shows what a few weeks of work looks like. */
  function demoWeek(a: Application) {
    const mon = new Date(weekStart(new Date().toISOString()) + "T00:00:00");
    const shifts = [7, 6, 5, 4, 3].map((back) => {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - back);
      const at = (h: number, m: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).toISOString();
      return newShift(a, at(7, 30), { location: "matched", distanceMiles: 0.1 }, at(16, 30));
    });
    saveShifts((list) => [...list.filter((x) => !(x.siteId === a.siteId && shifts.some((n) => n.clockIn === x.clockIn))), ...shifts]);
  }

  const done = s.shifts.filter((x) => x.clockOut).sort((a, b) => b.clockIn.localeCompare(a.clockIn));
  const weeks = new Map<string, Shift[]>();
  done.forEach((x) => weeks.set(weekStart(x.clockIn), [...(weeks.get(weekStart(x.clockIn)) ?? []), x]));
  const summaries = summariseShifts(s.shifts);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      {open ? (
        <section className="card overflow-hidden">
          <div className="bg-green-600 p-5 text-white">
            <p className="text-xs font-semibold tracking-[0.2em] text-green-100">ON SITE</p>
            <h2 className="mt-1 text-xl font-semibold">{open.site}</h2>
            <p className="text-sm text-green-100">Clocked in {time(open.clockIn)} · {hrs(shiftHours(open, now))} so far</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 p-4">
            <LocationBadge shift={open} />
            <button className="btn-primary ml-auto" onClick={clockOut}>Clock out</button>
          </div>
        </section>
      ) : chosen ? (
        <section className="card p-5">
          <h2 className="font-bold">Clock in</h2>
          {offered.length > 1 && (
            <select className="input mt-2" aria-label="Site" value={chosen.siteId} onChange={(e) => setSiteId(e.target.value)}>
              {offered.map((a) => <option key={a.siteId} value={a.siteId}>{a.site}</option>)}
            </select>
          )}
          <p className="mt-1 text-sm text-slate-600">{offered.length === 1 && <><b>{chosen.site}</b> · </>}{chosen.contractor} · as {chosen.trade}</p>
          {!s.inductions[chosen.siteId] && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">You haven’t done the induction for this site. <Link className="font-semibold underline" href={`/work/induction/${chosen.siteId}`}>Do it now</Link> so you can start straight away.</p>}
          <button className="btn-brand mt-3 w-full py-3 text-base" disabled={busy} onClick={() => clockIn()}>📍 Clock in here</button>
          <p className="mt-2 text-xs text-slate-500">We check your location once, when you clock in, to confirm you’re within {ON_SITE_MILES} miles of the site. Nothing is tracked during the day.</p>
          <button className="mt-1 text-xs font-semibold text-amber-700 underline" onClick={() => clockIn(true)}>Demo: clock in as if at the site gate</button>
          {msg && <p className="mt-2 text-sm text-amber-800">{msg}</p>}
        </section>
      ) : (
        <section className="card p-6 text-center">
          <h2 className="text-lg font-bold">Nothing to clock in to yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">When a firm offers you a start, clock in and out here. Your hours and the site go into your work history by themselves.</p>
          <Link href="/work" className="btn-ghost mt-3">See my applications</Link>
        </section>
      )}

      {summaries.length > 0 && (
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-bold">Added to your work history</h2>
            <Link href="/profile" className="text-sm text-amber-700 underline">View profile</Link>
          </div>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {summaries.map((x) => (
              <li key={x.siteId} className="flex items-center justify-between gap-3 py-2">
                <span><b>{x.site}</b><br /><span className="text-slate-500">{x.trade} · {formatDate(x.from)} to {formatDate(x.to)}</span></span>
                <span className="shrink-0 text-right"><b>{hrs(x.hours)}</b><br /><span className="text-xs text-slate-500">{x.days} day{x.days === 1 ? "" : "s"}, {x.matchedDays} location-checked</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Each site shows as awaiting confirmation until the site manager signs off your timesheet.</p>
        </section>
      )}

      {chosen && <button className="text-xs font-semibold text-amber-700 underline" onClick={() => demoWeek(chosen)}>Demo: add last week’s shifts at {chosen.site}</button>}

      {[...weeks.entries()].map(([wk, list]) => (
        <section key={wk} className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold">Week of {formatDate(wk)}</h2>
            <span className="text-sm font-semibold">{hrs(list.reduce((a, x) => a + shiftHours(x), 0))}</span>
          </div>
          <table className="mt-2 w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {list.map((x) => (
                <tr key={x.id}>
                  <td className="py-2 pr-2 text-slate-500">{day(x.clockIn)}</td>
                  <td className="py-2 pr-2"><div className="line-clamp-1 font-medium">{x.site}</div><div className="text-xs text-slate-500">{time(x.clockIn)} to {time(x.clockOut!)}</div></td>
                  <td className="py-2 pr-2"><LocationBadge shift={x} small /></td>
                  <td className="py-2 text-right font-semibold">{hrs(shiftHours(x))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">Paid hours: time on site less a 30 minute break on shifts over 6 hours, rounded to the quarter hour.</p>
        </section>
      ))}
    </main>
  );
}

function LocationBadge({ shift, small }: { shift: Shift; small?: boolean }) {
  const [cls, label] = shift.location === "matched" ? ["bg-green-100 text-green-800", small ? "✓ On site" : "✓ Location matches the site"]
    : shift.location === "far" ? ["bg-amber-100 text-amber-800", small ? `${shift.distanceMiles} mi away` : `Clocked in ${shift.distanceMiles} miles from the site pin. The site manager will check it.`]
    : ["bg-slate-100 text-slate-600", small ? "No location" : "No location shared"];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}
