"use client";
import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import { Avatar, NetworkTabs } from "@/components/NetworkUI";
import { member, useNetwork, timeAgo, ME, company } from "@/lib/network";

export default function MessagesPage() {
  return <RequireAccount><NavBar /><Inbox /></RequireAccount>;
}

function Inbox() {
  const n = useNetwork();
  const threads = Object.entries(n.threads).filter(([, msgs]) => msgs.length)
    .sort(([, a], [, b]) => b[b.length - 1].at.localeCompare(a[a.length - 1].at));
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <NetworkTabs />
      <h1 className="text-2xl font-bold">Messages</h1>
      <p className="text-sm text-slate-600">Messaging and connecting are free for operatives, always.</p>
      <section className="card p-2">
        {threads.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">No messages yet. Open someone’s profile from <Link href="/network" className="underline">your network</Link> to start a conversation.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {threads.map(([id, msgs]) => {
              const m = member(id);
              if (!m) return null;
              const last = msgs[msgs.length - 1];
              const unread = n.unread.includes(id);
              return (
                <li key={id}>
                  <Link href={`/messages/${id}`} className="flex items-center gap-3 rounded-xl p-3 hover:bg-slate-50">
                    <Avatar name={m.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2"><span className={unread ? "font-bold" : "font-semibold"}>{m.name}</span><span className="shrink-0 text-xs text-slate-500">{timeAgo(last.at)}</span></span>
                      <span className="block truncate text-xs text-slate-500">{m.headline}{m.companyId && ` · ${company(m.companyId)?.name}`}</span>
                      <span className={`block truncate text-sm ${unread ? "font-semibold text-slate-900" : "text-slate-600"}`}>{last.from === ME ? "You: " : ""}{last.text}</span>
                    </span>
                    {unread && <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-label="Unread" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
