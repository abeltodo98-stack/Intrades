"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { companyMatches, timeLeft, isLikelyHiring, CATEGORY_LABELS } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { CompanyMark, PersonLine } from "@/components/NetworkUI";
import { useDemo } from "@/lib/store";
import { MEMBERS, company, member, useNetwork, toggleFollow, canReach } from "@/lib/network";
import { useLiveSites } from "@/lib/useSites";

export default function CompanyPage() {
  return <RequireAccount><NavBar /><CompanyView /></RequireAccount>;
}

function CompanyView() {
  const { id } = useParams<{ id: string }>();
  const s = useDemo();
  const n = useNetwork();
  const all = useLiveSites();
  const c = company(id);
  if (!c) return <main className="p-6 text-slate-600">Company not found. <Link href="/companies" className="underline">All companies</Link></main>;
  const sites = (all ?? []).filter((x) => companyMatches(x.contractor, c.match)).sort((a, b) => a.startDate.localeCompare(b.startDate) * -1);
  const people = MEMBERS.filter((m) => m.companyId === c.id);
  const contact = member(c.contactId)!;
  const following = n.following.includes(c.id);
  const reach = canReach(s, n, contact.id);
  const myTrades = new Set(s.profile?.trades ?? []);
  const roles = c.roles.map((r) => ({ ...r, site: sites.length ? sites[r.siteIndex % sites.length] : null }))
    .sort((a, b) => Number(myTrades.has(b.trade)) - Number(myTrades.has(a.trade)));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div className="text-sm"><Link href="/companies" className="text-slate-500 hover:text-slate-800">← Companies</Link></div>
      <section className="card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <CompanyMark name={c.name} size={72} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold">{c.name}</h1>
            <p className="text-sm text-slate-500">{c.kind === "main-contractor" ? "Principal contractor" : "Subcontractor"} · {c.hq}</p>
            <p className="mt-2 text-[15px] text-slate-700">{c.about}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={following ? "btn-ghost" : "btn-primary"} onClick={() => toggleFollow(c.id)}>{following ? "✓ Following" : "＋ Follow"}</button>
          {reach.ok && <Link href={`/messages/${contact.id}`} className="btn-ghost">Message {contact.name.split(" ")[0]}</Link>}
        </div>
        {following && <p className="mt-2 text-xs text-slate-500">You’ll hear when {c.name} posts a new role or starts a new site.</p>}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Open roles ({roles.length})</h2>
        {roles.length === 0 ? <p className="mt-1 text-sm text-slate-500">No open roles right now. Follow to hear when one is posted.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {roles.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-semibold">{r.title} {myTrades.has(r.trade) && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Your trade</span>}</div>
                  <div className="text-sm text-slate-600">{r.rate} · starts {r.start}{r.site && ` · ${r.site.postcode}`}</div>
                  {r.site && <div className="truncate text-xs text-slate-500">{r.site.name}</div>}
                </div>
                {reach.ok
                  ? <Link className="btn-ghost !py-1.5 text-sm" href={`/messages/${contact.id}?text=${encodeURIComponent(`Hi, I'm interested in the ${r.title} role${r.site ? ` at ${r.site.name}` : ""}. Is it still open?`)}`}>Ask about this role</Link>
                  : <Link href="/plans" className="btn-brand !py-1.5 text-sm">Limit reached</Link>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Live sites ({all ? sites.length : "…"})</h2>
        <p className="text-xs text-slate-500">From public contract notices on Contracts Finder awarded to {c.name}.</p>
        <ul className="mt-3 divide-y divide-slate-100">
          {sites.slice(0, 12).map((x) => (
            <li key={x.id} className="py-2.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <b className="min-w-0">{x.name}</b>
                {isLikelyHiring(x) && <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">Likely hiring</span>}
              </div>
              <div className="text-slate-500">{CATEGORY_LABELS[x.category]} · {x.postcode} · {timeLeft(x).label}</div>
            </li>
          ))}
        </ul>
        {all && sites.length === 0 && <p className="mt-2 text-sm text-slate-500">No live sites in the current data.</p>}
      </section>

      {people.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">People on Intrades</h2>
          <ul className="mt-2 divide-y divide-slate-100">{people.map((m) => <li key={m.id} className="py-2"><PersonLine p={m} /></li>)}</ul>
        </section>
      )}
    </main>
  );
}
