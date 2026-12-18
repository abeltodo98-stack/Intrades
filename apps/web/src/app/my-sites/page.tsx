"use client";
import Link from "next/link";
import { useState } from "react";
import { TRADES, formatDate, timeLeft } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, RoleNotice, Stat } from "@/components/FirmUI";
import { useFirm, updateFirm, newId, isoDay, } from "@/lib/firm";
import { lookupPostcode } from "@/lib/geo";
import { siteSnapshot } from "@/lib/siteStats";

export default function MySitesPage() {
  return <RequireAccount><NavBar /><MySites /></RequireAccount>;
}

function MySites() {
  const f = useFirm();
  const [adding, setAdding] = useState(false);
  const snaps = f.sites.map((s) => ({ site: s, ...siteSnapshot(f, s) }));
  const total = snaps.reduce((a, s) => a + s.here.length, 0);
  const gaps = snaps.reduce((a, s) => a + s.missing.length + s.short.length, 0);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <RoleNotice forRole="main-contractor" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your sites</h1>
          <p className="text-sm text-slate-500">Headcount and trade cover across every project, live from site check-ins.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/team" className="btn-ghost">Team and staff logins</Link>
          <button className="btn-brand" onClick={() => setAdding(true)}>+ Add a site</button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Sites" value={f.sites.length} />
        <Stat label="On site now" value={total} tone="good" sub="across all sites" />
        <Stat label="Trade gaps" value={gaps} tone={gaps ? "warn" : "good"} sub="missing or short today" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {snaps.map(({ site, here, missing, short, coveredCount, neededCount }) => (
          <Link key={site.id} href={`/my-sites/${site.id}`} className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{site.name}</h2>
                <p className="text-sm text-slate-500">{site.postcode} · {timeLeft(site).label}</p>
              </div>
              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5 text-3xl font-semibold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500" />{here.length}</div>
                <div className="text-xs text-slate-500">on site now</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-sm"><span>Trades covered</span><span className="font-semibold">{coveredCount}/{neededCount}</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${coveredCount === neededCount ? "bg-green-500" : "bg-amber-400"}`} style={{ width: `${(coveredCount / Math.max(1, neededCount)) * 100}%` }} /></div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {missing.map((m) => <span key={m.trade} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">No {m.trade.toLowerCase()}</span>)}
              {short.map((m) => <span key={m.trade} className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">{m.trade} {m.onSite}/{m.needed}</span>)}
              {!missing.length && !short.length && <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">Every trade covered</span>}
            </div>
          </Link>
        ))}
      </div>
      {!f.sites.length && <div className="card p-8 text-center text-slate-600">Add your first site to see its headcount and trade cover.</div>}
      <DemoNote>sites, workers and today&apos;s check-ins are made up and refresh each day. In the full app workers check in on their phone when they arrive.</DemoNote>
      {adding && <AddSite onClose={() => setAdding(false)} />}
    </main>
  );
}

function AddSite({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState(() => ({ name: "", postcode: "", client: "", endDate: isoDay(new Date(Date.now() + 365 * 864e5)) }));
  const [needs, setNeeds] = useState<{ trade: string; needed: number }[]>([{ trade: "General labourer", needed: 2 }, { trade: "Site manager", needed: 1 }]);
  const [pick, setPick] = useState("Bricklayer");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await lookupPostcode(form.postcode);
      updateFirm((s) => ({ ...s, sites: [...s.sites, { id: newId(), name: form.name.trim(), postcode: p.label, lat: p.lat, lng: p.lng, client: form.client, startDate: isoDay(new Date()), endDate: form.endDate, trades: needs }] }));
      onClose();
    } catch (er) { setErr((er as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto p-5" role="dialog" aria-label="Add a site">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Add a site</h2><button type="button" onClick={onClose} aria-label="Close" className="text-slate-400">✕</button></div>
        <div><label className="label">Site name</label><input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Postcode</label><input required className="input" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} /></div>
          <div><label className="label">Finishes</label><input type="date" required className="input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
        </div>
        <div><label className="label">Client</label><input className="input" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} /></div>
        <div>
          <label className="label">Trades you need on site each day</label>
          <ul className="space-y-1.5">
            {needs.map((n, i) => (
              <li key={n.trade} className="flex items-center gap-2 text-sm">
                <span className="flex-1">{n.trade}</span>
                <input type="number" min={1} className="input !w-20 !py-1" value={n.needed} onChange={(e) => setNeeds(needs.map((x, j) => (j === i ? { ...x, needed: Number(e.target.value) } : x)))} aria-label={`${n.trade} needed`} />
                <button type="button" className="text-slate-400" onClick={() => setNeeds(needs.filter((_, j) => j !== i))} aria-label={`Remove ${n.trade}`}>✕</button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <select className="input !py-1.5" value={pick} onChange={(e) => setPick(e.target.value)}>{TRADES.filter((t) => !needs.some((n) => n.trade === t)).map((t) => <option key={t}>{t}</option>)}</select>
            <button type="button" className="btn-ghost !py-1.5 !text-sm" onClick={() => !needs.some((n) => n.trade === pick) && setNeeds([...needs, { trade: pick, needed: 1 }])}>Add</button>
          </div>
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Adding…" : "Add site"}</button>
        <p className="text-xs text-slate-500">Starts {formatDate(isoDay(new Date()))}. New sites start empty until workers check in.</p>
      </form>
    </div>
  );
}
