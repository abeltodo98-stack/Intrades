"use client";
import Link from "next/link";
import { companyMatches } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { CompanyMark } from "@/components/NetworkUI";
import { COMPANIES, useNetwork } from "@/lib/network";
import { useLiveSites } from "@/lib/useSites";

export default function CompaniesPage() {
  return <RequireAccount><NavBar /><Companies /></RequireAccount>;
}

function Companies() {
  const sites = useLiveSites();
  const n = useNetwork();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div className="text-sm"><Link href="/network" className="text-slate-500 hover:text-slate-800">← Network</Link></div>
      <h1 className="text-2xl font-bold">Companies</h1>
      <p className="text-sm text-slate-600">Principal contractors and subcontractors, with their live sites from public contract notices and the roles they’re hiring for.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {COMPANIES.map((c) => {
          const live = sites?.filter((s) => companyMatches(s.contractor, c.match)).length;
          return (
            <li key={c.id}>
              <Link href={`/companies/${c.id}`} className="card flex h-full flex-col p-4 transition hover:-translate-y-0.5">
                <span className="flex items-center gap-3">
                  <CompanyMark name={c.name} />
                  <span><span className="block font-bold">{c.name}</span><span className="text-xs text-slate-500">{c.kind === "main-contractor" ? "Principal contractor" : "Subcontractor"} · {c.hq}</span></span>
                </span>
                <span className="mt-2 flex-1 text-sm text-slate-600">{c.about}</span>
                <span className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold">{live ?? "…"} live site{live === 1 ? "" : "s"}</span>
                  {c.roles.length > 0 && <span className="rounded-full bg-green-50 px-2 py-0.5 font-semibold text-green-700">{c.roles.length} open role{c.roles.length === 1 ? "" : "s"}</span>}
                  {n.following.includes(c.id) && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">Following</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-slate-500">Demo: company pages and roles are examples. Live sites are real, matched by contractor name from Contracts Finder.</p>
    </main>
  );
}

