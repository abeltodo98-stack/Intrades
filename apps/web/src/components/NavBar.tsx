"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { useDemo, isPremium } from "@/lib/store";

const LINKS = [
  { href: "/map", label: "Sites" },
  { href: "/profile", label: "Profile" },
  { href: "/plans", label: "Premium" },
];

export function NavBar() {
  const path = usePathname();
  const s = useDemo();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-slate-900 px-4 text-white">
      <Link href="/map" className="shrink-0"><Logo /></Link>
      <nav className="flex items-center gap-0.5 text-[13px] sm:gap-1 sm:text-sm">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href}
            className={`rounded-md px-2 py-1.5 sm:px-3 ${path.startsWith(l.href) ? "bg-white/15 font-semibold" : "text-slate-300 hover:text-white"}`}>
            {l.label}
          </Link>
        ))}
        {s.hydrated && isPremium(s) && <span className="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">PRO</span>}
      </nav>
    </header>
  );
}
