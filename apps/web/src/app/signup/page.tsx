"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { CSCS_CARD_TYPES } from "@intrades/shared";
import { update, hash, emptyProfile, validShareCode, formatShareCode, OPERATIVE_TYPES, type OperativeType, type Profile } from "@/lib/store";

const ROLES: { id: Profile["role"]; title: string; text: string }[] = [
  { id: "tradesperson", title: "I'm an operative", text: "Tradespeople, labourers, cleaners and site staff looking for work" },
  { id: "contractor", title: "I'm a subcontractor", text: "Trade firms: recruit and track your crew across sites" },
  { id: "main-contractor", title: "I'm a principal contractor", text: "Run your sites and projects, hire subcontractors and track every trade" },
];

export default function SignUp() {
  const router = useRouter();
  const [role, setRole] = useState<Profile["role"]>("tradesperson");
  const [opType, setOpType] = useState<OperativeType>("construction");
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [step, setStep] = useState<"account" | "checks">("account");
  const [card, setCard] = useState({ cardType: "", number: "", expiry: "" });
  const [rtw, setRtw] = useState<{ method: "share-code" | "digital-id"; shareCode: string; dateOfBirth: string }>({ method: "share-code", shareCode: "", dateOfBirth: "" });
  const [error, setError] = useState("");
  const noCard = role === "tradesperson" && opType === "cleaner-no-cscs";
  const today = new Date().toISOString().slice(0, 10);

  function toChecks(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Use at least 8 characters for your password.");
    setError("");
    setStep("checks");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!noCard) {
      if (!card.cardType || !card.number.trim() || !card.expiry) return setError("Add your CSCS card type, number and expiry date.");
      if (!/^\d{6,12}$/.test(card.number.replace(/\s+/g, ""))) return setError("Your CSCS card number is the 6 to 12 digit number on the back of the card.");
      if (card.expiry < today) return setError("That CSCS card has expired. Renew it, or sign up as a cleaner with no CSCS card for now.");
    }
    if (rtw.method === "share-code") {
      if (!validShareCode(rtw.shareCode)) return setError("A share code is 9 letters and numbers, like W4X 7YZ 2AB. Get one at gov.uk/prove-right-to-work.");
      if (!rtw.dateOfBirth) return setError("Add your date of birth. Firms need it with the share code to check it.");
    }
    const email = form.email.trim().toLowerCase();
    const passwordHash = await hash(form.password);
    const profile = emptyProfile(form.fullName.trim(), email, role);
    profile.operativeType = role === "tradesperson" ? opType : "construction";
    if (role === "tradesperson" && opType !== "construction") { profile.trades = ["Site cleaner", "Builders' cleaner"]; profile.mainTrade = "Site cleaner"; }
    if (!noCard) profile.cscs = { cardType: card.cardType, number: card.number.replace(/\s+/g, ""), expiry: card.expiry, front: null, back: null, status: "pending", checkedAt: "" };
    profile.rightToWork = rtw.method === "share-code"
      ? { method: "share-code", shareCode: formatShareCode(rtw.shareCode), dateOfBirth: rtw.dateOfBirth, status: "pending", checkedAt: "" }
      : { method: "digital-id", shareCode: "", dateOfBirth: rtw.dateOfBirth, status: "pending", checkedAt: "" };
    update((s) => ({ ...s, account: { email, passwordHash, createdAt: new Date().toISOString() }, profile }));
    router.push("/profile/setup");
  }

  // Step 2: everyone gives their right to work, and everyone but cleaners without a card gives their CSCS card.
  function renderChecks() {
    return (
      <form onSubmit={submit} className="grid gap-5">
        <div>
          <button type="button" className="text-sm text-slate-500" onClick={() => { setStep("account"); setError(""); }}>← Back</button>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{noCard ? "Your right to work" : "Your CSCS card and right to work"}</h1>
          <p className="mt-1 text-sm text-slate-500">Every firm needs these before you start. Add them once and they show on your profile for firms to check.</p>
        </div>
        {noCard ? (
          <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900">You’ll see cleaning jobs that don’t need a CSCS card. When you get one, add it to your profile and every site job shows up for you too.</p>
        ) : (
          <section className="grid gap-3">
            <h2 className="font-semibold">CSCS card</h2>
            <div><label className="label" htmlFor="ctype">Card type</label>
              <select id="ctype" className="input" required value={card.cardType} onChange={(e) => setCard({ ...card, cardType: e.target.value })}>
                <option value="">Choose</option>{CSCS_CARD_TYPES.map((c) => <option key={c}>{c}</option>)}
              </select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="cnum">Card number</label>
                <input id="cnum" className="input" required inputMode="numeric" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} /></div>
              <div><label className="label" htmlFor="cexp">Expiry date</label>
                <input id="cexp" className="input" required type="date" min={today} value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} /></div>
            </div>
            <p className="text-xs text-slate-500">Add photos of the front and back on the next screen.</p>
          </section>
        )}
        <section className="grid gap-3">
          <h2 className="font-semibold">Right to work in the UK</h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {([["share-code", "Share code", "From gov.uk/prove-right-to-work"], ["digital-id", "British or Irish passport", "No share code: checked by digital ID"]] as const).map(([m, t, d]) => (
              <label key={m} className={`flex cursor-pointer gap-2 rounded-lg border p-2.5 ${rtw.method === m ? "border-amber-400 bg-amber-50/70" : "border-slate-200"}`}>
                <input type="radio" name="rtw" className="mt-1" checked={rtw.method === m} onChange={() => setRtw({ ...rtw, method: m })} />
                <span><b>{t}</b><br /><span className="text-xs text-slate-500">{d}</span></span>
              </label>
            ))}
          </div>
          {rtw.method === "share-code" ? (
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="share">Share code</label>
                <input id="share" className="input font-mono uppercase tracking-wider" required placeholder="W4X 7YZ 2AB" value={rtw.shareCode} onChange={(e) => setRtw({ ...rtw, shareCode: formatShareCode(e.target.value) })} /></div>
              <div><label className="label" htmlFor="dob">Date of birth</label>
                <input id="dob" className="input" required type="date" max={today} value={rtw.dateOfBirth} onChange={(e) => setRtw({ ...rtw, dateOfBirth: e.target.value })} /></div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">You’ll check your passport and face once with a government-certified digital ID provider, about 3 minutes on your phone.</p>
          )}
        </section>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-brand w-full py-3" type="submit">Create account</button>
      </form>
    );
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
          {step === "checks" ? renderChecks() : <>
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
          {role === "tradesperson" && (
            <fieldset className="mt-4">
              <legend className="label">What kind of work?</legend>
              <div className="grid gap-1.5">
                {OPERATIVE_TYPES.map((o) => (
                  <label key={o.id} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm ${opType === o.id ? "border-amber-400 bg-amber-50/70" : "border-slate-200"}`}>
                    <input type="radio" name="optype" className="mt-1" checked={opType === o.id} onChange={() => setOpType(o.id)} />
                    <span><b>{o.title}</b><br /><span className="text-slate-500">{o.text}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <form onSubmit={toChecks} className="mt-6 grid gap-3.5">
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
          </>}
        </div>
      </section>
    </main>
  );
}
