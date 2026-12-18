"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { FREE_FIRM_OUTREACH_PER_MONTH } from "@intrades/shared";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { Avatar, Locked } from "@/components/NetworkUI";
import { useDemo } from "@/lib/store";
import { ME, member, company, useNetwork, isConnected, canReach, sendMessage, markRead, timeAgo } from "@/lib/network";

export default function ThreadPage() {
  return <RequireAccount><NavBar /><Suspense><Thread /></Suspense></RequireAccount>;
}

function Thread() {
  const { id } = useParams<{ id: string }>();
  const prefill = useSearchParams().get("text") ?? "";
  const s = useDemo();
  const n = useNetwork();
  const m = member(id);
  const [text, setText] = useState(prefill);
  const end = useRef<HTMLDivElement>(null);
  const msgs = n.threads[id] ?? [];
  const unread = n.unread.includes(id);

  useEffect(() => { if (unread) markRead(id); }, [id, unread]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  if (!m) return <main className="p-6 text-slate-600">Person not found. <Link href="/messages" className="underline">Back to messages</Link></main>;
  const reach = canReach(s, n, id);
  const first = m.name.split(" ")[0];

  return (
    <main className="mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-3xl flex-col p-4">
      <header className="card flex items-center gap-3 p-3">
        <Link href="/messages" className="px-1 text-slate-500" aria-label="Back to messages">←</Link>
        <Link href={`/people/${m.id}`} className="flex min-w-0 items-center gap-3">
          <Avatar name={m.name} size={40} />
          <span className="min-w-0"><span className="block font-semibold">{m.name}</span><span className="block truncate text-xs text-slate-500">{m.headline}{m.companyId && ` · ${company(m.companyId)?.name}`}{!isConnected(n, id) && " · not connected"}</span></span>
        </Link>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto py-4">
        {msgs.length === 0 && <p className="text-center text-sm text-slate-500">Say hello to {first}. {!isConnected(n, id) && "This goes as a message request, since you’re not connected yet."}</p>}
        {msgs.map((x, i) => (
          <div key={i} className={`flex ${x.from === ME ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[15px] ${x.from === ME ? "bg-slate-900 text-white" : "border border-slate-200 bg-white"}`}>
              <p className="whitespace-pre-line">{x.text}</p>
              <p className={`mt-0.5 text-[11px] ${x.from === ME ? "text-slate-400" : "text-slate-500"}`}>{timeAgo(x.at)}</p>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {reach.ok ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; sendMessage(id, text.trim()); setText(""); }}>
          <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${first}`} aria-label="Message" maxLength={1000} />
          <button className="btn-primary" disabled={!text.trim()}>Send</button>
        </form>
      ) : (
        <Locked title="You’ve used this month’s free contacts">Free firm plans can start {FREE_FIRM_OUTREACH_PER_MONTH} new conversations a month with people outside their connections. Premium is unlimited.</Locked>
      )}
      {reach.ok && reach.counts && reach.remaining != null && <p className="mt-1 text-xs text-slate-500">Starting this conversation uses 1 of your {reach.remaining} free new contacts this month.</p>}
    </main>
  );
}
