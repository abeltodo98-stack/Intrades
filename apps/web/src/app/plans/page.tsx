"use client";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useDemo, update, isPremium } from "@/lib/store";

const PLANS = [
  { id: "tradesperson", name: "Trades Premium", month: 4, year: 40, perks: ["Apply for jobs", "Message contractors and site managers", "Sites with 2+ years left", "\"Available now\" badge", "Priority in applicant lists", "Job alerts near you"] },
  { id: "contractor", name: "Contractor", month: 20, year: 200, perks: ["Unlimited job posts", "Track workers across your sites", "List the sites you work on", "Contact other site managers"] },
  { id: "main-contractor", name: "Main contractor", month: 40, year: 400, perks: ["Unlimited sites and projects", "List every trade package on site", "Hire contractors and workers", "Track everyone on site"] },
];

export default function PlansPage() {
  return <RequireAccount><NavBar /><Plans /></RequireAccount>;
}

function Plans() {
  const s = useDemo();
  const premium = isPremium(s);
  const mine = s.profile?.role ?? "tradesperson";
  return (
    <main className="mx-auto w-full max-w-5xl p-4">
      <h1 className="text-2xl font-bold">Go Premium</h1>
      <p className="mt-1 text-slate-600">Your first month is free. Stay on and month two is half price. Cancel any time.</p>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.id} className={`card flex flex-col p-5 ${p.id === mine ? "ring-2 ring-amber-400" : ""}`}>
            {p.id === mine && <span className="mb-2 w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Your plan</span>}
            <h2 className="text-lg font-bold">{p.name}</h2>
            <p className="mt-1"><span className="text-3xl font-bold">£{p.month}</span><span className="text-slate-500">/month</span></p>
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
      <p className="mt-6 text-xs text-slate-500">Prototype: no payment is taken. Real billing uses Stripe on the web and App Store or Google Play billing in the apps.</p>
    </main>
  );
}
