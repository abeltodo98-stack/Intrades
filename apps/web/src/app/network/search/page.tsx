"use client";
import Link from "next/link";
import { useState } from "react";
import { degree, rankPeople, mutualConnections } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { PersonLine, Locked } from "@/components/NetworkUI";
import { useDemo } from "@/lib/store";
import { ME, MEMBERS, useNetwork, graphOf, accessFor, company } from "@/lib/network";

export default function SearchPage() {
  return <RequireAccount><NavBar /><Search /></RequireAccount>;
}

const DEGREE = ["", "Connected", "2nd", "3rd+"];

function Search() {
  const s = useDemo();
  const n = useNetwork();
  const access = accessFor(s);
  const graph = graphOf(n);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"" | "tradesperson" | "firm">("");
  const [availableNow, setAvailableNow] = useState(false);
  const [verified, setVerified] = useState(false);
  const [transport, setTransport] = useState(false);
  const [minYears, setMinYears] = useState(0);

  const query = q.trim().toLowerCase();
  const adv = access.advancedFilters;
  const all = MEMBERS.filter((m) => {
    if (query && !`${m.name} ${m.headline} ${m.trades.join(" ")} ${m.area} ${m.companyId ? company(m.companyId)?.name : ""}`.toLowerCase().includes(query)) return false;
    if (kind === "tradesperson" && m.role !== "tradesperson") return false;
    if (kind === "firm" && m.role === "tradesperson") return false;
    if (adv && availableNow && !m.availableNow) return false;
    if (adv && verified && !m.cscsVerified) return false;
    if (adv && transport && !m.ownTransport) return false;
    if (adv && m.years < minYears) return false;
    return true;
  });
  const inNetwork = all.filter((m) => degree(graph, ME, m.id) <= 2);
  const shown = rankPeople(access.searchBeyondNetwork ? all : inNetwork, graph, ME);
  const hidden = all.length - shown.length;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div className="flex items-center gap-2 text-sm"><Link href="/network" className="text-slate-500 hover:text-slate-800">← Network</Link></div>
      <h1 className="text-2xl font-bold">Find people</h1>
      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <input className="input flex-1" placeholder="Name, trade, company or area" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
          <select className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Who">
            <option value="">Everyone</option><option value="tradesperson">Operatives</option><option value="firm">Subcontractors and principal contractors</option>
          </select>
        </div>
        <fieldset disabled={!adv} className={adv ? "" : "opacity-60"}>
          <legend className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-slate-700">Advanced filters {!adv && <Link href="/plans" className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">🔒 Premium</Link>}</legend>
          <div className="flex flex-wrap gap-2 text-sm">
            {([["Available now", availableNow, setAvailableNow], ["CSCS verified", verified, setVerified], ["Own transport", transport, setTransport]] as const).map(([label, on, set]) => (
              <label key={label} className={`chip cursor-pointer ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200"}`}>
                <input type="checkbox" className="sr-only" checked={on} onChange={(e) => set(e.target.checked)} />{label}
              </label>
            ))}
            <select className="chip border-slate-200" value={minYears} onChange={(e) => setMinYears(Number(e.target.value))} aria-label="Minimum experience">
              {[0, 3, 5, 10].map((y) => <option key={y} value={y}>{y ? `${y}+ years` : "Any experience"}</option>)}
            </select>
          </div>
        </fieldset>
      </section>

      {!access.searchBeyondNetwork && hidden > 0 && (
        <Locked title={`${hidden} more ${hidden === 1 ? "person matches" : "people match"} outside your network`}>On the free plan, firms search their connections and their connections’ connections. Premium searches everyone on Intrades.</Locked>
      )}

      <section className="card p-2">
        {shown.length === 0 ? <p className="p-4 text-sm text-slate-500">No one matches. Try fewer filters.</p> : (
          <ul className="divide-y divide-slate-100">
            {shown.map((m) => {
              const d = degree(graph, ME, m.id);
              const mu = mutualConnections(graph, ME, m.id).length;
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 p-3">
                  <PersonLine p={m} sub={[m.availableNow && "🟢 Available now", `${m.years} years`, mu && `${mu} mutual`].filter(Boolean).join(" · ")} />
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{DEGREE[d]}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-xs text-slate-500">Premium operatives (PRO) are shown first. Demo: these are example members.</p>
    </main>
  );
}
