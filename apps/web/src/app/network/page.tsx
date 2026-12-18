"use client";
import Link from "next/link";
import { useState } from "react";
import { sharedSites, suggestConnections, mutualConnections } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { PersonLine, Locked, weeks, Avatar, NetworkTabs } from "@/components/NetworkUI";
import { useDemo, update, demoHistory } from "@/lib/store";
import {
  ME, MEMBERS, member, useNetwork, graphOf, isPending, accessFor, canReach, outreachUsed, timeAgo,
  acceptRequest, ignoreRequest, sendRequest, dismissSuggestion, company, viewsThisWeek,
} from "@/lib/network";

export default function NetworkPage() {
  return <RequireAccount><NavBar /><Network /></RequireAccount>;
}

function Network() {
  const s = useDemo();
  const n = useNetwork();
  const p = s.profile!;
  const graph = graphOf(n);
  const access = accessFor(s);
  const me = { id: ME, history: p.history };
  const suggestions = suggestConnections(me, MEMBERS, graph, [...n.dismissed, ...n.sent.map((r) => r.who), ...n.incoming.map((r) => r.who)]);
  const together = suggestions.filter((x) => x.reason === "worked-together");
  const mutual = suggestions.filter((x) => x.reason === "mutual").slice(0, 6);
  const shared = (id: string) => sharedSites(p.history, member(id)?.history ?? []);
  const [showAll, setShowAll] = useState(false);
  const connections = n.connections.map(member).filter(Boolean);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <NetworkTabs />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your network</h1>
          <p className="text-sm text-slate-600">{connections.length} connection{connections.length === 1 ? "" : "s"} · people you’ve worked on site with are suggested automatically.</p>
        </div>
        <div className="flex gap-2"><Link href="/network/search" className="btn-ghost">🔎 Find people</Link><Link href="/companies" className="btn-ghost">🏢 Companies</Link></div>
      </header>

      {access.outreachLimit != null && (
        <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
          Free plan: <b>{Math.max(0, access.outreachLimit - outreachUsed(n))} of {access.outreachLimit}</b> new contacts left this month outside your connections. <Link href="/plans" className="font-semibold underline">Unlimited with Premium</Link>
        </p>
      )}

      {n.incoming.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">Requests ({n.incoming.length})</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {n.incoming.map((r) => {
              const who = member(r.who)!;
              const sh = shared(r.who);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <PersonLine p={who} sub={sh.length ? `Worked with you at ${sh[0].site}` : timeAgo(r.at)} />
                    {r.note && <p className="ml-14 mt-1 text-sm text-slate-700">“{r.note}”</p>}
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-ghost !py-1.5 text-sm" onClick={() => ignoreRequest(r.who)}>Ignore</button>
                    <button className="btn-primary !py-1.5 text-sm" onClick={() => acceptRequest(r.who, p.mainTrade, sh.length > 0)}>Accept</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card p-5">
        <h2 className="font-bold">Worked on site with you</h2>
        <p className="mt-0.5 text-sm text-slate-600">From your work history: people who were on the same site at the same time.</p>
        {p.history.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            Your work history is empty, so there’s no one to match yet.
            <div><button className="mt-1 text-xs font-semibold text-amber-700 underline" onClick={() => update((st) => ({ ...st, profile: { ...st.profile!, history: demoHistory(p.mainTrade) } }))}>Show example history (demo)</button></div>
          </div>
        ) : together.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No new suggestions. You’re connected with everyone we found.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {together.map(({ member: m, shared: sh }) => (
              <SuggestionRow key={m.id} id={m.id} sub={`${sh[0].site} · ${weeks(sh[0].days)} together${sh.length > 1 ? ` · +${sh.length - 1} more site` : ""}`} worked />
            ))}
          </ul>
        )}
      </section>

      {mutual.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">People you may know</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {mutual.map(({ member: m, mutual: mu }) => (
              <SuggestionRow key={m.id} id={m.id} sub={`${mu.length} mutual: ${mu.map((x) => member(x)?.name.split(" ")[0]).join(", ")}`} />
            ))}
          </ul>
        </section>
      )}

      <Introductions />

      <ProfileViews />

      <section className="card p-5">
        <h2 className="font-bold">Connections</h2>
        {connections.length === 0 ? <p className="mt-1 text-sm text-slate-500">None yet. Accept a request or connect with someone above.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(showAll ? connections : connections.slice(0, 8)).map((c) => (
              <li key={c!.id} className="flex items-center justify-between gap-3 py-2.5">
                <PersonLine p={c!} sub={c!.companyId ? company(c!.companyId)?.name : `${mutualConnections(graph, ME, c!.id).length} mutual`} />
                <Link href={`/messages/${c!.id}`} className="btn-ghost !py-1.5 text-sm">Message</Link>
              </li>
            ))}
          </ul>
        )}
        {connections.length > 8 && !showAll && <button className="mt-2 text-sm font-semibold underline" onClick={() => setShowAll(true)}>Show all {connections.length}</button>}
      </section>
    </main>
  );
}

function SuggestionRow({ id, sub, worked = false }: { id: string; sub: string; worked?: boolean }) {
  const s = useDemo();
  const n = useNetwork();
  const m = member(id)!;
  const reach = canReach(s, n, id);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <PersonLine p={m} sub={sub} />
      <div className="flex gap-2">
        <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => dismissSuggestion(id)} aria-label={`Hide ${m.name}`}>Hide</button>
        {isPending(n, id) ? <span className="btn-ghost !py-1.5 text-sm opacity-60">Pending</span>
          : reach.ok ? <button className="btn-primary !py-1.5 text-sm" onClick={() => sendRequest(id, "", s.profile!.mainTrade, worked)}>Connect</button>
          : <Link href="/plans" className="btn-brand !py-1.5 text-sm">Limit reached</Link>}
      </div>
    </li>
  );
}

function Introductions() {
  const n = useNetwork();
  if (!n.intros.length) return null;
  const label = { asked: "Waiting for", forwarded: "Passed on by", accepted: "Introduced by" } as const;
  return (
    <section className="card p-5">
      <h2 className="font-bold">Introductions</h2>
      <ul className="mt-3 divide-y divide-slate-100">
        {[...n.intros].reverse().map((i) => {
          const to = member(i.to)!;
          const via = member(i.via)!;
          return (
            <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
              <PersonLine p={to} sub={`${label[i.status]} ${via.name.split(" ")[0]} · ${timeAgo(i.at)}`} />
              {i.status === "accepted" ? <Link href={`/messages/${to.id}`} className="btn-ghost !py-1.5 text-sm">Message</Link>
                : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{i.status === "asked" ? "Asked" : "Passed on"}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProfileViews() {
  const s = useDemo();
  const n = useNetwork();
  const access = accessFor(s);
  const week = viewsThisWeek(n);
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between"><h2 className="font-bold">Who viewed your profile</h2><span className="text-sm text-slate-500">{week.length} this week</span></div>
      {access.seeProfileViewers ? (
        <ul className="mt-3 divide-y divide-slate-100">
          {week.map((v) => <li key={v.who + v.at} className="py-2.5"><PersonLine p={member(v.who)!} sub={timeAgo(v.at)} /></li>)}
        </ul>
      ) : (
        <div className="mt-3">
          <div className="mb-3 flex -space-x-2 blur-[3px]" aria-hidden>{week.map((v) => <Avatar key={v.who} name={member(v.who)!.name} size={36} />)}</div>
          <Locked title={`${week.length} people looked at your profile this week`}>Premium shows who they are, including site managers and firms.</Locked>
        </div>
      )}
    </section>
  );
}
