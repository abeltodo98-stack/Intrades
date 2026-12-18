"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ExpiryState } from "@intrades/shared";
import { useDemo, update, activeRole, canSwitchHats, switchHat, type Profile } from "@/lib/store";

const ROLE_NAMES: Record<Profile["role"], string> = { tradesperson: "an operative", contractor: "a subcontractor", "main-contractor": "a principal contractor" };

/** Shown on firm tools when the demo account has another role, with a one-tap switch so every screen can be tried. */
export function RoleNotice({ forRole }: { forRole: Profile["role"] }) {
  const s = useDemo();
  if (!s.profile) return null;
  const role = activeRole(s);
  if (role === forRole) return null;
  if (canSwitchHats(s) && (forRole === "contractor" || forRole === "tradesperson")) {
    const toCompany = forRole === "contractor";
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">
        <span>{toCompany ? `You're using your operative profile. These tools are on your company side${s.company ? `, ${s.company.name}` : ""}.` : "You're on your company side. This is for your own operative profile."}</span>
        <button className="font-semibold underline" onClick={() => switchHat(toCompany ? "subcontractor" : "operative")}>{toCompany ? "Switch to company" : "Switch to operative"}</button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">
      <span>These tools are for {ROLE_NAMES[forRole].replace(/^an? /, "")}s. Your demo account is {ROLE_NAMES[role]}.</span>
      <button className="font-semibold underline" onClick={() => update((st) => ({ ...st, hat: null, profile: { ...st.profile!, role: forRole } }))}>
        Switch demo account to {ROLE_NAMES[forRole].replace(/^an? /, "")}
      </button>
    </div>
  );
}

export function SubTabs({ tabs }: { tabs: { href: string; label: string; count?: number }[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm">
      {tabs.map((t) => {
        const on = path === t.href;
        return (
          <Link key={t.href} href={t.href} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition ${on ? "bg-white font-semibold shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
            {t.label}
            {t.count != null && t.count > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{t.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export const CREW_TABS = [
  { href: "/crew", label: "Crew" },
  { href: "/crew/offers", label: "Job offers" },
  { href: "/crew/compliance", label: "Compliance pack" },
];

const EXPIRY_STYLE: Record<ExpiryState, string> = {
  ok: "bg-green-100 text-green-800",
  expiring: "bg-amber-100 text-amber-800",
  expired: "bg-red-100 text-red-800",
  missing: "bg-slate-100 text-slate-600",
};

export function ExpiryPill({ state, days, label }: { state: ExpiryState; days?: number; label?: string }) {
  const text = label ?? (state === "missing" ? "Missing" : state === "expired" ? `Expired${days != null ? ` ${-days}d ago` : ""}` : state === "expiring" ? `Expires in ${days}d` : "In date");
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${EXPIRY_STYLE[state]}`}>{text}</span>;
}

export function Stat({ label, value, sub, tone = "default" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "default" | "good" | "warn" | "bad" }) {
  const c = { default: "text-slate-900", good: "text-green-700", warn: "text-amber-600", bad: "text-red-600" }[tone];
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-semibold tracking-tight ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function Initials({ name, className = "h-10 w-10" }: { name: string; className?: string }) {
  const i = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-white ${className}`}>{i}</span>;
}

export function DemoNote({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-slate-500">Demo: {children}</p>;
}
