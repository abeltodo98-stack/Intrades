"use client";
// Shared pieces for the quality and safety hub: location picker, QR codes, scanner, offline banner, snag cards.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { daysFrom, locationPath, parseScan, type ExpiryState, type SiteLocation } from "@intrades/shared";
import { PhotoInput } from "@/components/PhotoInput";
import { isoDay } from "@/lib/firm";
import type { Issue, Severity } from "@/lib/team";
import { assigneeName, clearPending, isOffline, moveIssue, setForceOffline, useQuality, type HubEvent } from "@/lib/quality";
import type { HubViewer } from "@/lib/hubViewer";

export const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const day = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const today = () => isoDay(new Date());

export const SEV: Record<Severity, string> = { high: "bg-red-100 text-red-800", medium: "bg-amber-100 text-amber-800", low: "bg-slate-100 text-slate-700" };
export const TONE: Record<string, string> = { good: "bg-green-100 text-green-800", warn: "bg-amber-100 text-amber-800", bad: "bg-red-100 text-red-800", info: "bg-sky-100 text-sky-800", muted: "bg-slate-100 text-slate-600" };

export function Pill({ tone = "muted", children }: { tone?: keyof typeof TONE | string; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[tone] ?? TONE.muted}`}>{children}</span>;
}

export function DuePill({ state, days }: { state: ExpiryState; days: number | null }) {
  if (state === "missing") return <Pill tone="bad">Never checked</Pill>;
  if (state === "expired") return <Pill tone="bad">Overdue {days != null ? `${-days}d` : ""}</Pill>;
  if (state === "expiring") return <Pill tone="warn">{days === 0 ? "Due today" : `Due in ${days}d`}</Pill>;
  return <Pill tone="good">OK · due in {days}d</Pill>;
}

/** Re-renders once a minute so permit countdowns stay right. */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function LocationPicker({ locations, siteId, value, onChange, required, placeholder = "Where on site?" }: { locations: SiteLocation[]; siteId: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string }) {
  const mine = locations.filter((l) => l.siteId === siteId);
  const depth = (l: SiteLocation) => locationPath(mine, l.id).split(" › ").length - 1;
  const ordered: SiteLocation[] = [];
  const walk = (parent: string | null) => mine.filter((l) => l.parentId === parent).forEach((l) => { ordered.push(l); walk(l.id); });
  walk(null);
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} required={required} aria-label="Location">
      <option value="">{placeholder}</option>
      {ordered.map((l) => <option key={l.id} value={l.id}>{"\u00a0\u00a0".repeat(depth(l))}{l.name}</option>)}
    </select>
  );
}

export function QrImage({ text, size = 160, className = "" }: { text: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then((s) => { if (live) setSvg(s); });
    return () => { live = false; };
  }, [text]);
  return <div className={className} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Opens the camera and reads an Intrades location QR, where the browser can (BarcodeDetector), or takes the printed code. */
export function ScanButton({ className = "btn-brand", label = "📷 Scan a location QR" }: { className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className={className} onClick={() => setOpen(true)}>{label}</button>
    {open && <Scanner onClose={() => setOpen(false)} />}
  </>;
}

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

function Scanner({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState("");
  const [canScan] = useState(() => !!(window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector && !!navigator.mediaDevices?.getUserMedia);
  const [note, setNote] = useState(canScan ? "" : "This browser can't read QR codes itself. Use the phone's camera app, or type the code printed under the QR.");
  const { locations } = useQuality();
  useEffect(() => {
    const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
    if (!canScan || !W.BarcodeDetector) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const det = new W.BarcodeDetector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(async (s) => {
      stream = s;
      if (!video.current) return;
      video.current.srcObject = s;
      await video.current.play();
      while (!stop) {
        const found = await det.detect(video.current).catch(() => []);
        const id = found.map((f) => parseScan(f.rawValue)).find(Boolean);
        if (id) { stop = true; router.push(`/q/${id}`); return; }
        await new Promise((r) => setTimeout(r, 300));
      }
    }).catch(() => setNote("Camera not available. Type the code printed under the QR instead."));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [router, canScan]);
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseScan(code);
    if (id && locations.some((l) => l.id === id)) router.push(`/q/${id}`);
    else setNote("No location with that code.");
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-4 text-slate-900" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex justify-between"><b>Scan a location QR</b><button onClick={onClose} aria-label="Close">✕</button></div>
        {canScan && <video ref={video} className="aspect-square w-full rounded-xl bg-slate-900 object-cover" muted playsInline />}
        {note && <p className="mt-2 text-sm text-slate-600">{note}</p>}
        <form onSubmit={go} className="mt-2 flex gap-2"><input className="input flex-1" placeholder="Code under the QR, e.g. st0-c3-r2" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn-brand">Open</button></form>
        <div className="mt-2 flex flex-wrap gap-1 text-xs text-slate-500">Demo codes: {["st0-c3-r2", "st0-c4-f02", "st0-scaf-e", "st0-c0-plant"].map((c) => <button key={c} className="underline" onClick={() => router.push(`/q/${c}`)}>{c}</button>)}</div>
      </div>
    </div>
  );
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
}

export function useOffline(): boolean {
  return useSyncExternalStore(subscribeOnline, isOffline, () => false);
}

/** Shows when there's no signal, how many changes are waiting, and syncs them when signal is back. */
export function OfflineBanner({ demoSwitch = false }: { demoSwitch?: boolean }) {
  const offline = useOffline();
  const { pending, hydrated } = useQuality();
  const [synced, setSynced] = useState(0);
  useEffect(() => {
    if (offline || !pending.length) return;
    const n = pending.length;
    const t = setTimeout(() => { clearPending(); setSynced(n); setTimeout(() => setSynced(0), 4000); }, 1200);
    return () => clearTimeout(t);
  }, [offline, pending.length]);
  if (!hydrated) return null;
  return (
    <div className="space-y-2">
      {offline && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-sm text-white"><span>📵 <b>No signal.</b> Keep working: photos and changes are saved on this phone{pending.length ? ` (${pending.length} waiting to sync)` : ""}.</span>{demoSwitch && <button className="text-xs underline" onClick={() => setForceOffline(false)}>Signal back (demo)</button>}</div>}
      {!offline && pending.length > 0 && <div className="rounded-xl bg-sky-50 px-3.5 py-2 text-sm text-sky-900">🔄 Signal back: syncing {pending.length} change{pending.length === 1 ? "" : "s"}…</div>}
      {!offline && synced > 0 && <div className="rounded-xl bg-green-50 px-3.5 py-2 text-sm text-green-800">✓ {synced} change{synced === 1 ? "" : "s"} made offline synced.</div>}
      {!offline && demoSwitch && <button className="text-xs text-slate-500 underline" onClick={() => setForceOffline(true)}>📵 Try it with no signal (demo)</button>}
    </div>
  );
}

/** A snag or safety issue with its photos, trail and the actions the viewer may take. */
export function IssueCard({ i, v, locations, canVerify, showFix = true }: { i: Issue; v: HubViewer; locations: SiteLocation[]; canVerify: boolean; showFix?: boolean }) {
  const [fixing, setFixing] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [trail, setTrail] = useState(false);
  const overdue = i.state === "open" && i.due < today();
  const who = assigneeName(i, v.name);
  const where = i.locationId ? locationPath(locations, i.locationId) : i.location;
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 gap-3">
          {(i.fixPhoto || i.photo) && <img src={(i.fixPhoto || i.photo)!} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />}
          <div className="min-w-0">
            <b>{i.category === "safety" ? "⚠️ " : ""}{i.title}</b>
            <div className="text-xs text-slate-500">{i.locationId ? <Link className="underline" href={`/q/${i.locationId}`}>{where}</Link> : where}</div>
            <div className="mt-0.5 text-xs">{i.company}{who ? <> · <b>{who}</b></> : ""} · raised by {i.raisedBy} {day(i.raisedAt)}</div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEV[i.severity]}`}>{i.severity}</span>
          {i.state === "open" && <span className={`text-xs ${overdue ? "font-semibold text-red-700" : "text-slate-500"}`}>{overdue ? `Overdue ${-daysFrom(i.due)}d` : `Due ${day(i.due)}`}</span>}
          {i.state === "fixed" && <Pill tone="info">Fixed, to check</Pill>}
          {i.state === "closed" && <Pill tone="good">Closed</Pill>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
        {showFix && i.state === "open" && !fixing && <button className="btn-brand py-1 text-xs" onClick={() => setFixing(true)}>✓ Mark fixed with photo</button>}
        {i.state === "fixed" && canVerify && <><button className="font-semibold text-green-700 underline" onClick={() => moveIssue(i, "closed", v.name, "Checked and closed")}>Check and close</button><button className="text-red-700 underline" onClick={() => moveIssue(i, "open", v.name, "Reopened: not fixed")}>Reopen</button></>}
        <button className="text-slate-500 underline" onClick={() => setTrail(!trail)}>{trail ? "Hide" : "Show"} trail ({i.history.length})</button>
      </div>
      {fixing && (
        <div className="mt-2 grid items-end gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[160px_1fr]">
          <PhotoInput label="Photo of the fix" capture="environment" value={photo} onChange={setPhoto} />
          <div className="flex gap-2"><button className="btn-brand flex-1" disabled={!photo} onClick={() => { moveIssue(i, "fixed", v.name, "Marked fixed", photo); setFixing(false); }}>Send for checking</button><button className="btn-ghost" onClick={() => setFixing(false)}>Cancel</button></div>
          {!photo && <p className="text-xs text-slate-500 sm:col-span-2">A photo is needed, so the checker can see it&apos;s done before walking up.</p>}
        </div>
      )}
      {trail && <Trail items={i.history} />}
    </li>
  );
}

export function Trail({ items }: { items: Pick<HubEvent, "at" | "by" | "text" | "photo" | "offline">[] }) {
  return (
    <ol className="mt-2 space-y-1.5 border-l-2 border-slate-200 pl-3 text-xs">
      {items.map((h, k) => (
        <li key={k} className="flex gap-2">
          <span className="min-w-0"><span className="text-slate-500">{day(h.at)} {time(h.at)}</span> · <b>{h.by}</b>: {h.text}{h.offline && <span className="ml-1 text-slate-400">(made offline)</span>}</span>
          {h.photo && <img src={h.photo} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />}
        </li>
      ))}
    </ol>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">{children}</p>;
}
