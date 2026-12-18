"use client";
import Link from "next/link";
import { useState } from "react";
import { STAFF_ROLE_GROUPS, STAFF_VIEWS, STAFF_TOOL_LABELS, checkWorkEmail, seatsLeft, staffRole, FREE_STAFF_SEATS, TRADES } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, Initials, RoleNotice, Stat } from "@/components/FirmUI";
import { useFirm, newId, isoDay } from "@/lib/firm";
import { useTeam, updateTeam, type StaffSeat } from "@/lib/team";
import { useDemo, isPremium } from "@/lib/store";
import { MEMBERS } from "@/lib/network";

export default function TeamPage() {
  return <RequireAccount><NavBar /><Team /></RequireAccount>;
}

const INSPECTOR_TRADES = ["QC inspector", "Quality manager", "Health and safety advisor", "Health and safety manager", "Clerk of works", "Temporary works coordinator", "Fire safety inspector"];

function Team() {
  const s = useDemo();
  const f = useFirm();
  const t = useTeam();
  const [inviting, setInviting] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!t.hydrated || !f.hydrated) return null;
  const paid = isPremium(s) && s.profile?.role === "main-contractor";
  const left = seatsLeft(t.seats.length, paid);
  const siteName = (id: string) => f.sites.find((x) => x.id === id)?.name ?? id;
  const today = isoDay(new Date());

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <RoleNotice forRole="main-contractor" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your team</h1>
          <p className="text-sm text-slate-500">{t.companyName} · staff sign in with an @{t.domain} email</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setAdding(true)}>+ Add a visitor</button>
          <button className="btn-brand" onClick={() => setInviting(true)}>+ Invite staff</button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Staff logins" value={t.seats.length} sub={`${t.seats.filter((x) => x.status === "invited").length} invite(s) pending`} />
        <Stat label="Visitors" value={t.visitors.filter((v) => v.until >= today).length} sub="freelance QC and H&S" />
        <Stat label="Seats left" value={left === Infinity ? "∞" : left} tone={left === 0 ? "warn" : "good"} sub={paid ? "included in your plan" : `free plan: ${FREE_STAFF_SEATS} seats`} />
      </div>
      <div className="rounded-xl bg-slate-900 p-4 text-sm text-slate-200">
        <b className="text-white">Your company pays, your team uses it free.</b> Staff logins and visiting inspectors cost nothing extra on the Principal contractor plan. Each person sees only their sites and the tools for their role.
        {!paid && <> <Link href="/plans" className="font-semibold text-amber-300 underline">Start the free month</Link> for unlimited seats.</>}
      </div>

      {inviting && <Invite onClose={() => setInviting(false)} left={left} />}
      {adding && <AddVisitor onClose={() => setAdding(false)} />}

      <section className="card p-5">
        <h2 className="mb-2 text-lg font-bold">Staff</h2>
        {STAFF_ROLE_GROUPS.map((g) => {
          const seats = t.seats.filter((x) => staffRole(x.roleId)?.group === g.group);
          if (!seats.length) return null;
          return (
            <div key={g.group} className="mt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{g.group}</h3>
              <ul className="divide-y divide-slate-100">
                {seats.map((x) => <SeatRow key={x.id} seat={x} siteName={siteName} />)}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-bold">Visitors</h2>
        <p className="text-sm text-slate-500">Freelance or consultancy QC inspectors and H&S advisors. They keep their own Intrades profile and get inspection mode on the sites you choose, until the date you set.</p>
        <ul className="mt-2 divide-y divide-slate-100">
          {t.visitors.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="flex items-center gap-3"><Initials name={v.name} className="h-9 w-9 text-xs" />
                <span><b>{v.name}</b> · {v.trade}<span className="block text-xs text-slate-500">{v.company} · {v.siteIds.map(siteName).join(", ")} · {v.until >= today ? `until ${v.until}` : "access ended"}</span></span></span>
              <span className="flex gap-3 text-sm">
                {v.memberId && <Link href={`/people/${v.memberId}`} className="underline">Profile</Link>}
                <Link href={`/team/view/${v.id}`} className="font-semibold underline">Preview their login</Link>
                <button className="text-slate-500 underline" onClick={() => updateTeam((st) => ({ ...st, visitors: st.visitors.filter((y) => y.id !== v.id) }))}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-bold">Every staff title and what they see</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {STAFF_ROLE_GROUPS.map((g) => (
            <div key={g.group}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{g.group}</h3>
              <ul className="mt-1 space-y-1.5 text-sm">{g.roles.map((r) => <li key={r.id}><b>{r.title}</b> <span className="text-slate-500">· {r.does}</span><span className="block text-xs text-slate-400">{STAFF_VIEWS[r.view].label}: {STAFF_VIEWS[r.view].tools.map((x) => STAFF_TOOL_LABELS[x]).join(", ")}</span></li>)}</ul>
            </div>
          ))}
        </div>
      </details>
      <DemoNote>the company, staff and visitors are made up. Invites aren&apos;t emailed; use &quot;Mark accepted&quot; to see a seat go live.</DemoNote>
    </main>
  );
}

function SeatRow({ seat, siteName }: { seat: StaffSeat; siteName: (id: string) => string }) {
  const role = staffRole(seat.roleId);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <span className="flex items-center gap-3"><Initials name={seat.name} className="h-9 w-9 text-xs" />
        <span><b>{seat.name}</b> · {role?.title}
          <span className="block text-xs text-slate-500">{seat.email} · {seat.siteIds.map(siteName).join(", ") || "no sites"}</span></span></span>
      <span className="flex items-center gap-3 text-sm">
        {seat.status === "invited" ? <><span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Invite sent</span>
          <button className="text-xs underline" onClick={() => updateTeam((st) => ({ ...st, seats: st.seats.map((y) => (y.id === seat.id ? { ...y, status: "active" } : y)) }))}>Mark accepted (demo)</button></>
          : <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Active</span>}
        <Link href={`/team/view/${seat.id}`} className="font-semibold underline">Preview their login</Link>
        <button className="text-slate-500 underline" onClick={() => updateTeam((st) => ({ ...st, seats: st.seats.filter((y) => y.id !== seat.id) }))}>Remove</button>
      </span>
    </li>
  );
}

function SitePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const f = useFirm();
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {f.sites.map((s) => <label key={s.id} className="flex items-center gap-1.5"><input type="checkbox" checked={value.includes(s.id)} onChange={(e) => onChange(e.target.checked ? [...value, s.id] : value.filter((x) => x !== s.id))} />{s.name}</label>)}
    </div>
  );
}

function Invite({ onClose, left }: { onClose: () => void; left: number }) {
  const t = useTeam();
  const f = useFirm();
  const [form, setForm] = useState({ name: "", email: "", roleId: "site-manager", siteIds: f.sites.slice(0, 1).map((s) => s.id), gangTrade: "General labourer" });
  const [err, setErr] = useState("");
  const role = staffRole(form.roleId);
  function send(e: React.FormEvent) {
    e.preventDefault();
    if (left <= 0) return setErr(`The free plan includes ${FREE_STAFF_SEATS} staff logins. Start the Principal contractor plan for unlimited seats.`);
    const check = checkWorkEmail(form.email, t.domain);
    if (!check.ok) return setErr(check.reason);
    if (t.seats.some((x) => x.email === form.email.trim().toLowerCase())) return setErr("That person already has a login.");
    updateTeam((st) => ({ ...st, seats: [...st.seats, { id: newId(), name: form.name.trim(), email: form.email.trim().toLowerCase(), roleId: form.roleId, siteIds: form.siteIds, status: "invited", invitedAt: new Date().toISOString(), gangTrade: role?.view === "foreman" ? form.gangTrade : "" }] }));
    onClose();
  }
  return (
    <form onSubmit={send} className="card grid gap-3 border-2 border-amber-300 p-5 sm:grid-cols-2">
      <h2 className="text-lg font-bold sm:col-span-2">Invite a member of staff</h2>
      <div><label className="label" htmlFor="sn">Name</label><input id="sn" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      <div><label className="label" htmlFor="se">Work email</label><input id="se" className="input" type="email" required placeholder={`name@${t.domain}`} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="sr">Job title</label>
        <select id="sr" className="input" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
          {STAFF_ROLE_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</optgroup>)}
        </select>
        {role && <p className="mt-1 text-xs text-slate-500">{role.does}. Sees: {STAFF_VIEWS[role.view].tools.map((x) => STAFF_TOOL_LABELS[x]).join(", ")}.</p>}
      </div>
      {role?.view === "foreman" && <div className="sm:col-span-2"><label className="label" htmlFor="sg">Their gang&apos;s trade</label><select id="sg" className="input" value={form.gangTrade} onChange={(e) => setForm({ ...form, gangTrade: e.target.value })}>{TRADES.map((x) => <option key={x}>{x}</option>)}</select></div>}
      <div className="sm:col-span-2"><span className="label">Sites</span><SitePicker value={form.siteIds} onChange={(siteIds) => setForm({ ...form, siteIds })} /></div>
      {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      <div className="flex gap-2 sm:col-span-2"><button className="btn-brand">Send invite</button><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button></div>
    </form>
  );
}

function AddVisitor({ onClose }: { onClose: () => void }) {
  const f = useFirm();
  const t = useTeam();
  const freelancers = MEMBERS.filter((m) => m.trades.some((x) => INSPECTOR_TRADES.includes(x)) && !t.visitors.some((v) => v.memberId === m.id));
  const [form, setForm] = useState(() => ({ memberId: "", name: "", email: "", trade: "QC inspector", company: "Freelance", siteIds: f.sites.map((s) => s.id), until: isoDay(new Date(Date.now() + 30 * 864e5)) }));
  const pick = (id: string) => {
    const m = MEMBERS.find((x) => x.id === id);
    setForm(m ? { ...form, memberId: m.id, name: m.name, trade: m.trades.find((x) => INSPECTOR_TRADES.includes(x)) ?? form.trade, company: "Freelance" } : { ...form, memberId: "" });
  };
  return (
    <form className="card grid gap-3 border-2 border-sky-300 p-5 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      updateTeam((st) => ({ ...st, visitors: [...st.visitors, { id: "v-" + newId(), name: form.name.trim(), email: form.email.trim(), trade: form.trade, company: form.company.trim() || "Freelance", memberId: form.memberId, siteIds: form.siteIds, until: form.until, addedAt: new Date().toISOString() }] }));
      onClose();
    }}>
      <h2 className="text-lg font-bold sm:col-span-2">Add a visiting inspector</h2>
      {freelancers.length > 0 && (
        <div className="sm:col-span-2"><span className="label">On Intrades</span>
          <div className="flex flex-wrap gap-2">{freelancers.map((m) => <button type="button" key={m.id} onClick={() => pick(m.id)} className={`rounded-xl border px-3 py-2 text-left text-sm ${form.memberId === m.id ? "border-sky-400 bg-sky-50" : "border-slate-200"}`}><b>{m.name}</b><span className="block text-xs text-slate-500">{m.headline} · {m.area} · {m.years} yrs</span></button>)}</div>
        </div>
      )}
      <div><label className="label" htmlFor="vn">Name</label><input id="vn" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, memberId: "" })} /></div>
      <div><label className="label" htmlFor="ve">Email</label><input id="ve" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Any email: they're not staff" /></div>
      <div><label className="label" htmlFor="vt">Role</label><select id="vt" className="input" value={form.trade} onChange={(e) => setForm({ ...form, trade: e.target.value })}>{INSPECTOR_TRADES.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div><label className="label" htmlFor="vc">Company or consultancy</label><input id="vc" className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
      <div className="sm:col-span-2"><span className="label">Sites</span><SitePicker value={form.siteIds} onChange={(siteIds) => setForm({ ...form, siteIds })} /></div>
      <div><label className="label" htmlFor="vu">Access until</label><input id="vu" className="input" type="date" value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} /></div>
      <div className="flex items-end gap-2"><button className="btn-brand">Add visitor</button><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button></div>
    </form>
  );
}
