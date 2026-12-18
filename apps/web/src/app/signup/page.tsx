"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { update, hash, emptyProfile, type Profile } from "@/lib/store";

const ROLES: { id: Profile["role"]; title: string; text: string }[] = [
  { id: "tradesperson", title: "I'm an operative", text: "Tradespeople, labourers, cleaners and site staff looking for work" },
  { id: "contractor", title: "I'm a subcontractor", text: "Trade firms: recruit and track your crew across sites" },
  { id: "main-contractor", title: "I'm a principal contractor", text: "Run your sites and projects, hire subcontractors and track every trade" },
];

export default function SignUp() {
  const router = useRouter();
  const [role, setRole] = useState<Profile["role"]>("tradesperson");
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Use at least 8 characters for your password.");
    const passwordHash = await hash(form.password);
    update((s) => ({
      ...s,
      account: { email: form.email.trim().toLowerCase(), passwordHash, createdAt: new Date().toISOString() },
      profile: emptyProfile(form.fullName.trim(), form.email.trim().toLowerCase(), role),
    }));
    router.push("/profile/setup");
  }

  return (
    <main className="grid min-h-dvh flex-1 lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#0b1220] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-amber-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 h-[460px] w-[460px] rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:48px_48px]" />
        <Logo className="relative text-white" />
        <div className="relative max-w-lg">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold tracking-wide text-amber-300">● LIVE ACROSS THE UK</p>
          <h2 className="text-5xl font-semibold leading-[1.05] tracking-tight">Every live site near you.<br /><span className="bg-gradient-to-r from-amber-200 to-amber-500 bg-clip-text text-transparent">One profile that works as your CV.</span></h2>
          <ul className="mt-10 space-y-5 text-[15px] text-slate-300">
            {[
              ["🗺️", "See construction sites on a live map", "Search by postcode or your location, with start and end dates for every site."],
              ["🪪", "Verified cards, one profile", "CSCS, IPAF, right to work and tickets, checked once and shown to every firm."],
              ["📈", "A work history that builds itself", "Every site you work through Intrades is logged and confirmed by the site manager."],
            ].map(([icon, title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg ring-1 ring-white/10">{icon}</span>
                <span><span className="block font-semibold text-white">{title}</span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Private preview · © {new Date().getFullYear()} Intrades</p>
      </section>

      <section className="flex flex-col items-center justify-center bg-[#f5f6f8] px-4 py-10">
        <div className="mb-6 lg:hidden"><Logo className="text-slate-900" /></div>
        <div className="card w-full max-w-md p-7">
          <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
          <p className="mt-1 text-sm text-slate-500">Takes two minutes. Free to join.</p>
          <div className="mt-6 grid gap-2">
            {ROLES.map((r) => (
              <button key={r.id} type="button" onClick={() => setRole(r.id)}
                className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${role === r.id ? "border-amber-400 bg-amber-50/70 ring-4 ring-amber-100" : "border-slate-200 hover:border-slate-300"}`}>
                <span><span className="block font-semibold">{r.title}</span><span className="text-sm text-slate-500">{r.text}</span></span>
                <span className={`h-5 w-5 shrink-0 rounded-full border-2 ${role === r.id ? "border-amber-500 bg-amber-400 shadow-[inset_0_0_0_3px_#fff]" : "border-slate-300"}`} />
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="mt-6 grid gap-3.5">
            <div><label className="label" htmlFor="name">Full name</label>
              <input id="name" className="input" required autoComplete="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
            <div><label className="label" htmlFor="email">Email</label>
              <input id="email" className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label" htmlFor="pw">Password</label>
              <input id="pw" className="input" type="password" required autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button className="btn-brand mt-2 w-full py-3" type="submit">Continue</button>
            <p className="text-center text-xs text-slate-400">Prototype: your details stay on this device only.</p>
          </form>
        </div>
      </section>
    </main>
  );
}
