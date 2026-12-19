"use client";
// Toolbox talks in each operative's own language.
import { Pill } from "@/components/hub/common";
import { updateQuality, useQuality } from "@/lib/quality";
import { TALKS, LANGS, tr } from "@/lib/i18n";
import type { OpsViewer } from "@/lib/opsViewer";
import { useLang } from "./common";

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
