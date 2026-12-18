"use client";
import { useState } from "react";
import { BUILDING_TYPE_LABELS, CATEGORY_LABELS, type BuildingType, type SiteCategory } from "@intrades/shared";
import { BUILDING_SHAPES, CATEGORY_COLOURS, PIN_BASE, PIN_VIEWBOX } from "@/lib/pins";

/** The same building pin as on the map, as an inline SVG. */
export function PinIcon({ type, colour, size = 22, title }: { type: BuildingType; colour: string; size?: number; title?: string }) {
  const s = BUILDING_SHAPES[type];
  const v = PIN_VIEWBOX;
  return (
    <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} width={size * (v.w / v.h)} height={size} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} className="shrink-0">
      {title && <title>{title}</title>}
      <path d={`${s.body} ${PIN_BASE}`} fill={colour} stroke="#fff" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
      {s.detail && <path d={s.detail} fill="#fff" />}
    </svg>
  );
}

/** Map key: colour says the kind of work, shape says what is being built. */
export function MapLegend({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`pointer-events-auto rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-lg backdrop-blur ${className}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-900">
        <span className="flex -space-x-1">
          {(["building", "refurbishment", "roads"] as SiteCategory[]).map((c, i) => (
            <PinIcon key={c} type={(["office", "house", "road"] as BuildingType[])[i]} colour={CATEGORY_COLOURS[c]} size={18} />
          ))}
        </span>
        Map key
        <span className="ml-auto text-slate-400">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="max-h-[60vh] w-64 overflow-y-auto border-t border-slate-100 px-3 pb-3 pt-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Colour: type of work</h3>
          <ul className="mt-1.5 space-y-1">
            {(Object.keys(CATEGORY_LABELS) as SiteCategory[]).map((c) => (
              <li key={c} className="flex items-center gap-2 text-xs">
                <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: CATEGORY_COLOURS[c], boxShadow: "0 0 0 1px rgba(15,23,42,0.15)" }} />
                {CATEGORY_LABELS[c]}
              </li>
            ))}
          </ul>
          <h3 className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Shape: what is being built</h3>
          <ul className="mt-1.5 grid grid-cols-1 gap-1">
            {(Object.keys(BUILDING_TYPE_LABELS) as BuildingType[]).map((t) => (
              <li key={t} className="flex items-center gap-2 text-xs">
                <span className="flex w-6 justify-center"><PinIcon type={t} colour="#334155" size={24} /></span>
                {BUILDING_TYPE_LABELS[t]}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-snug text-slate-500">Shapes are read from each public notice, so a few may be a best guess.</p>
        </div>
      )}
    </div>
  );
}
