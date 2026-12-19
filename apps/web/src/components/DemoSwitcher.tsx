"use client";
// Demo "view as" switcher: jump between every kind of account without sign-up, director checks or seat limits,
// to see how each one works. The whole demo sits behind the DEMO_PASSWORD, so only people with that password see it.
// Remove before launch (real accounts each have one role, plus the hat switch for verified directors).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { staffRole } from "@intrades/shared";
import { useDemo, update, activeRole, currentHat, type Profile } from "@/lib/store";
import { useTeam } from "@/lib/team";
import { rememberHubAs } from "@/lib/hubViewer";
import { putMeOnDemoSite } from "@/lib/demoSite";

export function DemoSwitcher() {
  const s = useDemo();
  const t = useTeam();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!s.hydrated || !s.profile) return null;

  const be = (role: Profile["role"], hat: "operative" | "subcontractor" | null, to: string) => {
    update((st) => ({
      ...st,
      profile: { ...st.profile!, role },
      hat,
    }));
    setOpen(false);
    const m = to.match(/^\/team\/view\/(.+)$/);
    rememberHubAs(m ? m[1] : null, null);
    router.push(to);
  };
  /** Demo: put this account on the Canary Wharf site, then open it in the chosen role. */
  const onSite = (role: Profile["role"], to: string, asId?: string) => {
    putMeOnDemoSite(s);
    be(role, null, to);
    if (asId) rememberHubAs(asId, null);
  };
  const role = activeRole(s);
  const subOwn = s.profile.role === "contractor" && currentHat(s) === "operative";
  const now = subOwn ? "Subcontractor's own profile" : role === "tradesperson" ? "Operative" : role === "contractor" ? "Subcontractor" : "Principal contractor";

  return (
    <div className="print:hidden fixed bottom-3 left-3 z-50">
      {open && (
        <div className="mb-2 max-h-[70vh] w-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-2xl">
          <div className="flex items-center justify-between px-3 py-1"><b className="text-sm">View as</b><button className="text-sm text-slate-500" onClick={() => setOpen(false)}>✕</button></div>
          <p className="px-3 pb-1 text-xs text-slate-500">Demo access: switch freely, no checks or limits.</p>
          <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Live site: Canary Wharf</p>
          <p className="px-3 pb-1 text-xs text-slate-500">Puts you on Dockside Quarter, Block C: job accepted, inducted, clocked in today.</p>
          <Btn title="Operative on site" sub="Briefing, timesheet, snags, toolbox talks" onClick={() => onSite("tradesperson", "/site")} />
          <Btn title="Subcontractor on site" sub="Gate and crane bookings, daywork sheets" onClick={() => onSite("contractor", "/site")} />
          {t.seats.filter((x) => x.siteIds.includes("st0") && /^(site-manager|logistics-manager|quantity-surveyor|qc-inspector|hs-manager)$/.test(x.roleId)).map((x) => <Btn key={"cw" + x.id} title={`${staffRole(x.roleId)?.title}: ${x.name}`} sub={/qc|hs-/.test(x.roleId) ? "Quality and safety hub" : "Running the site"} onClick={() => onSite("main-contractor", /qc|hs-/.test(x.roleId) ? `/hub?as=${x.id}` : `/site?as=${x.id}`, x.id)} />)}
          <Btn title="Principal contractor (admin)" sub="Site dashboard, roll call, team" onClick={() => onSite("main-contractor", "/my-sites/st0")} />
          <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Accounts</p>
          <Btn on={s.profile.role === "tradesperson"} title="Operative" sub="Profile, jobs, timesheets, network" onClick={() => be("tradesperson", null, "/work")} />
          <Btn on={s.profile.role === "contractor" && !subOwn} title="Subcontractor" sub="Crew, job offers, compliance packs" onClick={() => be("contractor", null, "/crew")} />
          <Btn on={subOwn} title="Subcontractor, own operative profile" sub="The switch: their personal work history" onClick={() => be("contractor", "operative", "/profile")} />
          <Btn on={role === "main-contractor"} title="Principal contractor (admin)" sub="Sites, team, staff logins" onClick={() => be("main-contractor", null, "/team")} />
          <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Site QC and H&amp;S</p>
          {t.seats.filter((x) => /qc-inspector|hs-manager/.test(x.roleId)).map((x) => <Btn key={"hub" + x.id} title={`${x.name}: ${/qc/.test(x.roleId) ? "QC" : "H&S"}`} sub={staffRole(x.roleId)?.title ?? ""} onClick={() => { be("main-contractor", null, `/my-sites/${x.siteIds[0] ?? "st0"}/${/qc/.test(x.roleId) ? "qc" : "hs"}?as=${x.id}`); rememberHubAs(x.id, null); }} />)}
          <Btn title="Operative: site QC" sub="My snags and fixes" onClick={() => be("tradesperson", null, "/my-sites/st0/qc")} />
          <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Staff logins</p>
          {t.seats.map((x) => <Btn key={x.id} title={x.name} sub={staffRole(x.roleId)?.title ?? ""} onClick={() => be("main-contractor", null, `/team/view/${x.id}`)} />)}
          <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Visiting inspectors</p>
          {t.visitors.map((x) => <Btn key={x.id} title={x.name} sub={`${x.trade} · ${x.company}`} onClick={() => be("main-contractor", null, `/team/view/${x.id}`)} />)}
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 px-3 pt-2 text-sm">
            <span>Premium {s.plan.tier === "premium" ? "on" : "off"}</span>
            <button className="font-semibold underline" onClick={() => update((st) => ({ ...st, plan: st.plan.tier === "premium" ? { tier: "free", trialEndsAt: null } : { tier: "premium", trialEndsAt: new Date(Date.now() + 30 * 864e5).toISOString() } }))}>Turn {s.plan.tier === "premium" ? "off" : "on"}</button>
          </div>
          <Link href="/plans" onClick={() => setOpen(false)} className="block px-3 py-1 text-xs text-slate-500 underline">Plans page</Link>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="rounded-full bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-lg ring-2 ring-amber-400">👁 <span className="max-sm:hidden">View as: {now}</span><span className="sm:hidden">View as</span></button>
    </div>
  );
}

function Btn({ on, title, sub, onClick }: { on?: boolean; title: string; sub: string; onClick: () => void }) {
  return <button onClick={onClick} className={`w-full rounded-lg px-3 py-1.5 text-left text-sm ${on ? "bg-amber-100" : "hover:bg-slate-100"}`}><b>{title}</b><span className="block text-xs text-slate-500">{sub}</span></button>;
}
