"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { DemoNote } from "@/components/FirmUI";
import { useDemo, update } from "@/lib/store";
import { updateFirm } from "@/lib/firm";
import { lookupCompany, directorCheck, type CompanyRecord } from "@/lib/companies";

export default function CompanyPage() {
  return <RequireAccount><NavBar /><AddCompany /></RequireAccount>;
}

function AddCompany() {
  const s = useDemo();
  const router = useRouter();
  const [num, setNum] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rec, setRec] = useState<CompanyRecord | null>(null);
  const name = s.profile?.fullName ?? "";
  const ok = rec ? directorCheck(rec, name) : false;

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setRec(null); setBusy(true);
    const r = await lookupCompany(num, name);
    setBusy(false);
    if (!r) return setErr("That isn't a Companies House number. It's 8 characters, like 12345678 or SC123456, and is on your certificate of incorporation.");
    setRec(r);
  }

  function confirm() {
    if (!rec) return;
    const nice = rec.name.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()).replace(/\bLtd\b/i, "Ltd");
    update((st) => ({ ...st, company: { name: nice, number: rec.number, address: rec.address, checkedBy: "companies-house", checkedAt: new Date().toISOString() }, hat: null }));
    updateFirm((f) => ({ ...f, pack: { ...f.pack, company: f.pack.company || nice } }));
    router.push("/crew");
  }

  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4">
      <div>
        <h1 className="text-2xl font-bold">Verify your company</h1>
        <p className="text-sm text-slate-500">Show principal contractors your firm is real: we check it with Companies House and that you&apos;re a director. You can switch between your company and your own operative profile any time.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4 text-sm"><b>Operative side</b><p className="mt-1 text-slate-600">Your profile, cards, applications, timesheets and work history. Stays yours.</p></div>
        <div className="card p-4 text-sm"><b>Company side</b><p className="mt-1 text-slate-600">Crew, group job offers and compliance packs. Part of the Subcontractor plan, with the switch included.</p></div>
      </div>
      {s.profile?.role !== "contractor" ? (
        <div className="card p-5 text-sm text-slate-600">Company accounts are for subcontractors. If you run a firm, sign up as a subcontractor: you&apos;ll still have your own operative profile and can switch between the two.</div>
      ) : s.company ? (
        <div className="card space-y-2 p-5">
          <p className="text-sm font-semibold text-green-700">✓ Director check passed</p>
          <h2 className="text-lg font-bold">{s.company.name}</h2>
          <p className="text-sm text-slate-500">Company no. {s.company.number} · {s.company.address}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/crew" className="btn-brand">Go to company side</Link>
            <button className="btn-ghost" onClick={() => update((st) => ({ ...st, company: null, hat: null }))}>Remove verification</button>
          </div>
        </div>
      ) : (
        <form onSubmit={find} className="card space-y-3 p-5">
          <label className="label" htmlFor="num">Companies House company number</label>
          <div className="flex gap-2">
            <input id="num" className="input flex-1 uppercase" placeholder="e.g. 12345678" value={num} onChange={(e) => setNum(e.target.value)} required />
            <button className="btn-brand" disabled={busy}>{busy ? "Checking…" : "Check"}</button>
          </div>
          <p className="text-xs text-slate-500">We check the company is active and that <b>{name}</b> is listed as a current director. Only directors can verify a company.</p>
          {err && <p className="text-sm text-red-600">{err}</p>}
          {rec && (
            <div className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="font-bold">{rec.name}</div>
              <div className="text-slate-500">No. {rec.number} · {rec.status} · incorporated {rec.incorporated}</div>
              <div className="text-slate-500">{rec.address}</div>
              <ul className="mt-2 space-y-0.5">{rec.officers.map((o) => <li key={o.name}>{o.name} <span className="text-slate-500">({o.role})</span></li>)}</ul>
              {ok ? (
                <button type="button" className="btn-brand mt-3 w-full" onClick={confirm}>I&apos;m {name}, a director. Verify this company</button>
              ) : (
                <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-red-700">{name} isn&apos;t listed as a current director of this company, so it can&apos;t be verified on your account. Ask a director to invite you to their company instead.</p>
              )}
            </div>
          )}
        </form>
      )}
      <DemoNote>the Companies House reply is simulated: any valid number finds a company with you as director, except numbers starting with 9, which show someone else. The real build checks the live officer list.</DemoNote>
    </main>
  );
}
