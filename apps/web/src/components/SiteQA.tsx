"use client";
import { useState } from "react";
import { ME, member, useNetwork, askQuestion, answerQuestion, timeAgo } from "@/lib/network";
import { useDemo } from "@/lib/store";

const QUICK = ["Where can I park?", "What time does the day start?", "What are the welfare facilities like?", "Is there a canteen or van nearby?"];

/** Questions trades ask about a site (parking, start times, welfare), answered by the site team or people who've worked there. */
export function SiteQA({ siteId, contactId }: { siteId: string; contactId: string | null }) {
  const s = useDemo();
  const n = useNetwork();
  const qs = n.qa[siteId] ?? [];
  const [text, setText] = useState("");
  const [replying, setReplying] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const name = (by: string) => (by === ME ? s.profile?.fullName ?? "You" : by === "site-team" ? "Site team" : member(by)?.name ?? "Member");
  const ask = (q: string) => { if (q.trim()) { askQuestion(siteId, q.trim(), contactId); setText(""); } };

  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-500">Site Q&amp;A</h3>
      <p className="mb-2 text-xs text-slate-500">Ask about parking, start times or welfare. The site team and people who’ve worked here can answer.</p>
      {qs.length > 0 && (
        <ul className="mb-3 space-y-3">
          {qs.map((q) => (
            <li key={q.id} className="rounded-xl border border-slate-200 p-3 text-sm">
              <p className="font-semibold">Q: {q.text}</p>
              <p className="text-xs text-slate-500">{name(q.by)} · {timeAgo(q.at)}</p>
              {q.answers.length === 0 && <p className="mt-1 text-xs italic text-slate-500">Waiting for an answer…</p>}
              {q.answers.map((a, i) => (
                <div key={i} className="mt-2 border-l-2 border-amber-400 pl-2.5">
                  <p>{a.text}</p>
                  <p className="text-xs text-slate-500">{name(a.by)}{a.by !== ME && a.by !== "site-team" && " · site team"} · {timeAgo(a.at)}{a.demo && " · demo reply"}</p>
                </div>
              ))}
              {replying === q.id ? (
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { answerQuestion(siteId, q.id, reply.trim()); setReply(""); setReplying(null); } }}>
                  <input className="input !py-1.5 text-sm" autoFocus value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Your answer" aria-label="Your answer" maxLength={500} />
                  <button className="btn-primary !py-1.5 text-sm">Post</button>
                </form>
              ) : <button className="mt-1.5 text-xs font-semibold text-slate-600 underline" onClick={() => setReplying(q.id)}>Answer</button>}
            </li>
          ))}
        </ul>
      )}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {QUICK.filter((x) => !qs.some((q) => q.text === x)).map((x) => <button key={x} className="chip border-slate-200 text-xs hover:border-amber-400" onClick={() => ask(x)}>{x}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input className="input !py-2 text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question about this site" aria-label="Ask a question about this site" maxLength={300} />
        <button className="btn-primary !py-2 text-sm" disabled={!text.trim()}>Ask</button>
      </form>
    </section>
  );
}
