"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { timeLeft, type Site } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { WorkTabs } from "@/components/WorkTabs";
import { useDemo, update, type AlertSettings } from "@/lib/store";
import { useAlerts, markAlertsSeen } from "@/lib/sites";
import { applyToSite, blockersFor } from "@/lib/apply";

export default function AlertsPage() {
  return <RequireAccount><NavBar /><WorkTabs /><Alerts /></RequireAccount>;
}

const RADII = [5, 10, 25, 50, 100];
const set = (patch: Partial<AlertSettings>) => update((st) => ({ ...st, alerts: { ...st.alerts, ...patch } }));

function Alerts() {
  const s = useDemo();
  const { loading, matches, fresh, postcode, trades, radiusMiles, settings } = useAlerts();
  const p = s.profile!;
  const [pc, setPc] = useState(settings.postcode);
  const [newIds] = useState(() => new Set<string>());
  fresh.forEach((f) => newIds.add(f.id));

  // Sites stay marked "New" while this page is open, but count as seen once they've been on screen.
  const freshKey = fresh.map((f) => f.id).join(",");
  useEffect(() => {
    if (!freshKey) return;
    const t = setTimeout(() => markAlertsSeen(freshKey.split(",")), 1500);
    return () => clearTimeout(t);
  }, [freshKey]);

  const blockers = blockersFor(p);
  const applied = new Set(s.applications.filter((a) => a.status !== "withdrawn").map((a) => a.siteId));
  const phoneOk = typeof Notification !== "undefined";

  async function askPhone() {
    if (!phoneOk) return;
    const res = await Notification.requestPermission();
    set({ phone: res === "granted" });
    if (res === "granted") new Notification("Intrades alerts are on", { body: `We’ll tell you when a site within ${radiusMiles} miles needs ${trades[0] ?? "your trade"}.`, icon: "/icon.svg" });
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Alerts for sites that need my trade</h2>
            <p className="text-sm text-slate-600">New sites near you that are starting up or just started, when crews are taken on.</p>
          </div>
          <button role="switch" aria-checked={settings.on} aria-label="Alerts on" onClick={() => set({ on: !settings.on })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${settings.on ? "bg-amber-400" : "bg-slate-300"}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${settings.on ? "left-[1.4rem]" : "left-0.5"}`} />
          </button>
        </div>
        {settings.on && (
          <>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); set({ postcode: pc.trim().toUpperCase() }); }}>
              <input className="input max-w-40 uppercase" aria-label="Alert postcode" placeholder={p.postcode || "Postcode"} value={pc} onChange={(e) => setPc(e.target.value)} onBlur={() => set({ postcode: pc.trim().toUpperCase() })} />
              <select className="input w-auto" aria-label="Distance" value={radiusMiles} onChange={(e) => set({ radiusMiles: Number(e.target.value) })}>
                {[...new Set([...RADII, radiusMiles])].sort((a, b) => a - b).map((r) => <option key={r} value={r}>Within {r} miles</option>)}
              </select>
            </form>
            {p.trades.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {p.trades.map((t) => {
                  const on = trades.includes(t);
                  return <button key={t} type="button" onClick={() => set({ trades: on ? trades.filter((x) => x !== t) : [...trades, t] })}
                    className={`chip text-xs ${on ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-200 text-slate-500"}`}>{on ? "✓ " : ""}{t}</button>;
                })}
              </div>
            ) : <p className="text-sm text-amber-800">Add your trades to your <Link href="/profile/setup" className="underline">profile</Link> to get alerts.</p>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {settings.phone ? <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">✓ Phone notifications on</span>
                : phoneOk && <button className="btn-ghost px-3 py-1.5 text-sm" onClick={askPhone}>🔔 Notify me on this phone</button>}
              {!postcode && <span className="text-amber-800">Enter a postcode to see sites.</span>}
            </div>
          </>
        )}
      </section>

      {settings.on && (
        loading || (postcode && !settings.centre) ? <p className="text-center text-sm text-slate-500">Finding sites…</p> : (
          <>
            <p className="text-sm text-slate-600"><b>{matches.length}</b> sites within {radiusMiles} miles of {postcode} need {trades.length === 1 ? trades[0] : "your trades"}{newIds.size > 0 && <>, <b className="text-amber-700">{newIds.size} new</b></>}.</p>
            <ul className="space-y-2">
              {matches.slice(0, 50).map((m) => <AlertCard key={m.id} site={m} isNew={newIds.has(m.id)} applied={applied.has(m.id)} canApply={!blockers.length} onApply={() => applyToSite(m, p)} />)}
            </ul>
            {matches.length > 50 && <p className="text-center text-sm text-slate-500">Showing the newest 50. Narrow the distance to see fewer.</p>}
            {blockers.length > 0 && matches.length > 0 && <p className="text-sm text-amber-800">Add {blockers.join(", ")} to <Link href="/profile/setup" className="underline">your profile</Link> to apply in one tap.</p>}
          </>
        )
      )}
    </main>
  );
}

function AlertCard({ site, isNew, applied, canApply, onApply }: { site: Site & { distance: number; matched: string[] }; isNew: boolean; applied: boolean; canApply: boolean; onApply: () => void }) {
  const t = timeLeft(site);
  return (
    <li className={`card flex items-center gap-3 p-4 ${isNew ? "border-amber-300" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {isNew && <span className="rounded-full bg-amber-400 px-1.5 font-bold text-slate-900">NEW</span>}
          <span className={`font-semibold ${t.status === "upcoming" ? "text-sky-700" : "text-green-700"}`}>{t.status === "upcoming" ? t.label : "Just started"}</span>
          <span className="text-slate-400">· {site.distance.toFixed(1)} mi · {site.postcode}</span>
        </div>
        <div className="mt-0.5 line-clamp-2 font-semibold leading-snug">{site.name}</div>
        <div className="text-xs text-slate-500">{site.contractor || site.client} · needs {site.matched.join(", ")}</div>
      </div>
      {applied ? <Link href="/work" className="btn-ghost shrink-0 px-3 py-1.5 text-sm">✓ Applied</Link>
        : <button className="btn-brand shrink-0 px-3 py-1.5 text-sm" disabled={!canApply} onClick={onApply}>⚡ Apply</button>}
    </li>
  );
}
