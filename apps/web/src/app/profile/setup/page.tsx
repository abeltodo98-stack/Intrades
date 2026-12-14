"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TRADES, CSCS_CARD_TYPES, IPAF_CATEGORIES } from "@intrades/shared";
import { RequireAccount } from "@/components/RequireAccount";
import { PhotoInput } from "@/components/PhotoInput";
import { Logo } from "@/components/Logo";
import { useDemo, update, type Profile } from "@/lib/store";

const STEPS = ["Photo", "Trades", "Cards and tickets", "Right to work", "Work preferences"];

export default function SetupPage() {
  return <RequireAccount><Setup /></RequireAccount>;
}

function Setup() {
  const s = useDemo();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(s.profile!);
  const set = (patch: Partial<Profile>) => setP((prev) => ({ ...prev, ...patch }));

  function next() {
    update((st) => ({ ...st, profile: p }));
    if (step < STEPS.length - 1) setStep(step + 1);
    else router.push("/map");
  }

  return (
    <main className="flex flex-1 flex-col items-center bg-slate-100 px-4 py-8">
      <div className="mb-4 text-xl"><Logo /></div>
      <div className="card w-full max-w-xl p-6">
        <ol className="mb-5 flex gap-1">
          {STEPS.map((t, i) => <li key={t} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-amber-400" : "bg-slate-200"}`} title={t} />)}
        </ol>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Step {step + 1} of {STEPS.length}</p>
        <h1 className="mb-4 text-xl font-bold">{STEPS[step]}</h1>

        {step === 0 && (
          <div className="grid gap-4">
            <p className="text-sm text-slate-600">Use a clear passport-style photo, face on, plain background. Firms compare it with your CSCS card, so it needs to match.</p>
            <div className="flex items-center gap-6">
              <PhotoInput label="Your photo" round capture="user" value={p.photo} onChange={(photo) => set({ photo, photoSource: photo ? "selfie" : null })} />
              <ul className="text-sm text-slate-600 list-disc pl-4"><li>No hat or sunglasses</li><li>Good light</li><li>Just you in the picture</li></ul>
            </div>
            <div><label className="label" htmlFor="phone">Mobile number</label>
              <input id="phone" className="input" type="tel" autoComplete="tel" value={p.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              {TRADES.map((t) => {
                const on = p.trades.includes(t);
                return <button key={t} type="button" onClick={() => set({ trades: on ? p.trades.filter((x) => x !== t) : [...p.trades, t] })}
                  className={`chip ${on ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-300 bg-white"}`}>{t}</button>;
              })}
            </div>
            <div className="max-w-40"><label className="label" htmlFor="yrs">Years in construction</label>
              <input id="yrs" className="input" type="number" min={0} max={60} value={p.yearsExperience ?? ""} onChange={(e) => set({ yearsExperience: e.target.value ? Number(e.target.value) : null })} /></div>
          </div>
        )}

        {step === 2 && <Cards p={p} set={set} />}

        {step === 3 && (
          <div className="grid gap-4">
            <p className="text-sm text-slate-600">Firms must check you can work in the UK before you start. Add a share code from <span className="font-medium">gov.uk/prove-right-to-work</span> and they will not need to ask.</p>
            <div><label className="label" htmlFor="share">Right to work share code</label>
              <input id="share" className="input uppercase" placeholder="e.g. W4X 7YZ 2AB" value={p.rightToWork.shareCode}
                onChange={(e) => set({ rightToWork: { shareCode: e.target.value, status: e.target.value ? "unverified" : "not-provided" } })} />
              <p className="mt-1 text-xs text-slate-500">British or Irish passport holders can skip this for now. Automatic Home Office checks come in a later version.</p></div>
            <div><span className="label">How are you paid?</span>
              <div className="flex flex-wrap gap-2">
                {([["gross", "CIS gross"], ["net", "CIS net (20%)"], ["paye", "PAYE"]] as const).map(([v, l]) => (
                  <button key={v} type="button" onClick={() => set({ cisStatus: v })} className={`chip ${p.cisStatus === v ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-300"}`}>{l}</button>
                ))}
              </div></div>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="pc">Home postcode</label>
              <input id="pc" className="input uppercase" value={p.postcode} onChange={(e) => set({ postcode: e.target.value })} /></div>
            <div><label className="label" htmlFor="miles">How far will you travel?</label>
              <select id="miles" className="input" value={p.travelMiles} onChange={(e) => set({ travelMiles: Number(e.target.value) })}>
                {[5, 10, 25, 50, 100].map((m) => <option key={m} value={m}>Up to {m} miles</option>)}
              </select></div>
            <div><label className="label" htmlFor="avail">Available from</label>
              <input id="avail" className="input" type="date" value={p.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} /></div>
            <div><label className="label" htmlFor="rate">Expected day rate (£, private)</label>
              <input id="rate" className="input" inputMode="numeric" value={p.dayRate} onChange={(e) => set({ dayRate: e.target.value })} /></div>
            <div><label className="label" htmlFor="lic">Driving licence</label>
              <select id="lic" className="input" value={p.drivingLicence} onChange={(e) => set({ drivingLicence: e.target.value })}>
                {["", "None", "B (car)", "B+E", "C1 (7.5t)", "C (HGV)"].map((v) => <option key={v} value={v}>{v || "Choose"}</option>)}
              </select></div>
            <div><label className="label" htmlFor="lang">Languages</label>
              <input id="lang" className="input" value={p.languages} onChange={(e) => set({ languages: e.target.value })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.ownTools} onChange={(e) => set({ ownTools: e.target.checked })} /> I have my own tools</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.ownTransport} onChange={(e) => set({ ownTransport: e.target.checked })} /> I have my own transport</label>
          </div>
        )}

        <div className="mt-6 flex justify-between">
          <button type="button" className="btn-ghost" onClick={() => (step ? setStep(step - 1) : router.push("/map"))}>{step ? "Back" : "Skip for now"}</button>
          <button type="button" className="btn-brand" onClick={next}>{step === STEPS.length - 1 ? "Find sites near me" : "Next"}</button>
        </div>
      </div>
    </main>
  );
}

function Cards({ p, set }: { p: Profile; set: (patch: Partial<Profile>) => void }) {
  const cscs = p.cscs ?? { cardType: "", number: "", expiry: "", front: null, back: null, status: "unverified" as const };
  const ipaf = p.ipaf ?? { palNumber: "", categories: [], expiry: "", photo: null, status: "unverified" as const };
  const [ticket, setTicket] = useState({ name: "", number: "", expiry: "" });
  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <h2 className="font-semibold">CSCS card</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="ctype">Card type</label>
            <select id="ctype" className="input" value={cscs.cardType} onChange={(e) => set({ cscs: { ...cscs, cardType: e.target.value } })}>
              <option value="">Choose</option>{CSCS_CARD_TYPES.map((c) => <option key={c}>{c}</option>)}
            </select></div>
          <div><label className="label" htmlFor="cnum">Card number</label>
            <input id="cnum" className="input" value={cscs.number} onChange={(e) => set({ cscs: { ...cscs, number: e.target.value } })} /></div>
          <div><label className="label" htmlFor="cexp">Expiry date</label>
            <input id="cexp" className="input" type="date" value={cscs.expiry} onChange={(e) => set({ cscs: { ...cscs, expiry: e.target.value } })} /></div>
          <PhotoInput label="Front of card" capture="environment" value={cscs.front} onChange={(front) => set({ cscs: { ...cscs, front } })} />
          <PhotoInput label="Back of card" capture="environment" value={cscs.back} onChange={(back) => set({ cscs: { ...cscs, back } })} />
        </div>
        {!p.photo && cscs.front && (
          <button type="button" className="text-left text-sm text-amber-700 underline" onClick={() => set({ photo: cscs.front, photoSource: "cscs" })}>Use my CSCS card as my profile photo</button>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="font-semibold">IPAF PAL card <span className="font-normal text-slate-500">(if you have one)</span></h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="pal">PAL card number</label>
            <input id="pal" className="input" value={ipaf.palNumber} onChange={(e) => set({ ipaf: { ...ipaf, palNumber: e.target.value } })} /></div>
          <div><label className="label" htmlFor="pexp">Expiry date</label>
            <input id="pexp" className="input" type="date" value={ipaf.expiry} onChange={(e) => set({ ipaf: { ...ipaf, expiry: e.target.value } })} /></div>
          <div className="sm:col-span-2"><span className="label">Categories</span>
            <div className="flex flex-wrap gap-2">{IPAF_CATEGORIES.map((c) => {
              const on = ipaf.categories.includes(c);
              return <button key={c} type="button" onClick={() => set({ ipaf: { ...ipaf, categories: on ? ipaf.categories.filter((x) => x !== c) : [...ipaf.categories, c] } })}
                className={`chip ${on ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-300"}`}>{c}</button>;
            })}</div></div>
          <PhotoInput label="Photo of PAL card" capture="environment" value={ipaf.photo} onChange={(photo) => set({ ipaf: { ...ipaf, photo } })} />
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="font-semibold">Other tickets</h2>
        <p className="text-sm text-slate-600">CPCS or NPORS plant, SSSTS, SMSTS, PASMA, ECS, first aid, asbestos awareness…</p>
        {p.otherTickets.map((t, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span><b>{t.name}</b> {t.number && `· ${t.number}`} {t.expiry && `· expires ${t.expiry}`}</span>
            <button type="button" className="text-slate-500 underline" onClick={() => set({ otherTickets: p.otherTickets.filter((_, j) => j !== i) })}>Remove</button>
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-[2fr_1.4fr_1.4fr_auto]">
          <input className="input" placeholder="Ticket, e.g. SSSTS" aria-label="Ticket name" value={ticket.name} onChange={(e) => setTicket({ ...ticket, name: e.target.value })} />
          <input className="input" placeholder="Number" aria-label="Ticket number" value={ticket.number} onChange={(e) => setTicket({ ...ticket, number: e.target.value })} />
          <input className="input" type="date" aria-label="Ticket expiry" value={ticket.expiry} onChange={(e) => setTicket({ ...ticket, expiry: e.target.value })} />
          <button type="button" className="btn-ghost" disabled={!ticket.name} onClick={() => { set({ otherTickets: [...p.otherTickets, ticket] }); setTicket({ name: "", number: "", expiry: "" }); }}>Add</button>
        </div>
      </section>
    </div>
  );
}
