"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { useEffect, useRef, useState } from "react";
import { AccountSwitch } from "./AccountSwitch";
import { DemoSwitcher } from "./DemoSwitcher";
import { useDemo, isPremium, activeRole, canSwitchHats, currentHat } from "@/lib/store";
import { useNetwork } from "@/lib/network";
import { useAlerts } from "@/lib/sites";
import { useInspectorShortcut } from "@/lib/hubViewer";
import { useSearchAlerts } from "@/lib/jobs";

const LINKS = [
  { href: "/map", label: "Sites" },
  { href: "/jobs", label: "Jobs" },
  { href: "/work", label: "My work" },
  { href: "/site", label: "Site" },
  { href: "/network", label: "Network" },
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
  const n = useNetwork();
  const jobAlerts = useSearchAlerts().fresh;
  usePhoneAlert(jobAlerts.map((j) => `job:${j.id}`), s.alerts.phone, jobAlerts[0] && `${jobAlerts[0].title}, £${jobAlerts[0].dayRate}/day`, "jobs");
  // Network and Inbox share one tab: its badge counts connection requests and unread messages.
  const badge: Record<string, number> = { "/jobs": s.hydrated ? jobAlerts.length : 0, "/work": fresh.length, "/network": s.hydrated ? n.incoming.length + n.unread.length : 0 };
  // Firms see their own tools in place of the worker's "My work".
  const roleLink = s.hydrated && s.profile ? ROLE_LINKS[activeRole(s)] : undefined;
  const shortcut = useInspectorShortcut();
  const base = roleLink ? LINKS.map((l) => (l.href === "/work" ? roleLink : l)) : LINKS;
  // Inspectors get a shortcut to their QC or H&S section; everyone else finds them inside each site.
  const links = shortcut ? [base[0], { href: shortcut.href, label: shortcut.label }, ...base.slice(1)] : base;
  const onShortcut = !!shortcut && path === shortcut.href.split("?")[0];
  const isOn = (href: string) => onShortcut ? href === shortcut!.href : href.startsWith("/my-sites/") && /\/(qc|hs)/.test(href) ? path === href.split("?")[0] : href === "/network" ? path.startsWith("/network") || path.startsWith("/messages") : path.startsWith(href);
  return (
    <>
    <DemoSwitcher />
    <header className="print:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-amber-400/20 bg-[linear-gradient(90deg,#0b1220,#111a2e)] px-3 text-white sm:px-5">
      <Link href="/map" className="shrink-0" aria-label="Intrades"><Logo className="max-[400px]:[&>span]:hidden" /></Link>
      <nav className="flex items-center gap-0 text-[12.5px] sm:gap-1 sm:text-sm">
        {links.map((l) => (
          <Link key={l.href} href={l.href}
            className={`relative whitespace-nowrap rounded-lg ${l.href === "/plans" ? "max-sm:hidden" : ""} px-1 py-1.5 transition min-[380px]:px-1.5 sm:px-3.5 ${isOn(l.href) ? "bg-white/10 font-semibold text-white ring-1 ring-inset ring-white/10" : "text-slate-400 hover:text-white"}`}>
            {l.href === "/work" ? <><span className="sm:hidden">Work</span><span className="hidden sm:inline">My work</span></> : l.label}
            {badge[l.href] > 0 && <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 sm:static sm:ml-1 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-900">{badge[l.href]}</span>}
          </Link>
        ))}
        {s.hydrated && s.profile && <AccountMenu />}
        {s.hydrated && isPremium(s) && <span className="ml-1 rounded-full bg-gradient-to-b from-amber-300 to-amber-400 px-2 py-0.5 text-[11px] font-bold tracking-wide text-slate-900">PRO</span>}
      </nav>
    </header>
    </>
  );
}

/** Avatar with a menu: switch between your operative profile and your company, or open team tools. */
function AccountMenu() {
  const s = useDemo();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const p = s.profile!;
  const company = canSwitchHats(s) && currentHat(s) === "subcontractor";
  return (
    <div ref={ref} className="relative ml-1.5 hidden sm:block">
      <button onClick={() => setOpen(!open)} aria-label="Account menu" aria-expanded={open} title={p.fullName}
        className={`flex h-8 items-center gap-1 overflow-hidden rounded-full ring-2 ${company ? "bg-amber-400 pl-0.5 pr-2 ring-amber-300" : "w-8 ring-amber-400/70"}`}>
        <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full">
          {p.photo ? <img src={p.photo} alt="" className="h-full w-full object-cover" /> :
            <span className="flex h-full w-full items-center justify-center bg-slate-700 text-xs font-bold">{p.fullName.slice(0, 1)}</span>}
        </span>
        {company && <span className="text-[11px] font-bold text-slate-900">Ltd</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-10 w-80 rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-2xl">
          {(p.role === "main-contractor" || canSwitchHats(s)) && <>
            <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{p.role === "main-contractor" ? "Company" : "Switch account"}</p>
            <AccountSwitch compact onPick={() => setOpen(false)} />
          </>}
          <div className={p.role === "main-contractor" || canSwitchHats(s) ? "mt-1 border-t border-slate-100 pt-1" : ""}>
            <Link href="/profile" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-slate-50">View profile</Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** Sends one phone notification when new alert sites appear, at most once per set of sites. */
function usePhoneAlert(ids: string[], allowed: boolean, first?: string, kind: "sites" | "jobs" = "sites") {
  const key = ids.join(",");
  useEffect(() => {
    if (!allowed || !key || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const store = kind === "jobs" ? "intrades-alerted-jobs" : "intrades-alerted";
    if (sessionStorage.getItem(store) === key) return;
    sessionStorage.setItem(store, key);
    const n = key.split(",").length;
    const title = kind === "jobs" ? (n === 1 ? "A new job matches your saved search" : `${n} new jobs match your saved searches`) : n === 1 ? "A new site needs your trade" : `${n} new sites need your trade`;
    new Notification(title, { body: first, icon: "/icon.svg", tag: `intrades-${kind}` });
  }, [key, allowed, first, kind]);
}
