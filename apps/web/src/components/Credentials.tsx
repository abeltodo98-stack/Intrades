"use client";
// The cards and checks a firm needs before someone starts: CSCS card, right to work (share code and date of
// birth for the Home Office check), and every other ticket. One block, used on the operative's own profile,
// on profiles firms open from the network, and on applicants to a firm's job post.
import { useState } from "react";
import { daysUntil, formatShareCode, isNoCscsCleaner, type Profile } from "@/lib/store";

type Status = "not-provided" | "self-declared" | "pending" | "verified";

export interface Credentials {
  cscs: { cardType: string; number: string; expiry: string; status: Status; checkedAt: string; photo?: string | null } | null;
  /** A cleaner who signed up without a CSCS card. */
  noCscsCleaner: boolean;
  rightToWork: { method: "" | "digital-id" | "share-code"; shareCode: string; dateOfBirth: string; status: Status; checkedAt: string };
  tickets: { name: string; number: string; expiry: string; status: Status; photo?: string | null }[];
}

export function credentialsOf(p: Profile): Credentials {
  const tickets: Credentials["tickets"] = [];
  if (p.ipaf?.palNumber) tickets.push({ name: `IPAF PAL card${p.ipaf.categories.length ? ` (${p.ipaf.categories.join(", ")})` : ""}`, number: p.ipaf.palNumber, expiry: p.ipaf.expiry, status: p.ipaf.status, photo: p.ipaf.photo });
  p.otherTickets.forEach((t) => tickets.push({ name: t.name, number: t.number, expiry: t.expiry, status: t.status, photo: t.photo }));
  return {
    cscs: p.cscs?.number ? { cardType: p.cscs.cardType, number: p.cscs.number, expiry: p.cscs.expiry, status: p.cscs.status, checkedAt: p.cscs.checkedAt, photo: p.cscs.front } : null,
    noCscsCleaner: isNoCscsCleaner(p),
    rightToWork: { ...p.rightToWork },
    tickets,
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

const inDays = (n: number) => { const d = new Date(Date.now() + n * 86_400_000); return d.toISOString().slice(0, 10); };

/** Demo only: believable cards for the made-up people in the network and on applicant lists. */
export function demoCredentials(seed: { id: string; trade: string; cscsVerified?: boolean; cscsColour?: string }): Credentials {
  const h = hash(seed.id);
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 9 }, (_, i) => abc[hash(`${seed.id}:${i}`) % abc.length]).join("");
  const cleaner = /cleaner/i.test(seed.trade);
  const noCard = seed.cscsVerified === false && cleaner;
  const colour = seed.cscsColour ?? (/labourer|cleaner/i.test(seed.trade) ? "Green" : /manager|supervisor|foreman/i.test(seed.trade) ? "Gold" : "Blue");
  const type = { Green: "Green (Labourer)", Blue: "Blue (Skilled worker)", Gold: "Gold (Advanced craft / Supervisor)", Black: "Black (Manager)" }[colour] ?? colour;
  const british = h % 4 === 0;
  const tickets: Credentials["tickets"] = [];
  if (/electric/i.test(seed.trade)) tickets.push({ name: "ECS card", number: String(1000000 + (h % 8999999)), expiry: inDays(200 + (h % 600)), status: "verified" });
  if (/operator|slinger|crane/i.test(seed.trade)) tickets.push({ name: "CPCS", number: String(h % 9999999), expiry: inDays(90 + (h % 700)), status: "verified" });
  if (h % 3 === 0) tickets.push({ name: "First aid at work", number: "", expiry: inDays(40 + (h % 500)), status: "pending" });
  if (h % 2 === 0 && !cleaner) tickets.push({ name: "Asbestos awareness", number: "", expiry: inDays(120 + (h % 300)), status: "self-declared" });
  return {
    cscs: noCard ? null : { cardType: type, number: String(10000000 + (h % 89999999)), expiry: inDays(-20 + (h % 1400)), status: seed.cscsVerified === false ? "pending" : "verified", checkedAt: inDays(-(h % 300)) },
    noCscsCleaner: noCard,
    rightToWork: british
      ? { method: "digital-id", shareCode: "", dateOfBirth: "", status: "verified", checkedAt: inDays(-(h % 200)) }
      : { method: "share-code", shareCode: code, dateOfBirth: `${1970 + (h % 35)}-${String(1 + (h % 12)).padStart(2, "0")}-${String(1 + (h % 28)).padStart(2, "0")}`, status: h % 5 === 1 ? "pending" : "verified", checkedAt: inDays(-(h % 200)) },
    tickets,
  };
}

function Badge({ status }: { status: Status }) {
  if (status === "verified") return <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">✓ Verified</span>;
  if (status === "pending") return <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Awaiting check</span>;
  if (status === "self-declared") return <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">Self-declared</span>;
  return <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Not added</span>;
}

function Expiry({ date }: { date: string }) {
  if (!date) return null;
  const d = daysUntil(date);
  const nice = new Date(date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  if (d < 0) return <span className="font-semibold text-red-700">expired {nice}</span>;
  if (d <= 60) return <span className="font-semibold text-amber-700">expires {nice}</span>;
  return <span>expires {nice}</span>;
}

function Row({ children, status, photo }: { children: React.ReactNode; status: Status; photo?: string | null }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-3">{photo && <img src={photo} alt="" className="h-12 w-20 shrink-0 rounded object-cover" />}{children}</div>
      <Badge status={status} />
    </li>
  );
}

const fmtDob = (d: string) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");

/**
 * `view`: "own" (the operative's own profile), "firm" (a firm: card numbers, share code and date of birth to run
 * the checks), or "peer" (another operative: only whether each check is done).
 */
export function CredentialsCard({ c, view, name, compact }: { c: Credentials; view: "own" | "firm" | "peer"; name?: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const full = view !== "peer";
  const r = c.rightToWork;
  const copy = () => { navigator.clipboard?.writeText(r.shareCode.replace(/\s+/g, "")); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className={compact ? "" : "card p-5"}>
      {!compact && (
        <div className="mb-3">
          <h2 className="font-bold">Right to work and cards</h2>
          <p className="text-xs text-slate-500">{view === "own" ? "Firms you apply to, and firms that open your profile, see this so they can run the checks without asking you."
            : view === "firm" ? `Everything you need to check ${name ? name.split(" ")[0] : "them"} before they start.`
            : "Card numbers and share codes are only shown to firms."}</p>
        </div>
      )}
      <ul className="divide-y divide-slate-100 text-sm">
        <Row status={r.status}>
          <div className="min-w-0">
            <div className="font-semibold">Right to work in the UK</div>
            {r.status === "not-provided" ? <div className="text-slate-500">Not added</div>
              : r.method === "digital-id" ? <div className="text-slate-500">British or Irish passport, checked with a certified digital ID provider{r.checkedAt && ` on ${r.checkedAt}`}</div>
              : full ? (
                <div className="mt-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">Share code</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold tracking-wider">{formatShareCode(r.shareCode)}</span>
                    {view === "firm" && <button type="button" onClick={copy} className="text-xs font-semibold text-amber-700 underline">{copied ? "Copied" : "Copy"}</button>}
                  </div>
                  {r.dateOfBirth && <div className="text-slate-500">Date of birth <span className="font-medium text-slate-800">{fmtDob(r.dateOfBirth)}</span></div>}
                  {view === "firm" && <a href="https://www.gov.uk/view-right-to-work" target="_blank" rel="noreferrer" className="inline-block text-xs font-semibold underline">Check it on GOV.UK →</a>}
                  {r.status === "verified" && r.checkedAt && <div className="text-xs text-green-700">Checked with the Home Office on {r.checkedAt}</div>}
                </div>
              ) : <div className="text-slate-500">Home Office share code{r.status === "verified" ? ", checked" : ""}</div>}
          </div>
        </Row>
        <Row status={c.cscs ? c.cscs.status : "not-provided"} photo={full ? c.cscs?.photo : null}>
          <div className="min-w-0">
            <div className="font-semibold">CSCS card</div>
            {c.cscs ? (
              <div className="text-slate-500">{c.cscs.cardType}{full && <> · <span className="font-mono text-slate-800">{c.cscs.number}</span></>} · <Expiry date={c.cscs.expiry} />
                {c.cscs.status === "verified" && c.cscs.checkedAt && <div className="text-xs text-green-700">Checked with CSCS Smart Check on {c.cscs.checkedAt}</div>}</div>
            ) : <div className="text-slate-500">{c.noCscsCleaner ? "Cleaner with no CSCS card: for cleaning jobs that don't need one" : "Not added"}</div>}
          </div>
        </Row>
        {c.tickets.map((t, i) => (
          <Row key={i} status={t.status} photo={full ? t.photo : null}>
            <div className="min-w-0">
              <div className="font-semibold">{t.name}</div>
              <div className="text-slate-500">{[full && t.number].filter(Boolean).join("")}{full && t.number && t.expiry && " · "}<Expiry date={t.expiry} />{!t.number && !t.expiry && "No expiry"}</div>
            </div>
          </Row>
        ))}
        {!c.tickets.length && <li className="py-2.5 text-slate-500 last:pb-0">No other tickets added</li>}
      </ul>
    </div>
  );
}
