"use client";
import { useEffect, useState } from "react";
import { daysFrom, expiryState, formatDate, worstExpiry, type ExpiryState } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { CREW_TABS, DemoNote, ExpiryPill, RoleNotice, SubTabs } from "@/components/FirmUI";
import { useFirm, updateFirm, newId, isoDay, fileToDataUrl, DOC_KINDS, type DocKind, type PackDoc } from "@/lib/firm";
import { useDemo } from "@/lib/store";

const MAX_KEEP = 400_000; // keep the file itself only when small, so it fits in this browser's storage

export default function CompliancePage() {
  return <RequireAccount><NavBar /><Compliance /></RequireAccount>;
}

function docState(kind: DocKind, docs: PackDoc[]): ExpiryState {
  const meta = DOC_KINDS.find((k) => k.kind === kind)!;
  const mine = docs.filter((d) => d.kind === kind);
  if (!mine.length) return "missing";
  if (!meta.expires) return "ok";
  const best = mine.map((d) => expiryState(d.expiry)).sort((a, b) => ["ok", "expiring", "expired", "missing"].indexOf(a) - ["ok", "expiring", "expired", "missing"].indexOf(b))[0];
  return best;
}

function Compliance() {
  const f = useFirm();
  const s = useDemo();
  const [uploading, setUploading] = useState<DocKind | null>(null);
  const docs = f.pack.docs;
  const required = DOC_KINDS.filter((k) => k.required);
  const states = required.map((k) => docState(k.kind, docs));
  const ready = states.filter((st) => st === "ok" || st === "expiring").length;
  const crewStates = f.crew.map((c) => worstExpiry(c.tickets.map((t) => expiryState(t.expiry))));
  const company = f.pack.company || s.profile?.fullName || "";

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <RoleNotice forRole="contractor" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Compliance pack</h1>
          <p className="text-sm text-slate-500">Upload once. Share with any principal contractor. They always see your latest documents.</p>
        </div>
        <SubTabs tabs={CREW_TABS} />
      </div>

      <section className="card flex flex-wrap items-center gap-5 p-5">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3.5" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke={ready === required.length ? "#16a34a" : "#f59e0b"} strokeWidth="3.5" strokeDasharray={`${(ready / required.length) * 100} 100`} strokeLinecap="round" /></svg>
          <span className="absolute inset-0 flex items-center justify-center text-lg font-bold">{ready}/{required.length}</span>
        </div>
        <div className="min-w-0 flex-1">
          <label className="label">Company name on the pack</label>
          <input className="input max-w-sm" value={company} placeholder="Your company" onChange={(e) => updateFirm((st) => ({ ...st, pack: { ...st.pack, company: e.target.value } }))} />
          <p className="mt-1.5 text-sm text-slate-600">{ready === required.length ? "Your pack has everything principal contractors usually ask for." : `${required.length - ready} required ${required.length - ready === 1 ? "document is" : "documents are"} missing or out of date.`}</p>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Documents</h2>
        <ul className="divide-y divide-slate-100">
          {DOC_KINDS.map((k) => {
            const mine = docs.filter((d) => d.kind === k.kind);
            const st = docState(k.kind, docs);
            return (
              <li key={k.kind} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{k.label} {k.required ? "" : <span className="text-xs font-normal text-slate-400">optional</span>}</div>
                    <div className="text-sm text-slate-500">{k.hint}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {(k.required || mine.length > 0) && <ExpiryPill state={st} label={st === "missing" ? "Missing" : st === "ok" ? (k.expires ? "In date" : "Uploaded") : undefined} days={mine[0]?.expiry ? daysFrom(mine[0].expiry) : undefined} />}
                    <button className="btn-ghost !px-3 !py-1 !text-sm" onClick={() => setUploading(uploading === k.kind ? null : k.kind)}>{mine.length ? "Add" : "Upload"}</button>
                  </div>
                </div>
                {mine.map((d) => (
                  <div key={d.id} className="mt-2 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className="text-lg">📄</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{d.title}</div>
                      <div className="truncate text-xs text-slate-500">{d.fileName} · {Math.round(d.fileSize / 1000)} KB · uploaded {formatDate(d.uploadedAt)}{d.expiry && ` · expires ${formatDate(d.expiry)}`}</div>
                    </div>
                    {d.expiry && <ExpiryPill state={expiryState(d.expiry)} days={daysFrom(d.expiry)} />}
                    {d.dataUrl && <a href={d.dataUrl} download={d.fileName} className="text-xs underline">Open</a>}
                    <button className="text-xs text-red-600 underline" onClick={() => updateFirm((st) => ({ ...st, pack: { ...st.pack, docs: st.pack.docs.filter((x) => x.id !== d.id) } }))}>Remove</button>
                  </div>
                ))}
                {uploading === k.kind && <UploadForm kind={k.kind} onDone={() => setUploading(null)} />}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Crew tickets</h2>
          <span className="text-sm text-slate-500">Included automatically from your crew</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-xl bg-green-50 p-3"><div className="text-2xl font-semibold text-green-700">{crewStates.filter((x) => x === "ok").length}</div>all in date</div>
          <div className="rounded-xl bg-amber-50 p-3"><div className="text-2xl font-semibold text-amber-600">{crewStates.filter((x) => x === "expiring").length}</div>expiring soon</div>
          <div className="rounded-xl bg-red-50 p-3"><div className="text-2xl font-semibold text-red-600">{crewStates.filter((x) => x === "expired").length}</div>expired</div>
        </div>
        <p className="mt-2 text-xs text-slate-500">A principal contractor sees each worker&apos;s card types and expiry dates, never card photos or personal details beyond name and trade.</p>
      </section>

      <Sharing company={company} ready={ready === required.length} />
      <DemoNote>files stay in this browser. Small files (under 400 KB) are kept so you can open them again; bigger ones keep only their name.</DemoNote>
    </main>
  );
}

function UploadForm({ kind, onDone }: { kind: DocKind; onDone: () => void }) {
  const meta = DOC_KINDS.find((k) => k.kind === kind)!;
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(meta.label);
  const [expiry, setExpiry] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    const dataUrl = file.size <= MAX_KEEP ? await fileToDataUrl(file).catch(() => null) : null;
    updateFirm((st) => ({ ...st, pack: { ...st.pack, docs: [...st.pack.docs, { id: newId(), kind, title: title.trim() || meta.label, fileName: file.name, fileSize: file.size, dataUrl, expiry, note: "", uploadedAt: isoDay(new Date()) }] } }));
    onDone();
  }
  return (
    <form onSubmit={save} className="mt-2 grid gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 sm:grid-cols-[1fr_1fr_auto]">
      <input type="file" required accept=".pdf,.doc,.docx,image/*" className="text-sm sm:col-span-3" onChange={(e) => { const fl = e.target.files?.[0] ?? null; setFile(fl); if (fl && title === meta.label) setTitle(`${meta.label}: ${fl.name.replace(/\.[^.]+$/, "")}`); }} />
      <input className="input !py-1.5" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Document title" />
      {meta.expires ? <input type="date" required className="input !py-1.5" value={expiry} onChange={(e) => setExpiry(e.target.value)} aria-label="Expiry date" /> : <span />}
      <button className="btn-primary !py-1.5 !text-sm" disabled={!file || busy}>Save</button>
    </form>
  );
}

function Sharing({ company, ready }: { company: string; ready: boolean }) {
  const f = useFirm();
  const [contractors, setContractors] = useState<string[]>([]);
  const [to, setTo] = useState("");
  const [site, setSite] = useState("");
  useEffect(() => {
    fetch("/data/sites.json").then((r) => r.json()).then((d) => setContractors([...new Set<string>(d.sites.map((x: { contractor: string }) => x.contractor))].filter(Boolean).sort())).catch(() => {});
  }, []);
  function share(e: React.FormEvent) {
    e.preventDefault();
    if (!to.trim()) return;
    updateFirm((st) => ({ ...st, pack: { ...st.pack, shares: [{ id: newId(), contractor: to.trim(), site: site.trim(), sharedAt: isoDay(new Date()) }, ...st.pack.shares] } }));
    setTo(""); setSite("");
  }
  return (
    <section className="card p-5">
      <h2 className="font-bold">Shared with</h2>
      <p className="text-sm text-slate-500">Principal contractors see {company || "your company"}&apos;s documents and crew tickets, and get the new version whenever you update one.</p>
      <form onSubmit={share} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className="input !py-2" list="contractor-list" placeholder="Principal contractor" value={to} onChange={(e) => setTo(e.target.value)} />
        <datalist id="contractor-list">{contractors.map((c) => <option key={c} value={c} />)}</datalist>
        <input className="input !py-2" placeholder="Site (optional)" value={site} onChange={(e) => setSite(e.target.value)} />
        <button className="btn-brand !py-2">Share pack</button>
      </form>
      {!ready && <p className="mt-2 text-xs text-amber-700">You can share now, but the principal contractor will see which documents are still missing.</p>}
      <ul className="mt-3 divide-y divide-slate-100">
        {f.pack.shares.map((sh) => (
          <li key={sh.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div><div className="font-medium">{sh.contractor}</div><div className="text-xs text-slate-500">{sh.site ? `${sh.site} · ` : ""}shared {formatDate(sh.sharedAt)}</div></div>
            <button className="text-xs text-red-600 underline" onClick={() => updateFirm((st) => ({ ...st, pack: { ...st.pack, shares: st.pack.shares.filter((x) => x.id !== sh.id) } }))}>Stop sharing</button>
          </li>
        ))}
        {!f.pack.shares.length && <li className="py-3 text-sm text-slate-500">Not shared with anyone yet.</li>}
      </ul>
    </section>
  );
}
