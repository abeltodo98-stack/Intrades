"use client";
import { useMemo, useState } from "react";
import { BUILDING_TYPE_LABELS, WORK_GROUPS, buildingType, isLikelyHiring, workGroup, type BuildingType, type Site, type WorkGroup } from "@intrades/shared";
import { BUILDING_SHAPES, GROUP_COLOURS, HIRING_BADGE, PIN_BASE, PIN_VIEWBOX, type Highlight } from "@/lib/pins";

/** The same building pin as on the map, as an inline SVG. */
export function PinIcon({ type, colour, size = 22, title, hiring = false }: { type: BuildingType; colour: string; size?: number; title?: string; hiring?: boolean }) {
  const s = BUILDING_SHAPES[type];
  const v = PIN_VIEWBOX;
  return (
    <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} width={size * (v.w / v.h)} height={size} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} className="shrink-0">
      {title && <title>{title}</title>}
      <path d={`${s.body} ${PIN_BASE}`} fill={colour} stroke="#fff" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
      {s.detail && <path d={s.detail} fill="#fff" />}
      {hiring && <circle cx={HIRING_BADGE.cx} cy={HIRING_BADGE.cy} r={HIRING_BADGE.r} fill={HIRING_BADGE.colour} stroke="#fff" strokeWidth={2} />}
    </svg>
  );
}

/** Map key: colour says the kind of work, shape says what is being built. Tap an entry to highlight those sites. */
export function MapLegend({ sites, highlight, onHighlight, className = "" }: {
  sites: Site[];
  highlight: Highlight;
  onHighlight: (h: Highlight) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of sites) {
      c[`group:${workGroup(s.category)}`] = (c[`group:${workGroup(s.category)}`] ?? 0) + 1;
      c[`shape:${buildingType(s)}`] = (c[`shape:${buildingType(s)}`] ?? 0) + 1;
      if (isLikelyHiring(s)) c["hiring:hiring"] = (c["hiring:hiring"] ?? 0) + 1;
    }
    return c;
  }, [sites]);
  const isOn = (h: NonNullable<Highlight>) => highlight?.kind === h.kind && highlight.id === h.id;
  const pick = (h: NonNullable<Highlight>) => onHighlight(isOn(h) ? null : h);
  const label = !highlight ? "" : highlight.kind === "group" ? WORK_GROUPS.find((g) => g.id === highlight.id)!.label : highlight.kind === "shape" ? BUILDING_TYPE_LABELS[highlight.id] : "Likely hiring now";
  const row = (on: boolean, n: number) =>
    `flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition ${on ? "bg-amber-100 font-semibold text-slate-900 ring-1 ring-amber-300" : n ? "hover:bg-slate-100" : "opacity-40"}`;
  return (
    <div className={`pointer-events-auto rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-lg backdrop-blur ${className}`}>
      <div className="flex items-center">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-900">
          <span className="flex shrink-0 -space-x-1">
            {(["new-build", "refurb", "civils"] as WorkGroup[]).map((g, i) => (
              <PinIcon key={g} type={(["commercial", "homes", "civils"] as BuildingType[])[i]} colour={GROUP_COLOURS[g]} size={18} />
            ))}
          </span>
          <span className="truncate">{highlight ? `Showing: ${label}` : "Map key"}</span>
          <span className="ml-auto text-slate-400">{open ? "▾" : "▸"}</span>
        </button>
        {highlight && <button type="button" onClick={() => onHighlight(null)} aria-label="Stop highlighting" className="px-2.5 py-2 text-base leading-none text-slate-400 hover:text-slate-700">×</button>}
      </div>
      {open && (
        <div className="max-h-[60vh] w-64 overflow-y-auto border-t border-slate-100 px-2 pb-3 pt-2">
          <h3 className="px-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Colour: type of work</h3>
          <ul className="mt-1">
            {WORK_GROUPS.map((g) => {
              const n = counts[`group:${g.id}`] ?? 0;
              return (
                <li key={g.id}>
                  <button type="button" disabled={!n} onClick={() => pick({ kind: "group", id: g.id })} className={row(isOn({ kind: "group", id: g.id }), n)}>
                    <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: GROUP_COLOURS[g.id], boxShadow: "0 0 0 1px rgba(15,23,42,0.15)" }} />
                    <span className="flex-1">{g.label}</span><span className="text-slate-400">{n}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <h3 className="mt-3 px-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Shape: what is being built</h3>
          <ul className="mt-1">
            {(Object.keys(BUILDING_TYPE_LABELS) as BuildingType[]).map((t) => {
              const n = counts[`shape:${t}`] ?? 0;
              return (
                <li key={t}>
                  <button type="button" disabled={!n} onClick={() => pick({ kind: "shape", id: t })} className={row(isOn({ kind: "shape", id: t }), n)}>
                    <span className="flex w-6 justify-center"><PinIcon type={t} colour="#475569" size={24} /></span>
                    <span className="flex-1">{BUILDING_TYPE_LABELS[t]}</span><span className="text-slate-400">{n}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <h3 className="mt-3 px-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Badge</h3>
          <button type="button" disabled={!counts["hiring:hiring"]} onClick={() => pick({ kind: "hiring", id: "hiring" })} className={`mt-1 ${row(isOn({ kind: "hiring", id: "hiring" }), counts["hiring:hiring"] ?? 0)}`}>
            <span className="flex w-6 justify-center"><PinIcon type="commercial" colour="#475569" size={24} hiring /></span>
            <span className="flex-1">Likely hiring now<span className="block text-[10px] font-normal text-slate-400">Starting soon or just started</span></span>
            <span className="text-slate-400">{counts["hiring:hiring"] ?? 0}</span>
          </button>
          <p className="mt-2 px-1.5 text-[11px] leading-snug text-slate-500">Tap a colour or shape to pick out those sites. Shapes are read from each public notice, so a few may be a best guess.</p>
        </div>
      )}
    </div>
  );
}
