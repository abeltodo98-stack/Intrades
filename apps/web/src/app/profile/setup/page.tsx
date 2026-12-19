"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CSCS_CARD_TYPES, IPAF_CATEGORIES } from "@intrades/shared";
import { TradePicker } from "@/components/TradePicker";
import { RequireAccount } from "@/components/RequireAccount";
import { PhotoInput } from "@/components/PhotoInput";
import { Logo } from "@/components/Logo";
import { useDemo, update, readImage, formatShareCode, TICKET_SUGGESTIONS, type Profile, type Reference } from "@/lib/store";

const STEPS = ["Photo", "Trades and skills", "Cards and tickets", "Right to work", "Work preferences", "Your work and references"];
const today = () => new Date().toISOString().slice(0, 10);
const LEVELS = ["", "Basic", "Some experience", "Competent", "Experienced", "Expert"];

export default function SetupPage() {
  return <RequireAccount><Setup /></RequireAccount>;
}

function Setup() {
  const s = useDemo();
  const router = useRouter();
  // /profile/setup?step=cards opens straight on the cards (from "add your CSCS card" links).
  const [step, setStep] = useState(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("step") === "cards" ? 2 : 0));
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
            <p className="text-sm text-slate-600">Pick every trade you can work in. Firms search by these.</p>
            <TradePicker value={p.trades} onChange={(trades) => set({ trades, mainTrade: trades.includes(p.mainTrade) ? p.mainTrade : trades[0] ?? "" })} />
            {p.trades.length > 0 && <TradeLevels p={p} set={set} />}
            <div className="max-w-40"><label className="label" htmlFor="yrs">Years in construction</label>
              <input id="yrs" className="input" type="number" min={0} max={60} value={p.yearsExperience ?? ""} onChange={(e) => set({ yearsExperience: e.target.value ? Number(e.target.value) : null })} /></div>
          </div>
        )}

        {step === 2 && <Cards p={p} set={set} />}

        {step === 3 && (
          <div className="grid gap-4">
            <RightToWork p={p} set={set} />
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
            <div><label className="label" htmlFor="rate">Expected day rate (£)</label>
              <input id="rate" className="input" inputMode="numeric" value={p.dayRate} onChange={(e) => set({ dayRate: e.target.value })} />
              <label className="mt-1 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={p.showDayRate} onChange={(e) => set({ showDayRate: e.target.checked })} /> Show my day rate to firms</label></div>
            <div><label className="label" htmlFor="lic">Driving licence</label>
              <select id="lic" className="input" value={p.drivingLicence} onChange={(e) => set({ drivingLicence: e.target.value })}>
                {["", "None", "B (car)", "B+E", "C1 (7.5t)", "C (HGV)"].map((v) => <option key={v} value={v}>{v || "Choose"}</option>)}
              </select></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.ownTools} onChange={(e) => set({ ownTools: e.target.checked })} /> I have my own tools</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.ownTransport} onChange={(e) => set({ ownTransport: e.target.checked })} /> I have my own transport</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.ownVan} onChange={(e) => set({ ownVan: e.target.checked })} /> I have my own van</label>
            <div className="sm:col-span-2"><Languages p={p} set={set} /></div>
            <div className="sm:col-span-2"><WorkStatus p={p} set={set} /></div>
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-6">
            <WorkPhotos p={p} set={set} />
            <References p={p} set={set} />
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
  const cscs = p.cscs ?? { cardType: "", number: "", expiry: "", front: null, back: null, status: "pending" as const, checkedAt: "" };
  const ipaf = p.ipaf ?? { palNumber: "", categories: [], expiry: "", photo: null, status: "pending" as const, checkedAt: "" };
  const blank = { name: "", number: "", expiry: "", photo: null as string | null };
  const [ticket, setTicket] = useState(blank);
  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <h2 className="font-semibold">CSCS card</h2>
        {p.operativeType === "cleaner-no-cscs" && !cscs.number && (
          <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900">You signed up as a cleaner with no CSCS card, so you see cleaning jobs that don’t need one. Got a card now? Add it here and every job that needs a CSCS card shows up for you.</p>
        )}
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
        {cscs.number && (cscs.status === "verified"
          ? <p className="text-sm font-medium text-green-700">✓ Checked with CSCS Smart Check on {cscs.checkedAt}</p>
          : <p className="text-sm text-slate-600">Awaiting a CSCS Smart Check. <DemoVerify onClick={() => set({ cscs: { ...cscs, status: "verified", checkedAt: today() } })} /></p>)}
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
        {ipaf.palNumber && (ipaf.status === "verified"
          ? <p className="text-sm font-medium text-green-700">✓ Checked with IPAF on {ipaf.checkedAt}</p>
          : <p className="text-sm text-slate-600">Awaiting a check with IPAF. <DemoVerify onClick={() => set({ ipaf: { ...ipaf, status: "verified", checkedAt: today() } })} /></p>)}
      </section>

      <section className="grid gap-3">
        <h2 className="font-semibold">Other tickets</h2>
        <p className="text-sm text-slate-600">CPCS or NPORS plant, SSSTS, SMSTS, PASMA, ECS, first aid, asbestos awareness…</p>
        {p.otherTickets.map((t, i) => (
          <div key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="flex items-center gap-2">
              {t.photo && <img src={t.photo} alt="" className="h-8 w-12 rounded object-cover" />}
              <span><b>{t.name}</b> {t.number && `· ${t.number}`} {t.expiry && `· expires ${t.expiry}`}
                <span className="ml-1 text-xs text-slate-500">({t.status === "verified" ? "verified" : t.status === "pending" ? "awaiting check" : "self-declared"})</span></span>
            </span>
            <span className="flex shrink-0 gap-3">
              {t.status === "pending" && <DemoVerify onClick={() => set({ otherTickets: p.otherTickets.map((x, j) => (j === i ? { ...x, status: "verified" } : x)) })} />}
              <button type="button" className="text-slate-500 underline" onClick={() => set({ otherTickets: p.otherTickets.filter((_, j) => j !== i) })}>Remove</button>
            </span>
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-[2fr_1.4fr_1.4fr_auto]">
          <input className="input" placeholder="Ticket, e.g. SSSTS" aria-label="Ticket name" list="ticket-names" value={ticket.name} onChange={(e) => setTicket({ ...ticket, name: e.target.value })} />
          <datalist id="ticket-names">{TICKET_SUGGESTIONS.map((t) => <option key={t} value={t} />)}</datalist>
          <input className="input" placeholder="Number" aria-label="Ticket number" value={ticket.number} onChange={(e) => setTicket({ ...ticket, number: e.target.value })} />
          <input className="input" type="date" aria-label="Ticket expiry" value={ticket.expiry} onChange={(e) => setTicket({ ...ticket, expiry: e.target.value })} />
          <button type="button" className="btn-ghost" disabled={!ticket.name} onClick={() => { set({ otherTickets: [...p.otherTickets, { ...ticket, status: ticket.photo ? "pending" : "self-declared" }] }); setTicket(blank); }}>Add</button>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <label className="btn-ghost cursor-pointer">{ticket.photo ? "Change card photo" : "Add a photo of the card"}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setTicket({ ...ticket, photo: await readImage(f) }); }} /></label>
          <span className="text-xs text-slate-500">With a photo the ticket goes for checking. Without one it shows as self-declared.</span>
        </div>
      </section>
    </div>
  );
}

/** Prototype only: stands in for the real CSCS, IPAF, ticket or ID provider check. */
function DemoVerify({ onClick }: { onClick: () => void }) {
  return <button type="button" className="text-xs font-semibold text-amber-700 underline" onClick={onClick}>Simulate check (demo)</button>;
}

type SetFn = (patch: Partial<Profile>) => void;

function TradeLevels({ p, set }: { p: Profile; set: SetFn }) {
  return (
    <div className="grid gap-2">
      <div><span className="label">Main trade and skill levels</span>
        <p className="text-xs text-slate-500">Pick your main trade. Rate yourself from 1 to 5 in each trade. Firms see this marked as self-rated.</p></div>
      {p.trades.map((t) => {
        const lvl = p.tradeLevels[t] ?? 0;
        return (
          <div key={t} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="main-trade" checked={p.mainTrade === t} onChange={() => set({ mainTrade: t })} />
              <span className={p.mainTrade === t ? "font-semibold" : ""}>{t}</span>{p.mainTrade === t && <span className="text-xs text-amber-700">Main</span>}</label>
            <span className="flex items-center gap-1" role="group" aria-label={`${t} skill level`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" title={LEVELS[n]} aria-pressed={lvl === n} onClick={() => set({ tradeLevels: { ...p.tradeLevels, [t]: n } })}
                  className={`h-7 w-7 rounded-full border text-xs font-semibold ${n <= lvl ? "border-amber-500 bg-amber-400 text-slate-900" : "border-slate-300 bg-white text-slate-500"}`}>{n}</button>
              ))}
              <span className="ml-1 w-28 text-xs text-slate-500">{LEVELS[lvl] || "Not rated"}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function RightToWork({ p, set }: { p: Profile; set: SetFn }) {
  const r = p.rightToWork;
  const choose = (method: Profile["rightToWork"]["method"]) => set({ rightToWork: { ...r, method, status: method === "share-code" && !r.shareCode ? "not-provided" : method ? "pending" : "not-provided" } });
  return (
    <div className="grid gap-3">
      <p className="text-sm text-slate-600">Firms must check you can work in the UK before you start. Do it once here and every firm can see it is done.</p>
      <label className={`flex gap-3 rounded-lg border p-3 text-sm ${r.method === "digital-id" ? "border-amber-500 bg-amber-50" : "border-slate-200"}`}>
        <input type="radio" name="rtw" checked={r.method === "digital-id"} onChange={() => choose("digital-id")} />
        <span><b>British or Irish passport</b><br />Check your passport and face once with a government-certified digital ID provider. Takes about 3 minutes on your phone.</span>
      </label>
      <label className={`flex gap-3 rounded-lg border p-3 text-sm ${r.method === "share-code" ? "border-amber-500 bg-amber-50" : "border-slate-200"}`}>
        <input type="radio" name="rtw" checked={r.method === "share-code"} onChange={() => choose("share-code")} />
        <span><b>Everyone else</b><br />Add a share code from <span className="font-medium">gov.uk/prove-right-to-work</span>. It is checked with the Home Office.</span>
      </label>
      {r.method === "share-code" && (
        <div><label className="label" htmlFor="share">Right to work share code</label>
          <input id="share" className="input font-mono uppercase tracking-wider" placeholder="e.g. W4X 7YZ 2AB" value={r.shareCode}
            onChange={(e) => { const shareCode = formatShareCode(e.target.value); set({ rightToWork: { ...r, shareCode, status: shareCode ? "pending" : "not-provided" } }); }} /></div>
      )}
      {r.method === "share-code" && (
        <div className="max-w-52"><label className="label" htmlFor="dob">Date of birth</label>
          <input id="dob" className="input" type="date" value={r.dateOfBirth} onChange={(e) => set({ rightToWork: { ...r, dateOfBirth: e.target.value } })} />
          <p className="mt-1 text-xs text-slate-500">Firms need it with the share code to run the check.</p></div>
      )}
      {r.status === "verified" && <p className="text-sm font-medium text-green-700">✓ Right to work checked on {r.checkedAt}</p>}
      {r.status === "pending" && <p className="text-sm text-slate-600">Awaiting check. <DemoVerify onClick={() => set({ rightToWork: { ...r, status: "verified", checkedAt: today() } })} /></p>}
    </div>
  );
}

function Languages({ p, set }: { p: Profile; set: SetFn }) {
  const [name, setName] = useState("");
  const levels = ["native", "fluent", "conversational", "basic"] as const;
  return (
    <div className="grid gap-2">
      <span className="label">Languages you speak</span>
      <div className="flex flex-wrap gap-2">
        {p.languages.map((l, i) => (
          <span key={i} className="chip border-slate-300">
            {l.name}
            <select aria-label={`${l.name} level`} className="bg-transparent text-xs text-slate-600" value={l.level}
              onChange={(e) => set({ languages: p.languages.map((x, j) => (j === i ? { ...x, level: e.target.value as typeof l.level } : x)) })}>
              {levels.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <button type="button" aria-label={`Remove ${l.name}`} className="text-slate-400" onClick={() => set({ languages: p.languages.filter((_, j) => j !== i) })}>×</button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input className="input" placeholder="Add a language, e.g. Romanian" aria-label="Add a language" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn-ghost" disabled={!name.trim()} onClick={() => { set({ languages: [...p.languages, { name: name.trim(), level: "fluent" }] }); setName(""); }}>Add</button>
      </div>
    </div>
  );
}

function WorkStatus({ p, set }: { p: Profile; set: SetFn }) {
  const w = p.workStatus;
  const opts = [["", "Don't show a status"], ["available-now", "Available now"], ["looking", "Looking for work"], ["working", "Working on a site"]] as const;
  return (
    <div className="grid gap-2">
      <span className="label">Your status <span className="font-normal text-slate-500">(optional)</span></span>
      <div className="flex flex-wrap gap-2">
        {opts.map(([v, l]) => (
          <button key={v} type="button" onClick={() => set({ workStatus: { ...w, state: v } })} className={`chip ${w.state === v ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-300"}`}>{l}</button>
        ))}
      </div>
      {w.state === "working" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div><label className="label" htmlFor="ws-site">Site</label><input id="ws-site" className="input" placeholder="Site or project name" value={w.site} onChange={(e) => set({ workStatus: { ...w, site: e.target.value } })} /></div>
          <div><label className="label" htmlFor="ws-until">Free from</label><input id="ws-until" className="input" type="date" value={w.until} onChange={(e) => set({ workStatus: { ...w, until: e.target.value } })} /></div>
        </div>
      )}
    </div>
  );
}

function WorkPhotos({ p, set }: { p: Profile; set: SetFn }) {
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">Photos of your work <span className="font-normal text-slate-500">(up to 6)</span></h2>
      <p className="text-sm text-slate-600">Finished jobs you are proud of. No faces or addresses.</p>
      <div className="grid grid-cols-3 gap-2">
        {p.workPhotos.map((src, i) => (
          <div key={i} className="relative">
            <img src={src} alt={`Work photo ${i + 1}`} className="h-24 w-full rounded-lg object-cover" />
            <button type="button" aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs" onClick={() => set({ workPhotos: p.workPhotos.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        {p.workPhotos.length < 6 && (
          <label className="flex h-24 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500 hover:border-amber-400">
            + Add photo
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ workPhotos: [...p.workPhotos, await readImage(f, 400)] }); }} />
          </label>
        )}
      </div>
    </section>
  );
}

function References({ p, set }: { p: Profile; set: SetFn }) {
  const blank = { name: "", company: "", role: "", contact: "" };
  const [r, setR] = useState(blank);
  function add() {
    const ref: Reference = { ...r, id: crypto.randomUUID(), status: "requested", quote: "", requestedAt: today() };
    set({ references: [...p.references, ref] });
    setR(blank);
  }
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">References</h2>
      <p className="text-sm text-slate-600">Add a site manager or foreman you have worked for. Intrades sends them a short form, and only what they write appears on your profile.</p>
      {p.references.map((x) => (
        <div key={x.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span><b>{x.name}</b>{x.role && ` · ${x.role}`}{x.company && `, ${x.company}`}
            <span className="ml-1 text-xs text-slate-500">({x.status === "received" ? "received" : `requested ${x.requestedAt}`})</span></span>
          <span className="flex shrink-0 gap-3">
            {x.status === "requested" && <button type="button" className="text-xs font-semibold text-amber-700 underline"
              onClick={() => set({ references: p.references.map((y) => (y.id === x.id ? { ...y, status: "received", quote: "Reliable, on time every day and left the work area clean. Would have back on site." } : y)) })}>Simulate reply (demo)</button>}
            <button type="button" className="text-slate-500 underline" onClick={() => set({ references: p.references.filter((y) => y.id !== x.id) })}>Remove</button>
          </span>
        </div>
      ))}
      <div className="grid gap-2 sm:grid-cols-2">
        <input className="input" placeholder="Their name" aria-label="Referee name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
        <input className="input" placeholder="Their role, e.g. Site manager" aria-label="Referee role" value={r.role} onChange={(e) => setR({ ...r, role: e.target.value })} />
        <input className="input" placeholder="Company" aria-label="Referee company" value={r.company} onChange={(e) => setR({ ...r, company: e.target.value })} />
        <input className="input" placeholder="Mobile or email" aria-label="Referee mobile or email" value={r.contact} onChange={(e) => setR({ ...r, contact: e.target.value })} />
      </div>
      <button type="button" className="btn-ghost justify-self-start" disabled={!r.name || !r.contact} onClick={add}>Request reference</button>
    </section>
  );
}
