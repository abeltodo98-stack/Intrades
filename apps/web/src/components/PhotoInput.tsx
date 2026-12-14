"use client";
import { readImage } from "@/lib/store";

export function PhotoInput({ label, value, onChange, capture, round = false }: {
  label: string; value: string | null; onChange: (v: string | null) => void; capture?: "user" | "environment"; round?: boolean;
}) {
  return (
    <div>
      <span className="label">{label}</span>
      <label className={`flex cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500 hover:border-amber-400 ${round ? "h-32 w-32 rounded-full" : "h-32 w-full rounded-lg"}`}>
        {value ? <img src={value} alt={label} className="h-full w-full object-cover" /> : <span className="px-2 text-center">Tap to {capture ? "take or " : ""}upload</span>}
        <input type="file" accept="image/*" capture={capture} className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange(await readImage(f)); }} />
      </label>
      {value && <button type="button" className="mt-1 text-xs text-slate-500 underline" onClick={() => onChange(null)}>Remove</button>}
    </div>
  );
}
