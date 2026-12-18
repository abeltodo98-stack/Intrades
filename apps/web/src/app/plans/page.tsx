"use client";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useDemo, update, isPremium, activeRole } from "@/lib/store";

const PLANS = [
  { id: "tradesperson", name: "Operative", month: 4, year: 40, perks: ["Directions to every site", "Sites with 2+ years left", "\"Available now\" badge", "Priority in applicant lists and people search", "See who viewed your profile", "Advanced people filters"] },
  { id: "contractor", name: "Subcontractor", month: 20, year: 200, perks: ["Unlimited job posts", "Track workers across your sites", "List the sites you work on", "Unlimited outreach to workers and site managers", "Search everyone, beyond your network", "Switch between your company and your own operative profile in one login, at no extra cost"] },
  { id: "main-contractor", name: "Principal contractor", month: 40, year: 400, perks: ["Unlimited sites and projects", "List every trade package on site", "Hire subcontractors and operatives", "Track everyone on site", "Unlimited outreach and search", "Free staff logins for your whole team, by role", "Add freelance QC and H&S inspectors to sites as visitors"] },
];

export default function PlansPage() {
  return <RequireAccount><NavBar /><Plans /></RequireAccount>;
}

function Plans() {
  const s = useDemo();
  const premium = isPremium(s);
  const mine = activeRole(s);
  return (
    <main className="flex-1 bg-[linear-gradient(180deg,#0b1220_0,#0b1220_320px,#f5f6f8_320px)]">
     <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-10">
      <p className="text-center text-xs font-semibold tracking-[0.2em] text-amber-300">INTRADES PREMIUM</p>
      <h1 className="mt-2 text-center text-4xl font-semibold tracking-tight text-white">Get on site faster</h1>
      <p className="mt-2 text-center text-slate-400">First month free. Stay on and month two is half price. Cancel any time.</p>
      <p className="mt-1 text-center text-sm text-slate-400">Applying, alerts, inductions and timesheets are free for every worker.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.id} className={`card flex flex-col p-6 ${p.id === mine ? "relative ring-2 ring-amber-400 md:-translate-y-2" : ""}`}>
            {p.id === mine && <span className="mb-2 w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Your plan</span>}
            <h2 className="text-lg font-bold">{p.name}</h2>
            <p className="mt-2"><span className="text-4xl font-semibold tracking-tight">£{p.month}</span><span className="text-slate-500">/month</span></p>
            <p className="text-sm text-slate-500">or £{p.year}/year, 2 months free</p>
            <ol className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
              <li><b>Month 1:</b> free</li>
              <li><b>Month 2:</b> £{(p.month / 2).toFixed(2)} if you stay on</li>
              <li><b>Then:</b> £{p.month}/month</li>
            </ol>
            <ul className="mt-3 flex-1 space-y-1 text-sm">{p.perks.map((x) => <li key={x}>✓ {x}</li>)}</ul>
            {p.id === mine && (
              <button className={`mt-4 ${premium ? "btn-ghost" : "btn-brand"}`}
                onClick={() => update((st) => ({ ...st, plan: premium ? { tier: "free", trialEndsAt: null } : { tier: "premium", trialEndsAt: new Date(Date.now() + 30 * 864e5).toISOString() } }))}>
                {premium ? "Cancel (demo)" : "Start free month"}
              </button>
            )}
          </div>
        ))}
      </div>
      {premium && s.plan.trialEndsAt && <p className="mt-4 text-sm text-slate-600">Free month active until {new Date(s.plan.trialEndsAt).toLocaleDateString("en-GB")}.</p>}
      <p className="mt-8 text-center text-sm text-slate-600">Connecting and messaging are always free for operatives. Free firm plans can contact 5 new people a month outside their connections.</p>
      <p className="mt-2 text-center text-xs text-slate-500">Prototype: no payment is taken. Real billing uses Stripe on the web and App Store or Google Play billing in the apps.</p>
     </div>
    </main>
  );
}
