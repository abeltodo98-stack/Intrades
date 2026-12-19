"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { sharedSites, mutualConnections, degree, endorsementCounts } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { Avatar, ProBadge, PersonLine, fmtMonth, weeks } from "@/components/NetworkUI";
import { useDemo, activeRole } from "@/lib/store";
import { CredentialsCard, demoCredentials } from "@/components/Credentials";
import { ME, member, company, useNetwork, graphOf, isConnected, isPending, canReach, sendRequest, askIntro, endorse, connectionsOf } from "@/lib/network";

export default function PersonPage() {
  return <RequireAccount><NavBar /><Person /></RequireAccount>;
}

function Person() {
  const { id } = useParams<{ id: string }>();
  const s = useDemo();
  const n = useNetwork();
  const m = member(id);
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"" | "connect" | "intro">("");
  const [via, setVia] = useState("");
  if (!m) return <main className="p-6 text-slate-600">Person not found. <Link href="/network" className="underline">Back to your network</Link></main>;

  const p = s.profile!;
  const graph = graphOf(n);
  const shared = sharedSites(p.history, m.history);
  const mutual = mutualConnections(graph, ME, m.id);
  const d = degree(graph, ME, m.id);
  const connected = isConnected(n, m.id);
  const pending = isPending(n, m.id);
  const reach = canReach(s, n, m.id);
  const co = m.companyId ? company(m.companyId) : undefined;
  const endorsements = endorsementCounts(n.endorsements, m.id);
  const mine = (skill: string) => n.endorsements.some((e) => e.from === ME && e.to === m.id && e.skill === skill);
  const introAsked = n.intros.find((i) => i.to === m.id && i.status !== "accepted");
  const first = m.name.split(" ")[0];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div className="text-sm"><Link href="/network" className="text-slate-500 hover:text-slate-800">← Network</Link></div>
      <section className="card p-5">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <Avatar name={m.name} size={96} />
          <div className="flex-1 text-center sm:text-left">
            <h1 className="flex items-center justify-center gap-2 text-2xl font-bold sm:justify-start">{m.name}{m.premium && <ProBadge />}</h1>
            <p className="text-slate-700"><b>{m.headline}</b>{co && <> at <Link href={`/companies/${co.id}`} className="underline">{co.name}</Link></>} · {m.years} years</p>
            <p className="text-sm text-slate-500">{m.area} · {m.postcode.split(" ")[0]} · {connected ? "Connected" : d === 2 ? "2nd connection" : "Not in your network yet"}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {m.cscsVerified && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">✓ CSCS verified</span>}
              {m.availableNow && <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">🟢 Available now</span>}
              {m.ownTransport && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">🚗 Own transport</span>}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {connected ? <span className="btn-ghost opacity-70">✓ Connected</span>
            : pending ? <span className="btn-ghost opacity-70">Request sent</span>
            : reach.ok ? <button className="btn-primary" onClick={() => setMode(mode === "connect" ? "" : "connect")}>Connect</button>
            : <Link href="/plans" className="btn-brand">Monthly limit reached</Link>}
          {reach.ok ? <Link href={`/messages/${m.id}`} className="btn-ghost">Message</Link> : null}
          {!connected && !pending && mutual.length > 0 && (introAsked
            ? <span className="btn-ghost opacity-70">Introduction asked</span>
            : <button className="btn-ghost" onClick={() => { setMode(mode === "intro" ? "" : "intro"); setVia(mutual[0]); }}>🤝 Introduce me</button>)}
        </div>
        {reach.counts && reach.remaining != null && (
          <p className="mt-2 text-xs text-slate-500">Free plan: contacting {first} uses 1 of your {reach.remaining} remaining new contacts this month. <Link href="/plans" className="underline">Unlimited with Premium</Link></p>
        )}

        {mode === "connect" && (
          <form className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); sendRequest(m.id, note.trim(), p.mainTrade, shared.length > 0); setMode(""); setNote(""); }}>
            <label className="label" htmlFor="note">Add a note (optional)</label>
            <textarea id="note" className="input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={shared.length ? `We were both at ${shared[0].site}…` : "Say how you know each other"} />
            <button className="btn-primary">Send request</button>
          </form>
        )}
        {mode === "intro" && (
          <form className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); askIntro(m.id, via, note.trim()); setMode(""); setNote(""); }}>
            <p className="text-sm text-slate-600">Ask a mutual connection to introduce you. They’ll pass your note on to {first}.</p>
            <label className="label" htmlFor="via">Ask</label>
            <select id="via" className="input" value={via} onChange={(e) => setVia(e.target.value)}>
              {mutual.map((x) => <option key={x} value={x}>{member(x)?.name}</option>)}
            </select>
            <label className="label" htmlFor="intro-note">Why you’d like to meet {first}</label>
            <textarea id="intro-note" className="input" rows={2} required maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`I’m looking for work as a ${p.mainTrade || "operative"} near ${m.area}…`} />
            <button className="btn-primary">Ask for an introduction</button>
          </form>
        )}
      </section>

      <CredentialsCard c={demoCredentials({ id: m.id, trade: m.headline, cscsVerified: m.cscsVerified })} view={activeRole(s) === "tradesperson" ? "peer" : "firm"} name={m.name} />

      {shared.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">Where you worked together</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {shared.map((x) => <li key={x.site + x.from}><b>{x.site}</b> · {x.postcode} · {fmtMonth(x.from)} to {fmtMonth(x.to)} ({weeks(x.days)})</li>)}
          </ul>
        </section>
      )}

      <section className="card p-5">
        <div className="flex items-baseline justify-between"><h2 className="font-bold">Trades and endorsements</h2>{connected && <span className="text-xs text-slate-500">Tap to endorse</span>}</div>
        <p className="mt-0.5 text-xs text-slate-500">Endorsements come from connections who vouch for a trade. They’re a lighter step before full reviews.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {m.trades.map((t) => {
            const c = endorsements.find((e) => e.skill === t)?.count ?? 0;
            const on = mine(t);
            return (
              <li key={t}>
                <button disabled={!connected} onClick={() => endorse(m.id, t)}
                  className={`chip text-sm ${on ? "border-amber-400 bg-amber-50 font-semibold text-amber-900" : "border-slate-200"} ${connected ? "hover:border-amber-400" : "cursor-default"}`}>
                  {on ? "👍" : "＋"} {t}{c > 0 && <span className="rounded-full bg-slate-900 px-1.5 text-xs text-white">{c}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {!connected && <p className="mt-2 text-xs text-slate-500">Connect with {first} to endorse their trades.</p>}
      </section>

      {m.history.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">Work history</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {m.history.map((h) => <li key={h.site} className="py-2"><b>{h.site}</b><div className="text-slate-500">{h.trade} · {h.contractor} · {fmtMonth(h.from)} to {fmtMonth(h.to)}</div></li>)}
          </ul>
        </section>
      )}

      {mutual.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">Mutual connections ({mutual.length})</h2>
          <ul className="mt-2 divide-y divide-slate-100">{mutual.map((x) => <li key={x} className="py-2"><PersonLine p={member(x)!} /></li>)}</ul>
        </section>
      )}
      <p className="text-xs text-slate-500">{connectionsOf(m.id, n).length} connections. Demo: {first} is an example member.</p>
    </main>
  );
}
