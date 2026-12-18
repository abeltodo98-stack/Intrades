"use client";
// Welfare and wellbeing: anonymous concerns with a reply code, support lines, and welfare facilities rated per site.
// Plus toolbox talks in each operative's own language.
import { useState } from "react";
import { WELFARE_FACILITIES, concernCode, welfareScores, type ConcernKind, type Facility } from "@intrades/shared";
import { Stat } from "@/components/FirmUI";
import { Empty, Pill, day as dayLabel } from "@/components/hub/common";
import { newId } from "@/lib/firm";
import { updateOps, useOps, type Concern } from "@/lib/siteops";
import { updateQuality, useQuality } from "@/lib/quality";
import { TALKS, LANGS, tr, type LangCode } from "@/lib/i18n";
import type { OpsViewer } from "@/lib/opsViewer";
import { Section, useLang } from "./common";

const KINDS: ConcernKind[] = ["safety", "bullying", "welfare", "pay", "wellbeing", "other"];

export function WelfareTab({ v, siteId }: { v: OpsViewer; siteId: string }) {
  const lang = useLang();
  const o = useOps();
  const scores = welfareScores(o.ratings, siteId);
  const staff = v.lens === "manager" || v.lens === "logistics";
  return (
    <div className="space-y-4">
      <SupportLines lang={lang} />
      <div className="grid gap-4 sm:grid-cols-2">
        <RaiseConcern v={v} siteId={siteId} lang={lang} />
        <Section title={`${tr(lang, "rate")}${scores.overall != null ? ` · ${scores.overall}★` : ""}`}>
          <Scores scores={scores} />
          <RateForm v={v} siteId={siteId} lang={lang} />
        </Section>
      </div>
      {staff ? <ConcernInbox v={v} siteId={siteId} /> : <CheckCode lang={lang} />}
    </div>
  );
}

function SupportLines({ lang }: { lang: LangCode }) {
  return (
    <section className="card overflow-hidden">
      <div className="bg-[linear-gradient(135deg,#0f766e,#115e59)] p-4 text-white">
        <h2 className="text-lg font-bold">💬 {tr(lang, "talk")}</h2>
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <a className="rounded-xl bg-white/10 p-3 ring-1 ring-white/20 hover:bg-white/20" href="tel:03456051956"><b className="block text-base">0345 605 1956</b>{tr(lang, "lighthouse")}</a>
          <a className="rounded-xl bg-white/10 p-3 ring-1 ring-white/20 hover:bg-white/20" href="sms:85258?body=HARDHAT"><b className="block text-base">HARDHAT → 85258</b>{tr(lang, "hardhat")}</a>
          <a className="rounded-xl bg-white/10 p-3 ring-1 ring-white/20 hover:bg-white/20" href="tel:116123"><b className="block text-base">116 123</b>{tr(lang, "samaritans")}</a>
        </div>
        <p className="mt-2 text-xs text-teal-100">{tr(lang, "emergency")}. Lighthouse also helps with money worries, injury and family hardship, for anyone in construction and their families.</p>
      </div>
    </section>
  );
}

function RaiseConcern({ v, siteId, lang }: { v: OpsViewer; siteId: string; lang: LangCode }) {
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

function Scores({ scores }: { scores: ReturnType<typeof welfareScores> }) {
  return (
    <ul className="mb-3 space-y-1 text-sm">{scores.byFacility.map((f) => (
      <li key={f.facility} title={`${f.facility}: ${f.avg ?? "no ratings"} out of 5`}>
        <div className="flex justify-between"><span>{f.facility}</span><b className={`tabular-nums ${f.avg != null && f.avg < 2.5 ? "text-red-700" : ""}`}>{f.avg ?? "–"}</b></div>
        <div className="h-1.5 rounded-full bg-slate-100"><div className={`h-full rounded-full ${f.avg != null && f.avg < 2.5 ? "bg-red-500" : "bg-[#257de0]"}`} style={{ width: `${((f.avg ?? 0) / 5) * 100}%` }} /></div>
      </li>
    ))}<li className="text-xs text-slate-500">From {scores.count} people on this site. Shown on the site&apos;s page so operatives can see what welfare is like before they take the job.</li></ul>
  );
}

function RateForm({ v, siteId, lang }: { v: OpsViewer; siteId: string; lang: LangCode }) {
  const o = useOps();
  const mine = o.ratings.filter((r) => r.siteId === siteId && r.by === v.name).sort((a, b) => b.at.localeCompare(a.at))[0];
  const [scores, setScores] = useState<Partial<Record<Facility, number>>>(mine?.scores ?? {});
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-1 border-t border-slate-100 pt-3">
      {WELFARE_FACILITIES.map((f) => (
        <div key={f} className="flex items-center justify-between gap-2 text-sm"><span>{f}</span>
          <span className="flex" role="radiogroup" aria-label={f}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={scores[f] === n} aria-label={`${n} stars`} onClick={() => { setDone(false); setScores({ ...scores, [f]: n }); }} className={`px-0.5 text-lg leading-none ${(scores[f] ?? 0) >= n ? "text-amber-400" : "text-slate-300"}`}>★</button>)}</span>
        </div>
      ))}
      <button className="btn-ghost mt-2 w-full" disabled={!Object.keys(scores).length} onClick={() => { updateOps((s) => ({ ...s, ratings: [...s.ratings, { siteId, by: v.name, at: new Date().toISOString(), scores }] })); setDone(true); }}>{done ? `✓ ${tr(lang, "saved")}` : tr(lang, "send")}</button>
    </div>
  );
}

function ConcernInbox({ v, siteId }: { v: OpsViewer; siteId: string }) {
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

function ConcernCard({ c, v }: { c: Concern; v: OpsViewer }) {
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

// ---------- Toolbox talks in each person's language ----------

export function TalksTab({ v }: { v: OpsViewer; siteId: string }) {
  const lang = useLang();
  const q = useQuality();
  const signed = (id: string) => q.talkSigns[`ops-${id}`] ?? [];
  const staff = v.lens !== "operative" && v.lens !== "subcontractor";
  return (
    <div className="space-y-3">
      {staff && <p className="text-sm text-slate-600">Every operative reads and signs each talk in their own language: {LANGS.map((l) => l.name).join(", ")}. Talks you write are translated automatically, and marked as translated.</p>}
      {TALKS.map((t) => {
        const has = !!t.text[lang];
        const me = signed(t.id).includes(v.name);
        return (
          <section key={t.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2"><h2 className="flex-1 font-bold">🗣️ {t.topic[lang] ?? t.topic.en}</h2>{staff && <Pill tone="info">{signed(t.id).length + 17} signed</Pill>}{lang !== "en" && !has && <Pill>English only</Pill>}</div>
            <p className="mt-2 text-[15px] leading-relaxed">{t.text[lang] ?? t.text.en}</p>
            {lang !== "en" && has && <details className="mt-1 text-xs text-slate-500"><summary className="cursor-pointer">English</summary>{t.text.en}</details>}
            {lang !== "en" && <p className="mt-2 text-xs text-slate-500">{tr(lang, "translated")}</p>}
            {!staff && (me ? <p className="mt-3 font-semibold text-green-700">✓ {tr(lang, "signed")}</p> : <button className="btn-brand mt-3" onClick={() => updateQuality((s) => ({ ...s, talkSigns: { ...s.talkSigns, [`ops-${t.id}`]: [...signed(t.id), v.name] } }))}>{tr(lang, "sign")}</button>)}
          </section>
        );
      })}
    </div>
  );
}
