"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { PARKING_LABELS, formatDate, passCode, passValidity, startLabel } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useDemo } from "@/lib/store";
import { useJobsState } from "@/lib/jobs";

export default function PassPage() {
  return <RequireAccount><NavBar /><Pass /></RequireAccount>;
}

function Pass() {
  const { id } = useParams<{ id: string }>();
  const s = useDemo();
  const st = useJobsState();
  const hire = st.hires.find((h) => h.jobId === id && h.stage === "pass");
  const [qr, setQr] = useState("");
  const code = hire ? passCode(hire.id) : "";
  useEffect(() => {
    if (code) QRCode.toDataURL(`intrades:pass:${code}`, { margin: 1, width: 360 }).then(setQr).catch(() => {});
  }, [code]);
  if (!st.hydrated) return <main className="p-8 text-center text-slate-500">Loading…</main>;
  if (!hire) return <main className="p-8 text-center text-slate-500">No gate pass for this job yet. <Link href={`/jobs/${id}`} className="underline">Back to the job</Link></main>;
  const j = hire.job;
  const p = s.profile!;
  const valid = passValidity(j);
  return (
    <main className="mx-auto w-full max-w-sm space-y-3 p-4">
      <section className="card overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#0b1220,#1e293b)] p-5 text-white">
          <p className="text-xs font-semibold tracking-[0.2em] text-amber-300">GATE PASS</p>
          <h1 className="mt-1 text-lg font-semibold leading-snug">{j.site}</h1>
          <p className="text-sm text-slate-400">{j.firm} · {j.postcode}</p>
        </div>
        <div className="flex items-center gap-4 p-5">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200 ring-4 ring-green-500">
            {p.photo ? <img src={p.photo} alt={p.fullName} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-2xl font-bold text-slate-500">{p.fullName.slice(0, 1)}</div>}
          </div>
          <div className="text-sm">
            <div className="text-lg font-bold">{p.fullName}</div>
            <div className="text-slate-600">{j.trade}</div>
            {p.cscs?.number && <div className="text-slate-600">CSCS {p.cscs.cardType.split(" ")[0]} · {p.cscs.number}</div>}
            <div className="mt-1 font-semibold text-green-700">✓ Inducted · right to work checked</div>
          </div>
        </div>
        <div className="flex flex-col items-center border-t border-slate-100 p-5">
          {qr ? <img src={qr} alt={`Gate pass QR code ${code}`} className="h-48 w-48" /> : <div className="h-48 w-48 animate-pulse rounded bg-slate-100" />}
          <p className="mt-2 font-mono text-xl font-bold tracking-widest">{code}</p>
          <p className="text-xs text-slate-500">Valid {formatDate(valid.from)} to {formatDate(valid.to)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-slate-100 p-5 text-sm">
          <div><dt className="text-slate-500">First shift</dt><dd className="font-semibold">{startLabel(j)}</dd></div>
          <div><dt className="text-slate-500">Day rate</dt><dd className="font-semibold">£{j.dayRate}</dd></div>
          <div className="col-span-2"><dt className="text-slate-500">Parking</dt><dd className="font-medium">{PARKING_LABELS[j.parking]}{j.parkingNote && `. ${j.parkingNote}`}</dd></div>
          <div className="col-span-2"><dt className="text-slate-500">Bring</dt><dd className="font-medium">Your CSCS card, PPE (hard hat, boots, hi-vis, gloves, glasses){j.tickets.length > 1 && `, ${j.tickets.filter((t) => t !== "CSCS").join(", ")} cards`}</dd></div>
        </dl>
      </section>
      <p className="text-center text-xs text-slate-500">The gate scans the code to sign you in on day one. Demo: in the real build the principal contractor&apos;s gate system checks it.</p>
      <div className="flex gap-2">
        <Link href={`/jobs/${id}`} className="btn-ghost flex-1">The job</Link>
        <Link href="/work" className="btn-primary flex-1">My work</Link>
      </div>
    </main>
  );
}
