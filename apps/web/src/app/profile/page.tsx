"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useDemo, profileStrength, reset, isPremium } from "@/lib/store";

export default function ProfilePage() {
  return <RequireAccount><NavBar /><ProfileView /></RequireAccount>;
}

function Badge({ status }: { status: "verified" | "unverified" | "not-provided" }) {
  if (status === "verified") return <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">✓ Verified</span>;
  if (status === "unverified") return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Not checked yet</span>;
  return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Not added</span>;
}

function ProfileView() {
  const s = useDemo();
  const router = useRouter();
  const p = s.profile!;
  const strength = profileStrength(p);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <section className="card flex flex-col items-center gap-4 p-5 sm:flex-row sm:items-start">
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-full bg-slate-200 ring-4 ring-amber-400">
          {p.photo ? <img src={p.photo} alt={p.fullName} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-3xl font-bold text-slate-500">{p.fullName.slice(0, 1)}</div>}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-2xl font-bold">{p.fullName} {isPremium(s) && <span className="align-middle text-sm text-amber-600">★ Premium</span>}</h1>
          <p className="text-slate-600">{p.trades.join(" · ") || "No trades added"}{p.yearsExperience != null && ` · ${p.yearsExperience} years`}</p>
          <p className="mt-1 text-sm text-slate-500">{p.postcode && `${p.postcode.toUpperCase()} · `}travels up to {p.travelMiles} miles{p.availableFrom && ` · available from ${p.availableFrom}`}</p>
          <div className="mt-3">
            <div className="flex justify-between text-sm"><span className="font-medium">Profile strength</span><span>{strength.percent}%</span></div>
            <div className="mt-1 h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-amber-400" style={{ width: `${strength.percent}%` }} /></div>
            {strength.missing.length > 0 && <p className="mt-1 text-xs text-slate-500">Add: {strength.missing.join(", ")}</p>}
          </div>
        </div>
        <Link href="/profile/setup" className="btn-ghost">Edit</Link>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Cards and checks</h2>
        <ul className="space-y-3">
          <li className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {p.cscs?.front ? <img src={p.cscs.front} alt="CSCS card" className="h-12 w-20 rounded object-cover" /> : <div className="h-12 w-20 rounded bg-slate-100" />}
              <div><div className="font-semibold">CSCS card</div><div className="text-sm text-slate-500">{p.cscs?.number ? `${p.cscs.cardType} · ${p.cscs.number}${p.cscs.expiry ? ` · expires ${p.cscs.expiry}` : ""}` : "Not added"}</div></div>
            </div>
            <Badge status={p.cscs?.number ? p.cscs.status : "not-provided"} />
          </li>
          <li className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {p.ipaf?.photo ? <img src={p.ipaf.photo} alt="IPAF card" className="h-12 w-20 rounded object-cover" /> : <div className="h-12 w-20 rounded bg-slate-100" />}
              <div><div className="font-semibold">IPAF PAL card</div><div className="text-sm text-slate-500">{p.ipaf?.palNumber ? `${p.ipaf.palNumber} · ${p.ipaf.categories.join(", ") || "no categories"}` : "Not added"}</div></div>
            </div>
            <Badge status={p.ipaf?.palNumber ? p.ipaf.status : "not-provided"} />
          </li>
          <li className="flex items-center justify-between gap-3">
            <div><div className="font-semibold">Right to work in the UK</div><div className="text-sm text-slate-500">{p.rightToWork.shareCode ? `Share code ${p.rightToWork.shareCode.toUpperCase()}` : "Not added"}</div></div>
            <Badge status={p.rightToWork.status} />
          </li>
          {p.otherTickets.map((t, i) => (
            <li key={i} className="flex items-center justify-between gap-3">
              <div><div className="font-semibold">{t.name}</div><div className="text-sm text-slate-500">{[t.number, t.expiry && `expires ${t.expiry}`].filter(Boolean).join(" · ")}</div></div>
              <Badge status="unverified" />
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Work history</h2>
        <p className="mt-1 text-sm text-slate-600">Sites you work on through Intrades are added here automatically, with your trade and time on site, once the site manager confirms. This becomes your CV.</p>
        <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">No confirmed sites yet</div>
      </section>

      <section className="card grid grid-cols-2 gap-3 p-5 text-sm sm:grid-cols-3">
        <div><div className="text-slate-500">Paid as</div><div className="font-medium">{({ gross: "CIS gross", net: "CIS net", paye: "PAYE", "": "Not set" } as const)[p.cisStatus]}</div></div>
        <div><div className="text-slate-500">Own tools</div><div className="font-medium">{p.ownTools ? "Yes" : "No"}</div></div>
        <div><div className="text-slate-500">Own transport</div><div className="font-medium">{p.ownTransport ? "Yes" : "No"}</div></div>
        <div><div className="text-slate-500">Driving licence</div><div className="font-medium">{p.drivingLicence || "Not set"}</div></div>
        <div><div className="text-slate-500">Languages</div><div className="font-medium">{p.languages || "Not set"}</div></div>
        <div><div className="text-slate-500">Day rate (private)</div><div className="font-medium">{p.dayRate ? `£${p.dayRate}` : "Not set"}</div></div>
      </section>

      <button className="text-sm text-slate-500 underline" onClick={() => { reset(); router.replace("/signup"); }}>Sign out and clear demo data</button>
    </main>
  );
}
