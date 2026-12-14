"use client";
import { useEffect, useState } from "react";
import type { SiteCategory } from "@intrades/shared";
import type { StockPhoto } from "@/app/api/site-photos/route";

// Top of the site panel:
// 1. An illustrative stock photo for the project type (Unsplash, free licence), clearly labelled.
// 2. The real location: an interactive 360° Google Street View when NEXT_PUBLIC_GOOGLE_MAPS_KEY is set
//    (Maps Embed API, no usage charge), otherwise a button that opens Street View in Google Maps.
const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
const UNSPLASH_HOME = "https://unsplash.com/?utm_source=intrades&utm_medium=referral";

const cache = new Map<SiteCategory, Promise<StockPhoto[]>>();
function photosFor(category: SiteCategory) {
  if (!cache.has(category)) {
    cache.set(category, fetch(`/api/site-photos?category=${category}`).then((r) => r.json()).then((d) => d.photos ?? []).catch(() => []));
  }
  return cache.get(category)!;
}

/** Same site, same photo every time; neighbouring sites get different ones. */
function pick<T>(list: T[], seed: string): T | null {
  if (!list.length) return null;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

export function streetViewUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

export function SitePhoto({ siteId, category, lat, lng, name }: { siteId: string; category: SiteCategory; lat: number; lng: number; name: string }) {
  const [photo, setPhoto] = useState<StockPhoto | null | undefined>(undefined);
  const [show360, setShow360] = useState(false);
  useEffect(() => {
    let alive = true;
    photosFor(category).then((list) => alive && setPhoto(pick(list, siteId)));
    return () => { alive = false; };
  }, [category, siteId]);

  return (
    <div className="space-y-2">
      {show360 && GOOGLE_KEY ? (
        <figure className="overflow-hidden rounded-xl bg-slate-200">
          <iframe title={`Street View near ${name}`} className="aspect-[2/1] w-full" loading="lazy" allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.google.com/maps/embed/v1/streetview?key=${GOOGLE_KEY}&location=${lat},${lng}&fov=100`} />
          <figcaption className="bg-white px-3 py-1.5 text-xs text-slate-500">Google Street View at the pin · drag to look around · may pre-date the works</figcaption>
        </figure>
      ) : photo === undefined ? (
        <div className="aspect-[2/1] w-full animate-pulse rounded-xl bg-slate-200" />
      ) : photo ? (
        <figure className="relative overflow-hidden rounded-xl bg-slate-200">
          <img src={photo.url} alt={photo.alt} className="aspect-[2/1] w-full object-cover" />
          <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">Illustrative photo</span>
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-1.5 pt-6 text-[11px] text-white/90">
            Photo by <a className="underline" href={photo.authorUrl} target="_blank" rel="noreferrer">{photo.author}</a> on{" "}
            <a className="underline" href={UNSPLASH_HOME} target="_blank" rel="noreferrer">Unsplash</a> · not this site
          </figcaption>
        </figure>
      ) : (
        <div className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-1 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-white">
          <span className="text-4xl">🏗️</span>
        </div>
      )}
      {GOOGLE_KEY ? (
        <button type="button" onClick={() => setShow360(!show360)} className="btn-ghost w-full text-sm">
          {show360 ? "Show illustrative photo" : "🔄 See the real location in 360°"}
        </button>
      ) : (
        <a href={streetViewUrl(lat, lng)} target="_blank" rel="noreferrer" className="btn-ghost w-full text-sm">🔄 See the real location in Street View ↗</a>
      )}
    </div>
  );
}
