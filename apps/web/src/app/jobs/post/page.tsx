"use client";
import { Suspense, useState } from "react";
import { CredentialsCard, demoCredentials } from "@/components/Credentials";
import { useSearchParams } from "next/navigation";
import {
  PARKING_LABELS, TRADE_GROUPS, firmSlug, isoDate, passCode, reliability, shortNoticeAudience, startLabel, FIRST_DIBS_MILES, FIRST_DIBS_MINUTES,
  type JobPost, type Parking,
} from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { RoleNotice } from "@/components/FirmUI";
import { JobsTabs, HireSteps, UrgentTag } from "@/components/JobsUI";
import { useDemo, activeRole } from "@/lib/store";
import { useJobsState, postJob, demoOperatives, setApplicant, closePost, newId } from "@/lib/jobs";
import { lookupPostcode } from "@/lib/geo";

export default function PostPage() {
  return <RequireAccount><NavBar /><JobsTabs /><Suspense><Post /></Suspense></RequireAccount>;
}

const TICKETS = ["CSCS", "ECS card", "CPCS", "NPORS", "IPAF", "PASMA", "SSSTS", "SMSTS", "CISRS scaffolding", "Street works (NRSWA)", "First aid at work", "Asbestos awareness"];
const tomorrow = () => isoDate(new Date(Date.now() + 86_400_000));

function Post() {
  const s = useDemo();
  const st = useJobsState();
  const params = useSearchParams();
  const role = activeRole(s);
  const firmName = s.company?.name || (role === "main-contractor" ? "Your company" : `${s.profile?.fullName ?? "My"} Contracting`);
  const [urgent, setUrgent] = useState(params.get("urgent") === "1");
  const [trade, setTrade] = useState("General labourer");
  const [site, setSite] = useState("");
  const [postcode, setPostcode] = useState(s.profile?.postcode ?? "");
  const [rate, setRate] = useState(160);
  const [start, setStart] = useState(tomorrow());
  const [time, setTime] = useState("07:00");
  const [weeks, setWeeks] = useState(1);
  const [headcount, setHeadcount] = useState(2);
  const [tickets, setTickets] = useState<string[]>(["CSCS"]);
  const [parking, setParking] = useState<Parking>("street");
  const [parkingNote, setParkingNote] = useState("");
  const [walk, setWalk] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    try {
      const pl = await lookupPostcode(postcode);
      const id = `post-${newId()}`;
      const job: JobPost = {
        id, firm: firmName, firmId: firmSlug(firmName), siteId: null, site: site || `Site at ${pl.label}`, postcode: pl.label, lat: pl.lat, lng: pl.lng,
        trade, title: urgent ? `${headcount > 1 ? `${headcount} × ` : ""}${trade}, ${startLabel({ startDate: start, startTime: time }).toLowerCase()}` : trade,
        dayRate: rate, startDate: urgent ? start : start, startTime: time, weeks, headcount, filled: 0, tickets, parking, parkingNote,
        station: walk ? { name: "Nearest station", walkMinutes: Number(walk) } : null, shortNotice: urgent, postedAt: new Date().toISOString(), note,
      };
      const ops = demoOperatives(job);
      const aud = shortNoticeAudience(job, ops);
      const pool = urgent ? aud.first : [...aud.first, ...aud.later];
      postJob(job, pool.slice(0, urgent ? 4 : 3).map((o) => ({ name: o.name, trade: job.trade, miles: o.miles, cscs: o.cscs, booked: o.booked, kept: o.kept, firstDibs: urgent })));
      setMsg(urgent ? `Posted. Sent first to ${aud.first.length} available ${trade.toLowerCase()}s within ${FIRST_DIBS_MILES} miles; it opens to everyone in ${FIRST_DIBS_MINUTES} minutes.` : "Posted. It’s on the map and in Jobs now, and matching saved searches get an alert.");
      setSite(""); setNote("");
    } catch (err) { setMsg((err as Error).message); } finally { setBusy(false); }
  }

  const mine = st.posted;
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <RoleNotice forRole={role === "tradesperson" ? "contractor" : role} />
      <form onSubmit={submit} className="card space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Post a job</h2>
          <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            <button type="button" className={`rounded-lg px-3 py-1.5 ${!urgent ? "bg-white shadow" : "text-slate-500"}`} onClick={() => setUrgent(false)}>Standard</button>
            <button type="button" className={`rounded-lg px-3 py-1.5 ${urgent ? "bg-red-600 text-white shadow" : "text-slate-500"}`} onClick={() => { setUrgent(true); setStart(tomorrow()); }}>⚡ Short notice</button>
          </div>
        </div>
        {urgent && <p className="rounded-lg bg-red-50 p-2.5 text-red-800">Short-notice posts go first to available operatives within {FIRST_DIBS_MILES} miles, then to everyone after {FIRST_DIBS_MINUTES} minutes. Offer, induction and gate pass all happen in the app, so they can start {startLabel({ startDate: start, startTime: time }).toLowerCase()}.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="font-semibold">Trade</span>
            <select className="input mt-1" value={trade} onChange={(e) => setTrade(e.target.value)}>
              {TRADE_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.trades.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
            </select></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="font-semibold">People needed</span><input type="number" min={1} max={50} className="input mt-1" value={headcount} onChange={(e) => setHeadcount(Number(e.target.value))} /></label>
            <label className="block"><span className="font-semibold">Day rate (£)</span><input type="number" min={50} max={1000} step={5} className="input mt-1" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
          </div>
          <label className="block"><span className="font-semibold">Site name</span><input className="input mt-1" placeholder="e.g. Riverside flats, Block B" value={site} onChange={(e) => setSite(e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Site postcode</span><input className="input mt-1 uppercase" required value={postcode} onChange={(e) => setPostcode(e.target.value)} /></label>
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block"><span className="font-semibold">Start date</span><input type="date" className="input mt-1" min={isoDate(new Date())} value={start} onChange={(e) => setStart(e.target.value)} required /></label>
            <label className="block"><span className="font-semibold">Time</span><input type="time" className="input mt-1" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          </div>
          <label className="block"><span className="font-semibold">How long (weeks)</span><input type="number" min={1} max={104} className="input mt-1" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} /></label>
        </div>
        <div><span className="font-semibold">Tickets needed</span>
          <div className="mt-1 flex flex-wrap gap-1.5">{TICKETS.map((t) => {
            const on = tickets.includes(t);
            return <button key={t} type="button" onClick={() => setTickets(on ? tickets.filter((x) => x !== t) : [...tickets, t])} className={`chip text-xs ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300"}`}>{t}</button>;
          })}</div>
          <p className="mt-1 text-xs text-slate-500">{tickets.includes("CSCS") ? "Cleaning job that doesn't need a CSCS card? Untick CSCS so cleaners without a card can see it." : "No CSCS card needed: cleaners without a card will see this job too."}</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block"><span className="font-semibold">Parking</span>
            <select className="input mt-1" value={parking} onChange={(e) => setParking(e.target.value as Parking)}>
              {(Object.keys(PARKING_LABELS) as Parking[]).map((k) => <option key={k} value={k}>{PARKING_LABELS[k]}</option>)}
            </select></label>
          <label className="block"><span className="font-semibold">Parking details</span><input className="input mt-1" placeholder="e.g. Vans in the compound" value={parkingNote} onChange={(e) => setParkingNote(e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Walk from station (min)</span><input type="number" min={0} max={60} className="input mt-1" placeholder="Leave blank if none" value={walk} onChange={(e) => setWalk(e.target.value)} /></label>
        </div>
        <label className="block"><span className="font-semibold">Anything else</span><input className="input mt-1" placeholder="e.g. Paid weekly, CIS. Bring own hand tools." value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button className={urgent ? "btn w-full bg-red-600 text-white hover:bg-red-700" : "btn-brand w-full"} disabled={busy} type="submit">{urgent ? "⚡ Post short-notice job" : "Post job"}</button>
        {msg && <p className="text-slate-700">{msg}</p>}
      </form>

      <h2 className="pt-2 text-lg font-bold">Your posts</h2>
      {mine.length === 0 && <p className="card p-6 text-center text-sm text-slate-500">Nothing posted yet.</p>}
      {mine.map((j) => <PostCard key={j.id} job={j} />)}
    </main>
  );
}

function PostCard({ job }: { job: JobPost }) {
  const st = useJobsState();
  const [open, setOpen] = useState<string | null>(null);
  const apps = st.applicants.filter((a) => a.postId === job.id);
  return (
    <section className="card p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {job.shortNotice && <UrgentTag />}
          <h3 className="mt-1 font-semibold">{job.title} · £{job.dayRate}/day</h3>
          <p className="text-slate-500">{job.site}, {job.postcode} · {startLabel(job)} · {job.filled} of {job.headcount} filled</p>
        </div>
        <button className="text-xs text-slate-500 underline" onClick={() => closePost(job.id)}>Close post</button>
      </div>
      <ul className="mt-3 space-y-2">
        {apps.map((a) => {
          const rel = reliability(a.booked, a.kept);
          return (
            <li key={a.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <b>{a.name}</b> <span className="text-slate-500">· {a.trade} · {a.miles} mi · CSCS {a.cscs}</span>
                  <div className="text-xs text-slate-500">{rel.label}{a.booked ? ` (${rel.percent}%)` : ""}{a.firstDibs && " · available now, saw it first"}</div>
                </div>
                <div className="flex gap-2">
                  {a.stage === "applied" && <button className="btn-brand px-3 py-1.5 text-xs" onClick={() => { setApplicant(a.id, "offered"); setTimeout(() => setApplicant(a.id, "accepted"), 1200); }}>Offer the job</button>}
                  {a.stage === "offered" && <span className="text-xs text-slate-500">Offer sent, waiting…</span>}
                  {a.stage === "accepted" && <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setApplicant(a.id, "inducted")}>Demo: induction done</button>}
                  {a.stage === "inducted" && <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => setApplicant(a.id, "pass")}>🎫 Issue gate pass</button>}
                  {a.stage === "pass" && <span className="rounded-lg bg-green-50 px-2 py-1 font-mono text-xs font-bold text-green-800">✓ {passCode(a.id)}</span>}
                </div>
              </div>
              {a.stage !== "applied" && <div className="mt-2"><HireSteps stage={a.stage} /></div>}
              <button type="button" className="mt-2 text-xs font-semibold text-slate-600 underline" onClick={() => setOpen(open === a.id ? null : a.id)}>
                {open === a.id ? "Hide" : "🪪 Right to work and cards"}</button>
              {open === a.id && <div className="mt-2 rounded-lg bg-slate-50 p-3"><CredentialsCard compact c={demoCredentials({ id: a.id, trade: a.trade, cscsColour: a.cscs })} view="firm" name={a.name} /></div>}
            </li>
          );
        })}
        {!apps.length && <li className="text-slate-500">No applicants yet.</li>}
      </ul>
    </section>
  );
}
