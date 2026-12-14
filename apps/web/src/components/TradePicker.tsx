"use client";
import { useMemo, useState } from "react";
import { TRADE_GROUPS } from "@intrades/shared";

/** Searchable, grouped list of every construction trade. */
export function TradePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(TRADE_GROUPS[0].group);
  const query = q.trim().toLowerCase();
  const groups = useMemo(
    () => TRADE_GROUPS.map((g) => ({ ...g, trades: query ? g.trades.filter((t) => t.toLowerCase().includes(query)) : g.trades })).filter((g) => g.trades.length),
    [query],
  );
  const toggle = (t: string) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  return (
    <div className="space-y-2">
      <input className="input" placeholder="Search trades, e.g. cladder, marshal, dryliner" aria-label="Search trades" value={q} onChange={(e) => setQ(e.target.value)} />
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((t) => (
            <button key={t} type="button" onClick={() => toggle(t)} className="chip border-amber-500 bg-amber-100 text-xs font-semibold">{t} ✕</button>
          ))}
        </div>
      )}
      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {groups.map((g) => {
          const expanded = !!query || open === g.group;
          const picked = g.trades.filter((t) => value.includes(t)).length;
          return (
            <section key={g.group}>
              <button type="button" onClick={() => setOpen(expanded && !query ? null : g.group)} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-semibold">
                <span>{g.group} <span className="font-normal text-slate-500">({g.trades.length})</span></span>
                <span className="flex items-center gap-2">
                  {picked > 0 && <span className="rounded-full bg-amber-400 px-2 text-xs text-slate-900">{picked}</span>}
                  <span className="text-slate-400">{expanded ? "▴" : "▾"}</span>
                </span>
              </button>
              {expanded && (
                <div className="flex flex-wrap gap-1.5 px-3 pb-3">
                  {g.trades.map((t) => {
                    const on = value.includes(t);
                    return <button key={t} type="button" onClick={() => toggle(t)}
                      className={`chip text-xs ${on ? "border-amber-500 bg-amber-100 font-semibold" : "border-slate-300 bg-white"}`}>{on ? "✓ " : ""}{t}</button>;
                  })}
                </div>
              )}
            </section>
          );
        })}
        {groups.length === 0 && <p className="p-3 text-sm text-slate-500">No trade matches “{q}”.</p>}
      </div>
    </div>
  );
}
