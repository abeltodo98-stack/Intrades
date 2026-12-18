"use client";
import Link from "next/link";
import { formatDate } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { CREW_TABS, DemoNote, Initials, RoleNotice, SubTabs } from "@/components/FirmUI";
import { useFirm, updateFirm, type JobOffer } from "@/lib/firm";

export default function OffersPage() {
  return <RequireAccount><NavBar /><Offers /></RequireAccount>;
}

const REPLY_STYLE = { sent: "bg-slate-100 text-slate-600", accepted: "bg-green-100 text-green-800", declined: "bg-red-50 text-red-700" } as const;
const REPLY_TEXT = { sent: "Waiting", accepted: "✓ Accepted", declined: "Declined" } as const;

function Offers() {
  const f = useFirm();
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <RoleNotice forRole="contractor" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Job offers</h1>
          <p className="text-sm text-slate-500">Send one offer to several workers, then see who&apos;s in.</p>
        </div>
        <SubTabs tabs={CREW_TABS} />
      </div>
      {!f.offers.length && (
        <div className="card p-8 text-center">
          <p className="text-slate-600">No offers yet.</p>
          <Link href="/crew" className="btn-brand mt-3">Pick workers from your crew</Link>
        </div>
      )}
      {f.offers.map((o) => <OfferCard key={o.id} o={o} />)}
      <DemoNote>replies to new offers are simulated a few seconds after sending.</DemoNote>
    </main>
  );
}

function OfferCard({ o }: { o: JobOffer }) {
  const f = useFirm();
  const accepted = o.replies.filter((r) => r.status === "accepted").length;
  const waiting = o.replies.filter((r) => r.status === "sent").length;
  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{o.trade} · {o.site}</h2>
          <p className="text-sm text-slate-500">{o.postcode} · starts {formatDate(o.start)} · {o.weeks} weeks · £{o.dayRate}/day</p>
          {o.note && <p className="mt-1 text-sm text-slate-700">{o.note}</p>}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-semibold">{accepted}<span className="text-base text-slate-400">/{o.replies.length}</span></div>
          <div className="text-xs text-slate-500">accepted{waiting ? `, ${waiting} waiting` : ""}</div>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-green-500 transition-all" style={{ width: `${(accepted / Math.max(1, o.replies.length)) * 100}%` }} />
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {o.replies.map((r) => {
          const c = f.crew.find((x) => x.id === r.workerId);
          return (
            <li key={r.workerId} className="flex items-center gap-3 py-2">
              <Initials name={c?.name ?? "?"} className="h-8 w-8 text-xs" />
              <div className="flex-1 text-sm"><span className="font-medium">{c?.name ?? "Removed worker"}</span>{c && <span className="text-slate-500"> · {c.trade}</span>}</div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${REPLY_STYLE[r.status]}`}>{REPLY_TEXT[r.status]}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>Sent {new Date(o.sentAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
        <button className="underline" onClick={() => updateFirm((s) => ({ ...s, offers: s.offers.filter((x) => x.id !== o.id) }))}>{waiting ? "Withdraw offer" : "Remove"}</button>
      </div>
    </section>
  );
}
