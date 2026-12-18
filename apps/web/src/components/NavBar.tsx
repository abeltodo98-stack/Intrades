"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { useEffect } from "react";
import { useDemo, isPremium } from "@/lib/store";
import { useAlerts } from "@/lib/sites";

const LINKS = [
  { href: "/map", label: "Sites" },
  { href: "/work", label: "My work" },
  { href: "/profile", label: "Profile" },
  { href: "/plans", label: "Premium" },
];

// Firm tools shown to the roles that use them (any role can still open them from the address bar).
const ROLE_LINKS: Record<string, { href: string; label: string }> = {
  contractor: { href: "/crew", label: "Crew" },
  "main-contractor": { href: "/my-sites", label: "My sites" },
};

export function NavBar() {
  const path = usePathname();
  const s = useDemo();
  const { fresh } = useAlerts();
  usePhoneAlert(fresh.map((f) => f.id), s.alerts.phone, fresh[0]?.name);
  // Firms see their own tools in place of the worker's "My work".
  const roleLink = s.hydrated && s.profile ? ROLE_LINKS[s.profile.role] : undefined;
  const links = roleLink ? LINKS.map((l) => (l.href === "/work" ? roleLink : l)) : LINKS;
  return (
    <header className="print:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-amber-400/20 bg-[linear-gradient(90deg,#0b1220,#111a2e)] px-3 text-white sm:px-5">
      <Link href="/map" className="shrink-0"><Logo /></Link>
      <nav className="flex items-center gap-0.5 text-[13px] sm:gap-1 sm:text-sm">
        {links.map((l) => (
          <Link key={l.href} href={l.href}
            className={`whitespace-nowrap rounded-lg px-2 py-1.5 transition sm:px-3.5 ${path.startsWith(l.href) ? "bg-white/10 font-semibold text-white ring-1 ring-inset ring-white/10" : "text-slate-400 hover:text-white"}`}>
            {l.href === "/work" ? <><span className="sm:hidden">Work</span><span className="hidden sm:inline">My work</span></> : l.label}
            {l.href === "/work" && fresh.length > 0 && <span className="ml-1 rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">{fresh.length}</span>}
          </Link>
        ))}
        {s.hydrated && s.profile && (
          <Link href="/profile" className="ml-1.5 hidden h-8 w-8 overflow-hidden rounded-full ring-2 ring-amber-400/70 sm:block" title={s.profile.fullName}>
            {s.profile.photo ? <img src={s.profile.photo} alt="" className="h-full w-full object-cover" /> :
              <span className="flex h-full w-full items-center justify-center bg-slate-700 text-xs font-bold">{s.profile.fullName.slice(0, 1)}</span>}
          </Link>
        )}
        {s.hydrated && isPremium(s) && <span className="ml-1 rounded-full bg-gradient-to-b from-amber-300 to-amber-400 px-2 py-0.5 text-[11px] font-bold tracking-wide text-slate-900">PRO</span>}
      </nav>
    </header>
  );
}

/** Sends one phone notification when new alert sites appear, at most once per set of sites. */
function usePhoneAlert(ids: string[], allowed: boolean, first?: string) {
  const key = ids.join(",");
  useEffect(() => {
    if (!allowed || !key || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (sessionStorage.getItem("intrades-alerted") === key) return;
    sessionStorage.setItem("intrades-alerted", key);
    const n = key.split(",").length;
    new Notification(n === 1 ? "A new site needs your trade" : `${n} new sites need your trade`, { body: first, icon: "/icon.svg", tag: "intrades-alerts" });
  }, [key, allowed, first]);
}
