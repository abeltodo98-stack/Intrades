"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNetwork, type Member } from "@/lib/network";

const TONES = ["bg-amber-200 text-amber-900", "bg-sky-200 text-sky-900", "bg-emerald-200 text-emerald-900", "bg-rose-200 text-rose-900", "bg-violet-200 text-violet-900", "bg-slate-300 text-slate-800"];

export function Avatar({ name, photo, size = 44 }: { name: string; photo?: string | null; size?: number }) {
  const tone = TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${tone}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}

export function ProBadge() {
  return <span className="rounded-full bg-gradient-to-b from-amber-300 to-amber-400 px-1.5 py-px text-[10px] font-bold tracking-wide text-slate-900">PRO</span>;
}

const ROLE = { tradesperson: "", contractor: "Subcontractor", "main-contractor": "Principal contractor" } as const;

export function PersonLine({ p, sub }: { p: Member; sub?: React.ReactNode }) {
  return (
    <Link href={`/people/${p.id}`} className="flex min-w-0 items-center gap-3">
      <Avatar name={p.name} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-semibold">{p.name}{p.premium && <ProBadge />}{p.cscsVerified && <span className="text-xs text-green-700" title="CSCS card verified">✓</span>}</span>
        <span className="block truncate text-sm text-slate-600">{p.headline}{ROLE[p.role] && ` · ${ROLE[p.role]}`} · {p.area}</span>
        {sub && <span className="block text-xs text-slate-500">{sub}</span>}
      </span>
    </Link>
  );
}

/** A premium feature shown locked, with a link to the plans page. */
export function Locked({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
      <div className="font-semibold text-amber-900">🔒 {title}</div>
      {children && <div className="mt-1 text-amber-900/80">{children}</div>}
      <Link href="/plans" className="btn-brand mt-3 !py-1.5 text-sm">See Premium</Link>
    </div>
  );
}

export const fmtMonth = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "numeric" });
export const weeks = (days: number) => (days < 14 ? `${days} days` : `${Math.round(days / 7)} weeks`);

export function CompanyMark({ name, size = 44 }: { name: string; size?: number }) {
  const letters = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return <span className="inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-900 font-bold text-amber-400" style={{ width: size, height: size, fontSize: size * 0.36 }}>{letters}</span>;
}

/** Network and Inbox are one section: these tabs sit at the top of both. */
export function NetworkTabs() {
  const n = useNetwork();
  const path = usePathname();
  const tabs = [
    { href: "/network", label: "Network", count: n.incoming.length, on: path === "/network" || path.startsWith("/network/") },
    { href: "/messages", label: "Inbox", count: n.unread.length, on: path.startsWith("/messages") },
  ];
  return (
    <nav className="flex gap-1 rounded-xl bg-slate-200/60 p-1 text-sm">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 transition sm:flex-none ${t.on ? "bg-white font-semibold shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
          {t.label}{t.count > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
