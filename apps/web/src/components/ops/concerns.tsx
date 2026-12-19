"use client";
// Anonymous concerns, part of H&S: anyone on site can raise one, with or without their name, and keeps a code to
// read the replies. H&S and site managers see the inbox and answer.
import { useState } from "react";
import { concernCode, type ConcernKind } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel } from "@/components/hub/common";
import { newId } from "@/lib/firm";
import { updateOps, useOps, type Concern } from "@/lib/siteops";
import { tr, type LangCode } from "@/lib/i18n";
import { Section, useLang } from "./common";

const KINDS: ConcernKind[] = ["safety", "bullying", "welfare", "pay", "wellbeing", "other"];

/** Who is looking: their name for replies and, for staff, their job title. */
type Person = { name: string; title: string };

export function ConcernsTab({ v, siteId, staff }: { v: Person; siteId: string; staff: boolean }) {
  const lang = useLang();
  const o = useOps();
  if (!o.hydrated) return null;
  if (staff) return <ConcernInbox v={v} siteId={siteId} />;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <RaiseConcern v={v} siteId={siteId} lang={lang} />
      <CheckCode lang={lang} />
    </div>
  );
}

function RaiseConcern({ v, siteId, lang }: { v: Person; siteId: string; lang: LangCode }) {
  const o = useOps();
  const [kind, setKind] = useState<ConcernKind>("welfare");
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(true);
  const [code, setCode] = useState<string | null>(null);
  if (code) return <Section title={tr(lang, "raise")}><p className="text-sm text-green-700">✓ {tr(lang, "saved")}</p><p className="mt-2 text-sm">{tr(lang, "code")}:</p><p className="mt-1 rounded-xl bg-slate-900 py-3 text-center font-mono text-2xl tracking-[0.3em] text-amber-300">{code}</p><button className="mt-3 text-sm underline" onClick={() => setCode(null)}>{tr(lang, "raise")}</button></Section>;
  return (
    <Section title={tr(lang, "raise")}>
      <form className="space-y-2" onSubmit={(e) => {
        e.preventDefault();
        const c = concernCode(Date.now() + o.concerns.length * 97);
        const item: Concern = { id: newId(), code: c, siteId, kind, text: text.trim(), at: new Date().toISOString(), name: anon ? null : v.name, status: "new", replies: [] };
        updateOps((s) => ({ ...s, concerns: [item, ...s.concerns] }));
        setText(""); setCode(c);
      }}>
        <div className="flex flex-wrap gap-1">{KINDS.map((k) => <button type="button" key={k} onClick={() => setKind(k)} className={`rounded-full px-2.5 py-1 text-xs ${kind === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{tr(lang, `kind_${k}`)}</button>)}</div>
        <textarea className="input min-h-24" required placeholder={tr(lang, "concernHint")} value={text} onChange={(e) => setText(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{tr(lang, "anon")}</label>
        <button className="btn-brand w-full">{tr(lang, "send")}</button>
      </form>
    </Section>
  );
}

function CheckCode({ lang }: { lang: LangCode }) {
  const o = useOps();
  const [code, setCode] = useState("");
  const [look, setLook] = useState("");
  const c = o.concerns.find((x) => x.code === look.trim().toUpperCase());
  return (
    <Section title={tr(lang, "replies")}>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setLook(code); }}><input className="input font-mono uppercase" placeholder="K7MX2Q" value={code} onChange={(e) => setCode(e.target.value)} aria-label={tr(lang, "code")} /><button className="btn-ghost">{tr(lang, "check")}</button></form>
      {look && (c ? <div className="mt-3 text-sm"><p className="text-slate-600">“{c.text}”</p><ul className="mt-2 space-y-2">{c.replies.map((r, i) => <li key={i} className="rounded-xl bg-teal-50 p-2"><b className="text-xs">{r.by} · {dayLabel(r.at)}</b><p>{r.text}</p></li>)}{!c.replies.length && <Empty>{tr(lang, "noReplies")}</Empty>}</ul></div> : <p className="mt-2 text-sm text-slate-500">–</p>)}
      <p className="mt-2 text-xs text-slate-500">Demo codes to try: K7MX2Q, P3RT9H</p>
    </Section>
  );
}

function ConcernInbox({ v, siteId }: { v: Person; siteId: string }) {
  const o = useOps();
  const list = o.concerns.filter((c) => c.siteId === siteId);
  const [state, setState] = useState<Concern["status"] | "all">("all");
  const shown = list.filter((c) => state === "all" || c.status === state);
  return (
    <Section title="Concerns raised on this site" action={<div className="flex gap-1 text-xs">{(["all", "new", "looking", "closed"] as const).map((k) => <button key={k} onClick={() => setState(k)} className={`rounded-lg px-2 py-1 ${state === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{k === "all" ? "All" : k === "looking" ? "Looking into it" : k[0].toUpperCase() + k.slice(1)} ({k === "all" ? list.length : list.filter((c) => c.status === k).length})</button>)}</div>}>
      <div className="mb-3 grid grid-cols-3 gap-2"><Stat label="New" value={list.filter((c) => c.status === "new").length} tone={list.some((c) => c.status === "new") ? "warn" : "good"} /><Stat label="Anonymous" value={`${list.length ? Math.round((list.filter((c) => !c.name).length / list.length) * 100) : 0}%`} /><Stat label="Answered" value={list.filter((c) => c.replies.length).length} /></div>
      <ul className="space-y-2">{shown.map((c) => <ConcernCard key={c.id} c={c} v={v} />)}{!shown.length && <Empty>Nothing here.</Empty>}</ul>
      <p className="mt-2 text-xs text-slate-500">Anonymous means anonymous: the site team never sees who sent it. Wellbeing concerns also go to the site&apos;s mental health first aiders.</p>
    </Section>
  );
}

function ConcernCard({ c, v }: { c: Concern; v: Person }) {
  const [reply, setReply] = useState("");
  const set = (patch: Partial<Concern>) => updateOps((s) => ({ ...s, concerns: s.concerns.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }));
  return (
    <li className="rounded-xl border border-slate-200 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><Pill tone={c.kind === "safety" || c.kind === "wellbeing" ? "bad" : "info"}>{tr("en", `kind_${c.kind}`)}</Pill><span className="text-xs text-slate-500">{dayLabel(c.at)} · {c.name ?? "Anonymous"} · code {c.code}</span><Pill tone={c.status === "new" ? "warn" : c.status === "closed" ? "good" : "muted"}>{c.status === "looking" ? "Looking into it" : c.status[0].toUpperCase() + c.status.slice(1)}</Pill></div>
      <p className="mt-1">{c.text}</p>
      {c.replies.map((r, i) => <p key={i} className="mt-1 rounded-lg bg-teal-50 p-2 text-xs"><b>{r.by}:</b> {r.text}</p>)}
      {c.status !== "closed" && <div className="mt-2 flex flex-wrap gap-2"><input className="input flex-1 py-1" placeholder="Reply (the reporter sees it with their code)" value={reply} onChange={(e) => setReply(e.target.value)} /><button className="btn-brand py-1" disabled={!reply.trim()} onClick={() => { set({ replies: [...c.replies, { at: new Date().toISOString(), by: `${v.name}, ${v.title.split(",")[0].toLowerCase()}`, text: reply.trim() }], status: "looking" }); setReply(""); }}>Reply</button><button className="btn-ghost py-1" onClick={() => set({ status: "closed" })}>Close</button></div>}
    </li>
  );
}
