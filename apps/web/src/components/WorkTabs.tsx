"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDemo } from "@/lib/store";
import { useAlerts } from "@/lib/sites";

/** Header and tabs for the worker's own area: applications, timesheet and alerts. */
export function WorkTabs() {
  const path = usePathname();
  const s = useDemo();
  const { fresh } = useAlerts();
  const live = s.applications.filter((a) => a.status !== "withdrawn").length;
  const onSite = s.shifts.some((x) => !x.clockOut);
  const tabs = [
    { href: "/work", label: "Applications", badge: live || null },
    { href: "/work/timesheet", label: onSite ? "🟢 Timesheet" : "Timesheet", badge: null },
    { href: "/work/alerts", label: "Alerts", badge: fresh.length || null },
    { href: "/site", label: "Site today", badge: null },
    { href: "/hub", label: "Snags and safety", badge: null },
  ];
  return (
    <div className="bg-[linear-gradient(90deg,#0b1220,#111a2e)] px-4 pt-6 text-white">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight">My work</h1>
        <p className="text-sm text-slate-400">Apply, get inducted, clock in. Every shift adds to your work history.</p>
        <nav className="mt-4 flex gap-1 text-sm">
          {tabs.map((t) => {
            const on = t.href === "/work" ? path === "/work" : path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} className={`flex items-center gap-1.5 rounded-t-xl px-3.5 py-2 ${on ? "bg-[#f5f6f8] font-semibold text-slate-900" : "text-slate-300 hover:text-white"}`}>
                {t.label}{t.badge != null && <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-amber-400 text-slate-900" : "bg-white/15"}`}>{t.badge}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
