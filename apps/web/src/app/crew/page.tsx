"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { TRADES, daysFrom, distanceMiles, expiryState, worstExpiry, formatDate } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { CREW_TABS, DemoNote, ExpiryPill, Initials, RoleNotice, Stat, SubTabs } from "@/components/FirmUI";
import { useFirm, updateFirm, newId, isoDay, type CrewMember } from "@/lib/firm";
import { lookupPostcode, type Place } from "@/lib/geo";

const CrewMap = dynamic(() => import("@/components/CrewMap").then((m) => m.CrewMap), { ssr: false });

type Filter = "all" | "free" | "soon" | "on-site" | "tickets";
const STATUS_COLOUR: Record<CrewMember["status"], string> = { free: "#16a34a", "free-from": "#f59e0b", "on-site": "#64748b" };

export default function CrewPage() {
  return <RequireAccount><NavBar /><Crew /></RequireAccount>;
}

/** When a crew member is next free, as a date (today if free now). */
function freeDate(c: CrewMember) {
  return c.status === "free" ? isoDay(new Date()) : c.status === "free-from" ? c.freeFrom : "";
}

function statusText(c: CrewMember) {
  if (c.status === "free") return "Free now";
  if (c.status === "free-from") return daysFrom(c.freeFrom) <= 0 ? "Free now" : `Free from ${formatDate(c.freeFrom)}`;
  return `On site${c.site ? ` at ${c.site}` : ""}`;
}

function Crew() {
  const f = useFirm();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [trade, setTrade] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [site, setSite] = useState<Place | null>(null);
  const [sitePc, setSitePc] = useState("");
  const [siteErr, setSiteErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [offering, setOffering] = useState(false);

  const ticketState = (c: CrewMember) => worstExpiry(c.tickets.map((t) => expiryState(t.expiry)));
  const isFreeSoon = (c: CrewMember) => c.status === "free-from" && daysFrom(c.freeFrom) <= 14;

  const counts = useMemo(() => ({
    free: f.crew.filter((c) => c.status === "free" || (c.status === "free-from" && daysFrom(c.freeFrom) <= 0)).length,
    soon: f.crew.filter(isFreeSoon).length,
    onSite: f.crew.filter((c) => c.status === "on-site").length,
    tickets: f.crew.filter((c) => ["expired", "expiring"].includes(ticketState(c))).length,
  }), [f.crew]);

  const list = useMemo(() => {
    let l = f.crew.filter((c) => !trade || c.trade === trade);
    if (filter === "free") l = l.filter((c) => c.status === "free" || (c.status === "free-from" && daysFrom(c.freeFrom) <= 0));
    if (filter === "soon") l = l.filter(isFreeSoon);
    if (filter === "on-site") l = l.filter((c) => c.status === "on-site");
    if (filter === "tickets") l = l.filter((c) => ["expired", "expiring"].includes(ticketState(c)));
    const withDist = l.map((c) => ({ c, miles: site ? distanceMiles(site, c) : null }));
    return withDist.sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0) || (freeDate(a.c) || "9").localeCompare(freeDate(b.c) || "9"));
  }, [f.crew, filter, trade, site]);

  const points = useMemo(() => list.map(({ c }) => ({ id: c.id, lat: c.lat, lng: c.lng, label: `${c.name}, ${c.trade}`, colour: STATUS_COLOUR[c.status], selected: selected.includes(c.id) })), [list, selected]);
  const pick = useCallback((id: string) => setOpen(id), []);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const trades = [...new Set(f.crew.map((c) => c.trade))].sort();

  async function findSite(e: React.FormEvent) {
    e.preventDefault();
    setSiteErr("");
    try { setSite(sitePc.trim() ? await lookupPostcode(sitePc) : null); } catch (err) { setSiteErr((err as Error).message); }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 p-4">
      <RoleNotice forRole="contractor" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your crew</h1>
          <p className="text-sm text-slate-500">Who&apos;s free, where they live and whose tickets need renewing.</p>
        </div>
        <SubTabs tabs={CREW_TABS} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <button onClick={() => setFilter(filter === "free" ? "all" : "free")} className="text-left"><Stat label="Free now" value={counts.free} tone="good" sub="Tap to show" /></button>
        <button onClick={() => setFilter(filter === "soon" ? "all" : "soon")} className="text-left"><Stat label="Free in 2 weeks" value={counts.soon} tone="warn" sub="Finishing a job soon" /></button>
        <button onClick={() => setFilter(filter === "on-site" ? "all" : "on-site")} className="text-left"><Stat label="On site" value={counts.onSite} sub={`of ${f.crew.length} in your crew`} /></button>
        <button onClick={() => setFilter(filter === "tickets" ? "all" : "tickets")} className="text-left"><Stat label="Tickets to renew" value={counts.tickets} tone={counts.tickets ? "bad" : "good"} sub="Expired or within 60 days" /></button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
            {(["all", "free", "soon", "on-site", "tickets"] as Filter[]).map((k) => (
              <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700"}`}>
                {{ all: "Everyone", free: "Free now", soon: "Free soon", "on-site": "On site", tickets: "Tickets expiring" }[k]}
              </button>
            ))}
            <select className="ml-auto rounded-full border border-slate-200 bg-white px-3 py-1 text-sm" value={trade} onChange={(e) => setTrade(e.target.value)} aria-label="Trade">
              <option value="">All trades</option>
              {trades.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={list.length > 0 && list.every(({ c }) => selected.includes(c.id))}
              onChange={(e) => setSelected(e.target.checked ? [...new Set([...selected, ...list.map(({ c }) => c.id)])] : selected.filter((id) => !list.some(({ c }) => c.id === id)))} /> Select all shown</label>
            <div className="flex gap-2">
              <button className="btn-ghost !px-3 !py-1.5 !text-sm" onClick={() => setAdding(true)}>+ Add worker</button>
              <button className="btn-brand !px-3 !py-1.5 !text-sm" disabled={!selected.length} onClick={() => setOffering(true)}>Send job offer{selected.length ? ` to ${selected.length}` : ""}</button>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {list.map(({ c, miles }) => {
              const ts = ticketState(c);
              const soonest = [...c.tickets].sort((a, b) => a.expiry.localeCompare(b.expiry))[0];
              return (
                <li key={c.id} className={`flex items-center gap-3 px-3 py-2.5 ${open === c.id ? "bg-amber-50/60" : ""}`}>
                  <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.name}`} />
                  <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setOpen(open === c.id ? null : c.id)}>
                    <Initials name={c.name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{c.name} <span className="font-normal text-slate-500">· {c.trade}</span></div>
                      <div className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
                        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOUR[c.status] }} />{statusText(c)}</span>
                        <span>· {c.homePostcode.split(" ")[0]}{miles != null && `, ${miles.toFixed(1)} mi from site`}</span>
                      </div>
                    </div>
                  </button>
                  {ts !== "ok" && soonest && <ExpiryPill state={ts} days={daysFrom(soonest.expiry)} label={ts === "expired" ? `${soonest.name} expired` : `${soonest.name} ${daysFrom(soonest.expiry)}d`} />}
                </li>
              );
            })}
            {!list.length && <li className="p-6 text-center text-sm text-slate-500">Nobody matches. Try another filter.</li>}
          </ul>
        </section>

        <aside className="space-y-3">
          <div className="card overflow-hidden">
            <form onSubmit={findSite} className="flex gap-2 border-b border-slate-100 p-3">
              <input className="input !py-1.5" placeholder="Site postcode, to see travel" value={sitePc} onChange={(e) => setSitePc(e.target.value)} />
              <button className="btn-primary !px-3 !py-1.5 !text-sm">Show</button>
            </form>
            {siteErr && <p className="px-3 pt-2 text-xs text-red-600">{siteErr}</p>}
            <div className="h-72"><CrewMap points={points} site={site} onPick={pick} /></div>
            <div className="flex gap-3 p-2.5 text-xs text-slate-600">
              {(["free", "free-from", "on-site"] as const).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOUR[k] }} />{{ free: "Free", "free-from": "Free soon", "on-site": "On site" }[k]}</span>)}
            </div>
          </div>
          {open && <CrewCard c={f.crew.find((c) => c.id === open)!} onClose={() => setOpen(null)} />}
          <DemoNote>crew members are made-up people. Workers&apos; status and tickets will come live from their own profiles once they join your crew.</DemoNote>
        </aside>
      </div>

      {adding && <AddWorker onClose={() => setAdding(false)} />}
      {offering && <OfferForm recipients={f.crew.filter((c) => selected.includes(c.id))} onClose={() => setOffering(false)} onSent={() => { setSelected([]); router.push("/crew/offers"); }} />}
    </main>
  );
}

function CrewCard({ c, onClose }: { c: CrewMember; onClose: () => void }) {
  if (!c) return null;
  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <Initials name={c.name} className="h-12 w-12" />
        <div className="flex-1">
          <div className="font-bold">{c.name}</div>
          <div className="text-sm text-slate-600">{c.trade} · {c.cscsCard} CSCS</div>
          <div className="text-sm text-slate-500">{statusText(c)} · £{c.dayRate}/day</div>
        </div>
        <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">✕</button>
      </div>
      <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Tickets</h3>
      <ul className="mt-1 space-y-1.5">
        {c.tickets.map((t) => (
          <li key={t.name} className="flex items-center justify-between text-sm"><span>{t.name} <span className="text-slate-400">· {formatDate(t.expiry)}</span></span><ExpiryPill state={expiryState(t.expiry)} days={daysFrom(t.expiry)} /></li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="btn-ghost !px-3 !py-1.5 !text-sm">Call {c.phone}</a>
        <select className="rounded-xl border border-slate-200 px-2 py-1.5 text-sm" value={c.status} aria-label="Status"
          onChange={(e) => updateFirm((s) => ({ ...s, crew: s.crew.map((x) => (x.id === c.id ? { ...x, status: e.target.value as CrewMember["status"], freeFrom: e.target.value === "free-from" ? x.freeFrom || isoDay(new Date(Date.now() + 7 * 864e5)) : "" } : x)) }))}>
          <option value="free">Free now</option><option value="free-from">Free soon</option><option value="on-site">On site</option>
        </select>
        <button className="text-sm text-red-600 underline" onClick={() => { updateFirm((s) => ({ ...s, crew: s.crew.filter((x) => x.id !== c.id) })); onClose(); }}>Remove from crew</button>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} aria-label="Close" className="text-slate-400">✕</button></div>
        {children}
      </div>
    </div>
  );
}

function AddWorker({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: "", trade: "General labourer", phone: "", postcode: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await lookupPostcode(form.postcode);
      updateFirm((s) => ({ ...s, crew: [...s.crew, { id: newId(), name: form.name.trim(), trade: form.trade, phone: form.phone, homePostcode: p.label, lat: p.lat, lng: p.lng, status: "free", site: "", freeFrom: "", cscsCard: "", tickets: [], dayRate: 0 }] }));
      onClose();
    } catch (er) { setErr((er as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Add a worker to your crew" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div><label className="label">Name</label><input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label">Trade</label><select className="input" value={form.trade} onChange={(e) => setForm({ ...form, trade: e.target.value })}>{TRADES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Mobile</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Home postcode</label><input required className="input" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} /></div>
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <p className="text-xs text-slate-500">In the full app you add people from their Intrades profile, and their tickets and status update themselves.</p>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Adding…" : "Add to crew"}</button>
      </form>
    </Modal>
  );
}

function OfferForm({ recipients, onClose, onSent }: { recipients: CrewMember[]; onClose: () => void; onSent: () => void }) {
  const f = useFirm();
  const trades = [...new Set(recipients.map((r) => r.trade))];
  const [form, setForm] = useState(() => ({ site: f.sites[0]?.name ?? "", postcode: f.sites[0]?.postcode ?? "", trade: trades.length === 1 ? trades[0] : trades.join(" / "), start: isoDay(new Date(Date.now() + 3 * 864e5)), weeks: 4, dayRate: 200, note: "" }));
  const accepts = (r: CrewMember, i: number) => r.status !== "on-site" && i % 4 !== 3;
  const lapsed = recipients.filter((r) => r.tickets.some((t) => expiryState(t.expiry) === "expired"));
  function send(e: React.FormEvent) {
    e.preventDefault();
    const id = newId();
    updateFirm((s) => ({ ...s, offers: [{ id, ...form, sentAt: new Date().toISOString(), replies: recipients.map((r) => ({ workerId: r.id, status: "sent", at: "" })) }, ...s.offers] }));
    // Demo: replies arrive over the next few seconds, as they would by push notification.
    recipients.forEach((r, i) => {
      setTimeout(() => updateFirm((s) => ({
        ...s,
        offers: s.offers.map((o) => (o.id !== id ? o : { ...o, replies: o.replies.map((x) => (x.workerId !== r.id || x.status !== "sent" ? x : { ...x, status: accepts(r, i) ? "accepted" : "declined", at: new Date().toISOString() })) })),
        // Anyone who accepts is booked onto that site.
        crew: accepts(r, i) && s.offers.some((o) => o.id === id) ? s.crew.map((c) => (c.id === r.id ? { ...c, status: "on-site", site: form.site, freeFrom: "" } : c)) : s.crew,
      })), 2500 + i * 1800);
    });
    onSent();
  }
  return (
    <Modal title={`Job offer to ${recipients.length} ${recipients.length === 1 ? "worker" : "workers"}`} onClose={onClose}>
      <div className="mb-3 flex flex-wrap gap-1.5">{recipients.map((r) => <span key={r.id} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs">{r.name}</span>)}</div>
      <form onSubmit={send} className="space-y-3">
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <div><label className="label">Site</label><input required className="input" list="offer-sites" value={form.site} onChange={(e) => { const m = f.sites.find((x) => x.name === e.target.value); setForm({ ...form, site: e.target.value, postcode: m?.postcode ?? form.postcode }); }} />
            <datalist id="offer-sites">{f.sites.map((x) => <option key={x.id} value={x.name} />)}</datalist></div>
          <div><label className="label">Postcode</label><input required className="input" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} /></div>
        </div>
        <div><label className="label">Trade</label><input required className="input" value={form.trade} onChange={(e) => setForm({ ...form, trade: e.target.value })} /></div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="label">Start</label><input type="date" required className="input" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div>
          <div><label className="label">Weeks</label><input type="number" min={1} required className="input" value={form.weeks} onChange={(e) => setForm({ ...form, weeks: Number(e.target.value) })} /></div>
          <div><label className="label">Day rate £</label><input type="number" min={0} required className="input" value={form.dayRate} onChange={(e) => setForm({ ...form, dayRate: Number(e.target.value) })} /></div>
        </div>
        <div><label className="label">Message</label><textarea className="input" rows={3} placeholder="Start time, parking, PPE, who to ask for" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
        {lapsed.length > 0 && <p className="rounded-xl bg-red-50 p-2.5 text-sm text-red-800">{lapsed.map((r) => r.name).join(", ")} {lapsed.length === 1 ? "has" : "have"} an expired ticket. Most principal contractors will turn them away at the gate until it&apos;s renewed.</p>}
        <p className="text-xs text-slate-500">Each worker gets the offer on their phone and can accept or decline with one tap. You can see every reply on the Job offers tab.</p>
        <button className="btn-brand w-full">Send to {recipients.length}</button>
      </form>
    </Modal>
  );
}
