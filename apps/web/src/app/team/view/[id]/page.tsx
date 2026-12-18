"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { STAFF_TOOL_LABELS, STAFF_VIEWS, staffRole, visitorAllowed } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote, Initials } from "@/components/FirmUI";
import { ToolPanel, type Viewer } from "@/components/StaffTools";
import { useFirm, isoDay } from "@/lib/firm";
import { useTeam } from "@/lib/team";

export default function StaffViewPage() {
  return <RequireAccount><NavBar /><StaffView /></RequireAccount>;
}

/** What a staff member or visitor sees when they sign in: their company, sites, role and the tools for that role. */
function StaffView() {
  const { id } = useParams<{ id: string }>();
  const f = useFirm();
  const t = useTeam();
  if (!f.hydrated || !t.hydrated) return null;
  const seat = t.seats.find((x) => x.id === id);
  const vis = t.visitors.find((x) => x.id === id);
  if (!seat && !vis) return <main className="p-8 text-center text-slate-600">Login not found. <Link href="/team" className="underline">Back to your team</Link></main>;

  const role = seat ? staffRole(seat.roleId) : undefined;
  const today = isoDay(new Date());
  const v: Viewer = seat
    ? { id: seat.id, name: seat.name, title: role?.title ?? "Staff", roleId: seat.roleId, view: role?.view ?? "site", siteIds: seat.siteIds, visitor: false, company: t.companyName, gangTrade: seat.gangTrade }
    : { id: vis!.id, name: vis!.name, title: vis!.trade, roleId: /safety/i.test(vis!.trade) ? "hs-advisor" : "qc-inspector", view: "inspector", siteIds: vis!.siteIds.filter((s) => visitorAllowed(vis!, s, today)), visitor: true, company: vis!.company, gangTrade: "" };
  const sites = f.sites.filter((s) => v.siteIds.includes(s.id));
  const tools = STAFF_VIEWS[v.view].tools.filter((x) => !(v.visitor && (x === "timesheets" || x === "labour-report")));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm text-sky-900">
        <span>Preview: this is what <b>{v.name}</b> sees when they sign in{seat?.status === "invited" ? " once they accept the invite" : ""}.</span>
        <Link href="/team" className="font-semibold underline">Back to your team</Link>
      </div>
      <header className="card flex flex-wrap items-center gap-4 bg-[#0b1220] p-5 text-white">
        <Initials name={v.name} className="h-14 w-14 bg-amber-400 text-lg text-slate-900" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">{v.name}</h1>
          <p className="text-sm text-slate-300">{v.title}{v.visitor ? ` · ${v.company} · visitor` : ` · ${t.companyName}`}</p>
          <p className="text-sm text-slate-400">{sites.length ? sites.map((s) => s.name).join(" · ") : "No sites right now"}</p>
        </div>
        <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900">{STAFF_VIEWS[v.view].label}</span>
      </header>
      <div className="card flex flex-wrap items-center justify-between gap-3 border-2 border-amber-300 p-4">
        <span><b>Site QC and H&amp;S</b><span className="block text-sm text-slate-600">Snags by location QR, ITPs and handover in QC; permits, incidents, audits and checks in H&amp;S</span></span>
        <span className="flex flex-wrap gap-2">{sites.map((s) => <span key={s.id} className="flex gap-1"><Link className="btn-ghost py-1.5 text-sm" href={`/my-sites/${s.id}/qc?as=${v.id}`}>🔧 QC{sites.length > 1 ? ` · ${s.name.split(",")[0]}` : ""}</Link><Link className="btn-ghost py-1.5 text-sm" href={`/my-sites/${s.id}/hs?as=${v.id}`}>🦺 H&amp;S</Link></span>)}</span>
      </div>
      {v.visitor && <p className="text-sm text-slate-600">Added as a visitor by {t.companyName} until {vis!.until}. Their own profile, work history and network stay theirs.</p>}
      <nav className="flex gap-1 overflow-x-auto text-sm">{tools.map((x) => <a key={x} href={`#${x}`} className="shrink-0 rounded-full bg-white px-3 py-1 ring-1 ring-slate-200 hover:ring-amber-400">{STAFF_TOOL_LABELS[x]}</a>)}</nav>
      {sites.length ? tools.map((tool) => <ToolPanel key={tool} tool={tool} f={f} t={t} v={v} sites={sites} />) : <div className="card p-8 text-center text-slate-600">No sites assigned. Add sites from the team page.</div>}
      <DemoNote>people, deliveries, inspections and check-ins are made up. In the full app each person signs in on their own phone with their work email.</DemoNote>
    </main>
  );
}
