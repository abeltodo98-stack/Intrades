"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { daysFrom, expiryState, formatDate, rollCallCount, socialValue, timeLeft, worstExpiry, type ExpiryState } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, ExpiryPill, Initials, RoleNotice, Stat } from "@/components/FirmUI";
import { useFirm, updateFirm, newId, csvRow, downloadText, DOC_KINDS, type FirmState, type ManagedSite, type ReceivedPack, type SiteWorker } from "@/lib/firm";
import { siteSnapshot } from "@/lib/siteStats";
import { useDemo } from "@/lib/store";

type Tab = "overview" | "live" | "packs" | "social";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "live", label: "Live headcount" },
  { id: "packs", label: "Subcontractor packs" },
  { id: "social", label: "Social value" },
];

export default function SitePage() {
  return <RequireAccount><NavBar /><SiteDashboard /></RequireAccount>;
}

const company = (name: string) => (name === "Direct" ? "Your own staff" : name);
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function SiteDashboard() {
  const { id } = useParams<{ id: string }>();
  const f = useFirm();
  const [tab, setTab] = useState<Tab>("overview");
  const site = f.sites.find((s) => s.id === id);
  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off read of the tab from the address
    if (TABS.some((t) => t.id === h)) setTab(h);
  }, []);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); };

  if (!f.hydrated) return null;
  if (!site) return <main className="p-8 text-center text-slate-600">Site not found. <Link href="/my-sites" className="underline">Back to your sites</Link></main>;
  const snap = siteSnapshot(f, site);
  const activeRollCall = f.rollCalls.find((r) => r.siteId === site.id && !r.endedAt);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4 print:max-w-none print:p-0">
      <div className="print:hidden"><RoleNotice forRole="main-contractor" /></div>
      <div className="print:hidden">
        <Link href="/my-sites" className="text-sm text-slate-500 hover:text-slate-800">← Your sites</Link>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{site.name}</h1>
            <p className="text-sm text-slate-500">{site.postcode} · {site.client} · {timeLeft(site).label}</p>
          </div>
          <button className="btn bg-red-600 text-white shadow-[0_8px_20px_-8px_rgba(220,38,38,0.8)] hover:bg-red-700" onClick={() => startRollCall(f, site)}>🔥 Fire roll call</button>
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm">
          {TABS.map((t) => <button key={t.id} onClick={() => go(t.id)} className={`shrink-0 rounded-lg px-3.5 py-1.5 transition ${tab === t.id ? "bg-white font-semibold shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{t.label}</button>)}
          <Link href={`/my-sites/${site.id}/qc`} className="shrink-0 rounded-lg px-3.5 py-1.5 text-slate-600 transition hover:text-slate-900">🔧 QC</Link>
          <Link href={`/my-sites/${site.id}/hs`} className="shrink-0 rounded-lg px-3.5 py-1.5 text-slate-600 transition hover:text-slate-900">🦺 H&amp;S</Link>
        </nav>
      </div>
      {tab === "overview" && <Overview f={f} site={site} snap={snap} onLive={() => go("live")} />}
      {tab === "live" && <Live f={f} site={site} snap={snap} />}
      {tab === "packs" && <Packs f={f} />}
      {tab === "social" && <Social f={f} site={site} />}
      {activeRollCall && <RollCallScreen f={f} site={site} rollId={activeRollCall.id} />}
    </main>
  );
}

type Snap = ReturnType<typeof siteSnapshot>;

function startRollCall(f: FirmState, site: ManagedSite) {
  const here = siteSnapshot(f, site).here.map((c) => c.workerId);
  updateFirm((s) => ({ ...s, rollCalls: [...s.rollCalls, { id: newId(), siteId: site.id, startedAt: new Date().toISOString(), endedAt: null, onSite: here, safe: [] }] }));
}

function Overview({ f, site, snap, onLive }: { f: FirmState; site: ManagedSite; snap: Snap; onLive: () => void }) {
  const companies = new Set(snap.people.map((p) => p.company)).size;
  const left = f.checkIns.filter((c) => c.siteId === site.id && c.outAt).length;
  const max = Math.max(...snap.cover.map((c) => Math.max(c.needed, c.onSite)), 1);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <button onClick={onLive} className="text-left"><Stat label="On site now" value={<span className="flex items-center gap-2"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500" />{snap.here.length}</span>} sub="Tap for the live list" /></button>
        <Stat label="Trades covered" value={`${snap.coveredCount}/${snap.neededCount}`} tone={snap.coveredCount === snap.neededCount ? "good" : "warn"} />
        <Stat label="Missing trades" value={snap.missing.length} tone={snap.missing.length ? "bad" : "good"} sub={snap.short.length ? `${snap.short.length} more short` : "none short"} />
        <Stat label="Companies on site" value={companies} sub={`${left} signed out today`} />
      </div>
      <section className="card p-5">
        <div className="flex items-baseline justify-between"><h2 className="font-bold">Trades today</h2><span className="text-xs text-slate-500">needed vs checked in</span></div>
        <ul className="mt-3 space-y-2">
          {snap.cover.map((c) => (
            <li key={c.trade} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,180px)_1fr_auto]">
              <span className="truncate">{c.trade}</span>
              <div className="relative order-last col-span-2 h-4 rounded bg-slate-100 sm:order-none sm:col-span-1 sm:h-5">
                {c.needed > 0 && <div className="absolute inset-y-0 left-0 rounded border-2 border-dashed border-slate-300" style={{ width: `${(c.needed / max) * 100}%` }} />}
                <div className={`absolute inset-y-1 left-0 rounded-sm ${{ covered: "bg-green-500", short: "bg-amber-400", missing: "bg-red-400", extra: "bg-slate-400" }[c.state]}`} style={{ width: `${(c.onSite / max) * 100}%` }} />
              </div>
              <span className={`w-24 text-right text-xs font-semibold ${{ covered: "text-green-700", short: "text-amber-700", missing: "text-red-600", extra: "text-slate-500" }[c.state]}`}>
                {c.state === "extra" ? `${c.onSite} (not planned)` : c.state === "covered" ? `${c.onSite}/${c.needed} ✓` : c.state === "missing" ? `0/${c.needed} missing` : `${c.onSite}/${c.needed}, ${c.short} short`}
              </span>
            </li>
          ))}
        </ul>
        {(snap.missing.length > 0 || snap.short.length > 0) && (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Short today: {[...snap.missing, ...snap.short].map((m) => `${m.short} ${m.trade.toLowerCase()}`).join(", ")}. Post a job for these trades and nearby workers who match get an alert.
          </p>
        )}
      </section>
    </>
  );
}

function Live({ f, site, snap }: { f: FirmState; site: ManagedSite; snap: Snap }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  const byCompany = useMemo(() => {
    const m = new Map<string, { w: SiteWorker; inAt: string }[]>();
    for (const c of snap.here) {
      const w = f.workers.find((x) => x.id === c.workerId);
      if (w) m.set(w.company, [...(m.get(w.company) ?? []), { w, inAt: c.inAt }]);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [snap.here, f.workers]);
  const out = f.checkIns.filter((c) => c.siteId === site.id && c.outAt);
  const notIn = f.workers.filter((w) => w.siteId === site.id && !snap.here.some((c) => c.workerId === w.id));
  const pastRolls = f.rollCalls.filter((r) => r.siteId === site.id && r.endedAt).reverse();

  const checkIn = (w: SiteWorker) => updateFirm((s) => ({ ...s, checkIns: [...s.checkIns, { id: newId(), siteId: site.id, workerId: w.id, inAt: new Date().toISOString(), outAt: null }] }));
  const signOut = (workerId: string) => updateFirm((s) => ({ ...s, checkIns: s.checkIns.map((c) => (c.siteId === site.id && c.workerId === workerId && !c.outAt ? { ...c, outAt: new Date().toISOString() } : c)) }));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500" />{snap.here.length} on site now</h2>
          <button className="btn-ghost !px-3 !py-1 !text-sm" onClick={() => downloadText(`${site.name} on site ${new Date().toISOString().slice(0, 16)}.csv`, [csvRow(["Name", "Trade", "Company", "Checked in", "Mobile"]), ...byCompany.flatMap(([, l]) => l.map(({ w, inAt }) => csvRow([w.name, w.trade, w.company, time(inAt), w.phone])))].join("\n"))}>Download list</button>
        </div>
        {byCompany.map(([name, list]) => (
          <div key={name} className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{company(name)} · {list.length}</h3>
            <ul className="mt-1 divide-y divide-slate-100">
              {list.map(({ w, inAt }) => (
                <li key={w.id} className="flex items-center gap-3 py-1.5 text-sm">
                  <Initials name={w.name} className="h-8 w-8 text-xs" />
                  <span className="flex-1"><span className="font-medium">{w.name}</span> <span className="text-slate-500">· {w.trade}{w.apprentice ? " · apprentice" : ""}</span></span>
                  <span className="text-xs text-slate-500">in {time(inAt)}</span>
                  <button className="text-xs text-slate-500 underline" onClick={() => signOut(w.id)}>Sign out</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!snap.here.length && <p className="mt-4 text-sm text-slate-500">Nobody has checked in yet today.</p>}
      </section>
      <aside className="space-y-3">
        <div className="card p-4 text-sm">
          <h3 className="font-semibold">How check-in works</h3>
          <p className="mt-1 text-slate-600">Workers tap Check in on their phone when they&apos;re inside the site boundary, or scan the QR code at the gate. They&apos;re signed out when they leave the boundary or tap Sign out.</p>
          <p className="mt-2 text-slate-600">The fire roll call uses this list, so nobody needs to find the paper signing-in book.</p>
        </div>
        <div className="card p-4 text-sm">
          <h3 className="font-semibold">Demo: check someone in</h3>
          <select className="input mt-2 !py-1.5" defaultValue="" onChange={(e) => { const w = notIn.find((x) => x.id === e.target.value); if (w) checkIn(w); e.target.value = ""; }}>
            <option value="" disabled>{notIn.length ? `${notIn.length} not on site` : "Everyone is on site"}</option>
            {notIn.map((w) => <option key={w.id} value={w.id}>{w.name}, {w.trade}</option>)}
          </select>
        </div>
        {out.length > 0 && (
          <div className="card p-4 text-sm">
            <h3 className="font-semibold">Signed out today</h3>
            <ul className="mt-1 space-y-1 text-slate-600">{out.map((c) => { const w = f.workers.find((x) => x.id === c.workerId); return <li key={c.id}>{w?.name} · {time(c.inAt)} to {time(c.outAt!)}</li>; })}</ul>
          </div>
        )}
        {pastRolls.length > 0 && (
          <div className="card p-4 text-sm">
            <h3 className="font-semibold">Roll calls</h3>
            <ul className="mt-1 space-y-1.5">
              {pastRolls.map((r) => {
                const c = rollCallCount(r.onSite, r.safe);
                const secs = Math.round((Date.parse(r.endedAt!) - Date.parse(r.startedAt)) / 1000);
                return <li key={r.id} className={c.missing.length ? "text-red-700" : "text-slate-600"}>{new Date(r.startedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}: {c.safe}/{c.total} accounted for in {Math.floor(secs / 60)}m {secs % 60}s{c.missing.length ? `, not found: ${c.missing.slice(0, 3).map((id) => f.workers.find((w) => w.id === id)?.name).join(", ")}${c.missing.length > 3 ? ` and ${c.missing.length - 3} more` : ""}` : ""}</li>;
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

function RollCallScreen({ f, site, rollId }: { f: FirmState; site: ManagedSite; rollId: string }) {
  const roll = f.rollCalls.find((r) => r.id === rollId)!;
  const [now, setNow] = useState(() => Date.now());
  const [q, setQ] = useState("");
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const c = rollCallCount(roll.onSite, roll.safe);
  const secs = Math.max(0, Math.round((now - Date.parse(roll.startedAt)) / 1000));
  const people = (ids: string[]) => ids.map((id) => f.workers.find((w) => w.id === id)!).filter(Boolean).filter((w) => !q || `${w.name} ${w.company} ${w.trade}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.company.localeCompare(b.company) || a.name.localeCompare(b.name));
  const mark = (id: string, safe: boolean) => updateFirm((s) => ({ ...s, rollCalls: s.rollCalls.map((r) => (r.id !== rollId ? r : { ...r, safe: safe ? [...new Set([...r.safe, id])] : r.safe.filter((x) => x !== id) })) }));
  const finish = () => updateFirm((s) => ({ ...s, rollCalls: s.rollCalls.map((r) => (r.id === rollId ? { ...r, endedAt: new Date().toISOString() } : r)) }));
  const cancel = () => updateFirm((s) => ({ ...s, rollCalls: s.rollCalls.filter((r) => r.id !== rollId) }));
  const done = c.missing.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white" role="dialog" aria-label="Fire roll call">
      <header className={`px-4 pb-4 pt-5 ${done ? "bg-green-700" : "bg-red-700"}`}>
        <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-80">Fire roll call · {site.name}</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">{c.safe} / {c.total} <span className="text-lg font-semibold opacity-90">accounted for</span></p>
            <p className="text-sm opacity-90">{done ? "Everyone is accounted for." : `${c.missing.length} still to find`} · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} since start</p>
          </div>
          <div className="flex flex-col gap-2">
            <button className="rounded-xl bg-white px-4 py-2 font-semibold text-slate-900" onClick={finish}>Finish</button>
            {roll.safe.length === 0 && <button className="text-xs underline opacity-80" onClick={cancel}>Cancel (started by mistake)</button>}
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto p-4">
        <input className="input !bg-slate-900 !text-white !border-slate-700" placeholder="Search name, trade or company" value={q} onChange={(e) => setQ(e.target.value)} />
        {c.missing.length > 0 && <h2 className="mt-4 text-xs font-semibold uppercase tracking-wide text-red-300">Not yet accounted for · tap when you see them</h2>}
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {people(c.missing).map((w) => (
            <li key={w.id} className="flex items-center gap-2 rounded-xl bg-slate-800 p-1.5 pr-2 ring-1 ring-red-500/50">
              <button className="flex min-w-0 flex-1 items-center gap-3 p-1.5 text-left active:scale-[0.99]" onClick={() => mark(w.id, true)}>
                <span className="h-6 w-6 shrink-0 rounded-full border-2 border-red-400" />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{w.name}</span><span className="block truncate text-xs text-slate-400">{w.trade} · {company(w.company)}</span></span>
              </button>
              <a href={`tel:${w.phone.replace(/\s/g, "")}`} className="rounded-lg bg-slate-700 px-2 py-1 text-xs">Call</a>
            </li>
          ))}
        </ul>
        {c.safe > 0 && <h2 className="mt-5 text-xs font-semibold uppercase tracking-wide text-green-300">Accounted for · {c.safe}</h2>}
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {people(roll.onSite.filter((id) => roll.safe.includes(id))).map((w) => (
            <li key={w.id}><button className="flex w-full items-center gap-3 rounded-xl bg-slate-900 p-2.5 text-left text-sm text-slate-300" onClick={() => mark(w.id, false)}>
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-500 text-xs text-white">✓</span>{w.name} <span className="text-slate-500">· {company(w.company)}</span>
            </button></li>
          ))}
        </ul>
        <p className="mt-6 text-center text-xs text-slate-500">Everyone checked in when the roll call started is listed. Tap a name again to undo.</p>
      </div>
    </div>
  );
}

function packState(p: ReceivedPack): { docs: ExpiryState; tickets: ExpiryState; missing: string[] } {
  const required = DOC_KINDS.filter((k) => k.required);
  const missing = required.filter((k) => !p.docs.some((d) => d.kind === k.kind)).map((k) => k.label);
  const docStates = p.docs.map((d) => (DOC_KINDS.find((k) => k.kind === d.kind)?.expires ? expiryState(d.expiry) : "ok"));
  return { docs: worstExpiry([...docStates, ...(missing.length ? ["missing" as const] : [])]), tickets: worstExpiry(p.workers.flatMap((w) => w.tickets.map((t) => expiryState(t.expiry)))), missing };
}

function Packs({ f }: { f: FirmState }) {
  const me = useDemo().profile?.fullName;
  const [open, setOpen] = useState<string | null>(null);
  // The demo account's own subcontractor pack shows here too once it has been shared, so both sides can be tried.
  const own: ReceivedPack[] = f.pack.shares.length ? [{
    id: "own", company: f.pack.company || me || "Your subcontractor pack", trade: "Shared from the Crew tools", contact: "", sharedAt: f.pack.shares[0].sharedAt,
    docs: f.pack.docs.map((d) => ({ kind: d.kind, title: d.title, expiry: d.expiry })), workers: f.crew.map((c) => ({ name: c.name, trade: c.trade, tickets: c.tickets })),
  }] : [];
  const packs = [...own, ...f.received];
  const rank = { expired: 0, missing: 1, expiring: 2, ok: 3 };
  const sorted = [...packs].sort((a, b) => rank[packState(a).docs] - rank[packState(b).docs]);
  return (
    <section className="card p-5">
      <h2 className="font-bold">Subcontractor compliance packs</h2>
      <p className="text-sm text-slate-500">Shared with you by subcontractors. Always the latest version, with problems at the top.</p>
      <ul className="mt-3 divide-y divide-slate-100">
        {sorted.map((p) => {
          const st = packState(p);
          const ticketIssues = p.workers.filter((w) => ["expired", "expiring"].includes(worstExpiry(w.tickets.map((t) => expiryState(t.expiry)))));
          return (
            <li key={p.id} className="py-3">
              <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === p.id ? null : p.id)}>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{p.company}</div>
                  <div className="text-sm text-slate-500">{p.trade}{p.contact && ` · ${p.contact}`} · {p.workers.length} workers · shared {formatDate(p.sharedAt)}</div>
                </div>
                <ExpiryPill state={st.docs} label={st.docs === "ok" ? "Documents in date" : st.docs === "expiring" ? "Insurance expiring" : st.docs === "expired" ? "Document expired" : `${st.missing.length} missing`} />
                {ticketIssues.length > 0 && <ExpiryPill state={st.tickets} label={`${ticketIssues.length} ticket${ticketIssues.length === 1 ? "" : "s"}`} />}
                <span className="text-slate-400">{open === p.id ? "▴" : "▾"}</span>
              </button>
              {open === p.id && (
                <div className="mt-3 grid gap-4 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Documents</h3>
                    <ul className="mt-1 space-y-1.5">
                      {p.docs.map((d, i) => <li key={i} className="flex items-center justify-between gap-2"><span>{d.title}</span>{d.expiry ? <ExpiryPill state={expiryState(d.expiry)} days={daysFrom(d.expiry)} /> : <ExpiryPill state="ok" label="On file" />}</li>)}
                      {st.missing.map((m) => <li key={m} className="flex items-center justify-between gap-2 text-slate-500"><span>{m}</span><ExpiryPill state="missing" /></li>)}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Workers&apos; tickets</h3>
                    <ul className="mt-1 space-y-1.5">
                      {p.workers.map((w, i) => { const ws = worstExpiry(w.tickets.map((t) => expiryState(t.expiry))); const soon = [...w.tickets].sort((a, b) => a.expiry.localeCompare(b.expiry))[0]; return (
                        <li key={i} className="flex items-center justify-between gap-2"><span>{w.name} <span className="text-slate-500">· {w.trade}</span></span><ExpiryPill state={ws} days={soon ? daysFrom(soon.expiry) : undefined} /></li>
                      ); })}
                      {!p.workers.length && <li className="text-slate-500">No workers listed.</li>}
                    </ul>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Social({ f, site }: { f: FirmState; site: ManagedSite }) {
  const [miles, setMiles] = useState(10);
  const people = f.workers.filter((w) => w.siteId === site.id);
  const asSv = (list: SiteWorker[]) => list.map((w) => ({ company: w.company, homeLat: w.lat, homeLng: w.lng, apprentice: w.apprentice, newEntrant: w.newEntrant, daysWorked: w.daysWorked }));
  const r = socialValue(site, asSv(people), miles);
  const companies = [...new Set(people.map((p) => p.company))].map((c) => ({ company: c, ...socialValue(site, asSv(people.filter((p) => p.company === c)), miles) })).sort((a, b) => b.workers - a.workers);
  const csv = () => downloadText(`${site.name} social value.csv`, [
    csvRow(["Site", site.name]), csvRow(["Postcode", site.postcode]), csvRow(["Local means within (miles)", miles]), csvRow(["Report date", new Date().toISOString().slice(0, 10)]), "",
    csvRow(["Measure", "Value"]),
    csvRow(["People who worked on site", r.workers]), csvRow(["Local people", r.localWorkers]), csvRow(["Local people %", r.localPercent]), csvRow(["Weeks worked by local people", r.localWeeks]),
    csvRow(["Apprentices", r.apprentices]), csvRow(["Apprentice weeks", r.apprenticeWeeks]), csvRow(["New entrants to construction", r.newEntrants]), csvRow(["Companies", r.companies]), csvRow(["Local companies", r.localCompanies]), csvRow(["Total weeks worked", r.totalWeeks]), "",
    csvRow(["Company", "People", "Local people", "Apprentices", "Weeks worked"]), ...companies.map((c) => csvRow([c.company, c.workers, c.localWorkers, c.apprentices, c.totalWeeks])),
  ].join("\n"));
  return (
    <section className="space-y-4">
      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="hidden text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 print:block">Intrades social value report</p>
            <h2 className="text-lg font-bold">Social value · {site.name}</h2>
            <p className="text-sm text-slate-500">{formatDate(site.startDate)} to {formatDate(new Date().toISOString().slice(0, 10))} · from site check-ins · {site.client}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <label className="text-sm text-slate-600">Local means within
              <select className="ml-1.5 rounded-lg border border-slate-200 px-2 py-1" value={miles} onChange={(e) => setMiles(Number(e.target.value))}>{[5, 10, 15, 25].map((m) => <option key={m} value={m}>{m} miles</option>)}</select>
            </label>
            <button className="btn-ghost !px-3 !py-1.5 !text-sm" onClick={csv}>Download CSV</button>
            <button className="btn-primary !px-3 !py-1.5 !text-sm" onClick={() => window.print()}>Print or save PDF</button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Local people" value={`${r.localPercent}%`} sub={`${r.localWorkers} of ${r.workers} live within ${miles} miles`} tone="good" />
          <Stat label="Local weeks worked" value={r.localWeeks} sub={`of ${r.totalWeeks} weeks in total`} />
          <Stat label="Apprentices" value={r.apprentices} sub={`${r.apprenticeWeeks} apprentice weeks`} />
          <Stat label="New entrants" value={r.newEntrants} sub="first construction job, or back after 6+ months out of work" />
        </div>
      </div>
      <div className="card overflow-x-auto p-5">
        <h3 className="font-bold">By company</h3>
        <table className="mt-2 w-full text-sm">
          <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-500"><th className="py-1.5">Company</th><th>People</th><th>Local</th><th>Apprentices</th><th>Weeks</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {companies.map((c) => <tr key={c.company}><td className="py-1.5">{company(c.company)}</td><td>{c.workers}</td><td>{c.localWorkers} ({c.localPercent}%)</td><td>{c.apprentices}</td><td>{c.totalWeeks}</td></tr>)}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">{r.localCompanies} of {r.companies} companies are local (most of their people on this site live within {miles} miles).</p>
      </div>
      <div className="text-xs text-slate-500">
        <p><b>How it&apos;s worked out:</b> every person who has checked in on this site, using the home postcode on their profile. A week is 5 days worked. Apprentice and new entrant status come from the worker&apos;s profile and their employer. These are the figures public clients ask for under the Social Value Act and frameworks such as the National TOMs; check which measures and local boundary your contract uses.</p>
        <div className="mt-2 print:hidden"><DemoNote>the people and days worked are made up.</DemoNote></div>
      </div>
    </section>
  );
}
