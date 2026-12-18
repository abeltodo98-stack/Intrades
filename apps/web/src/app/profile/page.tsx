"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { AccountSwitch } from "@/components/AccountSwitch";
import { resetTeam } from "@/lib/team";
import { resetQuality } from "@/lib/quality";
import { RequireAccount } from "@/components/RequireAccount";
import { endorsementCounts } from "@intrades/shared";
import { useNetwork, member, resetNetwork, ME } from "@/lib/network";
import { useDemo, profileStrength, reset, isPremium, update, expiryAlerts, historyStats, demoHistory, type CheckStatus, type Profile } from "@/lib/store";

export default function ProfilePage() {
  return <RequireAccount><NavBar /><ProfileView /></RequireAccount>;
}

function Badge({ status }: { status: CheckStatus }) {
  if (status === "verified") return <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">✓ Verified</span>;
  if (status === "pending") return <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Awaiting check</span>;
  if (status === "self-declared") return <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">Self-declared</span>;
  return <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Not added</span>;
}

const STATUS_LABEL = { "available-now": ["🟢", "Available now"], looking: ["🔎", "Looking for work"], working: ["🦺", "Working"] } as const;
const LEVELS = ["", "Basic", "Some experience", "Competent", "Experienced", "Expert"];
const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "numeric" });

function Dots({ n }: { n: number }) {
  return <span className="inline-flex gap-0.5" aria-label={`${n} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-2 w-2 rounded-full ${i <= n ? "bg-amber-400" : "bg-slate-200"}`} />)}</span>;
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
          <p className="text-slate-700"><span className="font-semibold">{p.mainTrade || "No main trade yet"}</span>{p.yearsExperience != null && ` · ${p.yearsExperience} years`}</p>
          <p className="mt-1 text-sm text-slate-500">{p.postcode && `${p.postcode.toUpperCase()} · `}travels up to {p.travelMiles} miles{p.availableFrom && ` · available from ${p.availableFrom}`}</p>
          <StatusLine p={p} />
          <TrustBadges p={p} />
          <div className="mt-3">
            <div className="flex justify-between text-sm"><span className="font-medium">Profile strength</span><span>{strength.percent}%</span></div>
            <div className="mt-1 h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-amber-400" style={{ width: `${strength.percent}%` }} /></div>
            {strength.missing.length > 0 && <p className="mt-1 text-xs text-slate-500">Add: {strength.missing.join(", ")}</p>}
          </div>
        </div>
        <Link href="/profile/setup" className="btn-ghost">Edit</Link>
      </section>
      <AccountSwitch />

      <ExpiryAlerts p={p} />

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
            <div><div className="font-semibold">Right to work in the UK</div><div className="text-sm text-slate-500">{
              p.rightToWork.status === "not-provided" ? "Not added"
                : `${p.rightToWork.method === "digital-id" ? "Digital ID check" : "Home Office share code"}${p.rightToWork.checkedAt ? ` · checked ${p.rightToWork.checkedAt}` : ""}`}</div></div>
            <Badge status={p.rightToWork.status} />
          </li>
          {p.otherTickets.map((t, i) => (
            <li key={i} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
              {t.photo ? <img src={t.photo} alt={`${t.name} card`} className="h-12 w-20 rounded object-cover" /> : <div className="h-12 w-20 rounded bg-slate-100" />}
              <div><div className="font-semibold">{t.name}</div><div className="text-sm text-slate-500">{[t.number, t.expiry && `expires ${t.expiry}`].filter(Boolean).join(" · ")}</div></div>
              </div>
              <Badge status={t.status} />
            </li>
          ))}
        </ul>
      </section>

      <Skills p={p} />
      <WorkHistory p={p} />
      <WorkPhotos p={p} />
      <References p={p} />
      <Endorsements />

      <section className="card grid grid-cols-2 gap-3 p-5 text-sm sm:grid-cols-3">
        <div><div className="text-slate-500">Paid as</div><div className="font-medium">{({ gross: "CIS gross", net: "CIS net", paye: "PAYE", "": "Not set" } as const)[p.cisStatus]}</div></div>
        <div><div className="text-slate-500">Driving licence</div><div className="font-medium">{p.drivingLicence || "Not set"}</div></div>
        <div><div className="text-slate-500">Languages</div><div className="font-medium">{p.languages.length ? p.languages.map((l) => `${l.name} (${l.level})`).join(", ") : "Not set"}</div></div>
        <div><div className="text-slate-500">Day rate</div><div className="font-medium">{p.dayRate ? `£${p.dayRate}` : "Not set"}</div>
          {p.dayRate && <label className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><input type="checkbox" checked={p.showDayRate} onChange={(e) => save({ showDayRate: e.target.checked })} /> Shown to firms</label>}</div>
      </section>

      <button className="text-sm text-slate-500 underline" onClick={() => { reset(); resetNetwork(); resetTeam(); resetQuality(); router.replace("/signup"); }}>Sign out and clear demo data</button>
    </main>
  );
}

const save = (patch: Partial<Profile>) => update((st) => ({ ...st, profile: { ...st.profile!, ...patch } }));

function StatusLine({ p }: { p: Profile }) {
  const w = p.workStatus;
  const opts = [["", "Hidden"], ["available-now", "Available now"], ["looking", "Looking"], ["working", "Working"]] as const;
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
      {w.state && (
        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
          {STATUS_LABEL[w.state][0]} {STATUS_LABEL[w.state][1]}{w.state === "working" && w.site && ` at ${w.site}`}{w.state === "working" && w.until && `, free from ${w.until}`}
        </span>
      )}
      <select aria-label="Your status" className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600" value={w.state}
        onChange={(e) => save({ workStatus: { ...w, state: e.target.value as typeof w.state } })}>
        {opts.map(([v, l]) => <option key={v} value={v}>{v ? `Status: ${l}` : "Status: hidden"}</option>)}
      </select>
    </div>
  );
}

function TrustBadges({ p }: { p: Profile }) {
  const b: [string, string, boolean][] = [
    ["✓ Right to work", "bg-green-100 text-green-800", p.rightToWork.status === "verified"],
    [`✓ CSCS ${p.cscs?.cardType.split(" ")[0] ?? ""}`, "bg-green-100 text-green-800", p.cscs?.status === "verified" && !!p.cscs.number],
    ["🧰 Own tools", "bg-slate-100 text-slate-700", p.ownTools],
    ["🚐 Own van", "bg-slate-100 text-slate-700", p.ownVan],
    ["🚗 Own transport", "bg-slate-100 text-slate-700", p.ownTransport && !p.ownVan],
    [`🪪 Licence ${p.drivingLicence.split(" ")[0]}`, "bg-slate-100 text-slate-700", !!p.drivingLicence && p.drivingLicence !== "None"],
  ];
  const shown = b.filter(([, , on]) => on);
  if (!shown.length) return null;
  return <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">{shown.map(([t, c]) => <span key={t} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c}`}>{t}</span>)}</div>;
}

function ExpiryAlerts({ p }: { p: Profile }) {
  const alerts = expiryAlerts(p);
  if (!alerts.length) return null;
  return (
    <section className="card border-amber-300 bg-amber-50 p-4 text-sm">
      <h2 className="font-bold text-amber-900">Renew soon</h2>
      <ul className="mt-1 space-y-0.5 text-amber-900">
        {alerts.map((a) => <li key={a.label}><b>{a.label}</b> {a.days < 0 ? `expired ${-a.days} days ago` : a.days === 0 ? "expires today" : `expires in ${a.days} days`} ({a.expiry})</li>)}
      </ul>
    </section>
  );
}

function Skills({ p }: { p: Profile }) {
  if (!p.trades.length) return null;
  const ordered = [p.mainTrade, ...p.trades.filter((t) => t !== p.mainTrade)].filter(Boolean);
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between"><h2 className="font-bold">Trades and skills</h2><span className="text-xs text-slate-500">Levels are self-rated</span></div>
      <ul className="mt-3 space-y-2 text-sm">
        {ordered.map((t) => {
          const n = p.tradeLevels[t] ?? 0;
          return (
            <li key={t} className="flex items-center justify-between gap-3">
              <span>{t} {t === p.mainTrade && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Main trade</span>}</span>
              <span className="flex items-center gap-2 text-xs text-slate-500">{n ? <><Dots n={n} /> {LEVELS[n]}</> : "Not rated"}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WorkHistory({ p }: { p: Profile }) {
  const stats = historyStats(p.history);
  return (
    <section className="card p-5">
      <h2 className="font-bold">Work history</h2>
      <p className="mt-1 text-sm text-slate-600">Sites you work on through Intrades are added here automatically, with your trade and time on site, once the site manager confirms. This becomes your CV.</p>
      {p.history.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
          No confirmed sites yet
          <div><button type="button" className="mt-1 text-xs font-semibold text-amber-700 underline" onClick={() => save({ history: demoHistory(p.mainTrade) })}>Show example history (demo)</button></div>
        </div>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[[stats.sites, "confirmed sites"], [stats.totalWeeks, "weeks on site"], [stats.avgWeeks, "avg weeks per site"]].map(([n, l]) => (
              <div key={l} className="rounded-lg bg-slate-50 p-2"><div className="text-xl font-bold">{n}</div><div className="text-xs text-slate-500">{l}</div></div>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {[...p.history].sort((a, b) => b.from.localeCompare(a.from)).map((h, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div><div className="font-semibold">{h.site}</div><div className="text-slate-500">{h.trade} · {h.contractor}{h.postcode && ` · ${h.postcode}`}</div>
                  <div className="text-xs text-slate-500">{fmt(h.from)} to {fmt(h.to)}{h.confirmedBy && ` · confirmed by ${h.confirmedBy}`}</div></div>
                <Badge status={h.confirmed ? "verified" : "pending"} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function WorkPhotos({ p }: { p: Profile }) {
  if (!p.workPhotos.length) return null;
  return (
    <section className="card p-5">
      <h2 className="font-bold">Photos of my work</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">{p.workPhotos.map((src, i) => <img key={i} src={src} alt={`Work photo ${i + 1}`} className="h-28 w-full rounded-lg object-cover" />)}</div>
    </section>
  );
}

function References({ p }: { p: Profile }) {
  return (
    <section className="card p-5">
      <h2 className="font-bold">References</h2>
      {p.references.length === 0 ? <p className="mt-1 text-sm text-slate-500">None yet. <Link href="/profile/setup" className="underline">Request one</Link> from a site manager or foreman.</p> : (
        <ul className="mt-2 space-y-3">
          {p.references.map((r) => (
            <li key={r.id} className="text-sm">
              <div className="flex items-center justify-between gap-2"><div><b>{r.name}</b>{r.role && ` · ${r.role}`}{r.company && `, ${r.company}`}</div>
                {r.status === "received"
                  ? <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">✓ From referee</span>
                  : <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Requested</span>}</div>
              {r.status === "received" ? <blockquote className="mt-1 border-l-2 border-amber-400 pl-3 text-slate-700">“{r.quote}”</blockquote>
                : <p className="text-xs text-slate-500">Requested {r.requestedAt}. Waiting for their reply.</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Endorsements() {
  const n = useNetwork();
  const list = endorsementCounts(n.endorsements, ME);
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between"><h2 className="font-bold">Endorsements</h2><Link href="/network" className="text-sm font-semibold underline">{n.connections.length} connections</Link></div>
      {list.length === 0 ? <p className="mt-1 text-sm text-slate-500">None yet. Connections you’ve worked with can vouch for your trades. <Link href="/network" className="underline">Grow your network</Link></p> : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {list.map((e) => (
            <li key={e.skill}><b>{e.skill}</b> <span className="rounded-full bg-slate-900 px-1.5 text-xs text-white">{e.count}</span>
              <span className="text-slate-500"> from {e.from.map((id) => member(id)?.name).filter(Boolean).join(", ")}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}
