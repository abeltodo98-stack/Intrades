"use client";
import { useEffect, useState } from "react";

// Street-level photo of a site.
// 1. Google Maps Embed API (interactive 360° Street View, no usage charge) when NEXT_PUBLIC_GOOGLE_MAPS_KEY is set.
// 2. Otherwise Mapillary's free street-level photos when NEXT_PUBLIC_MAPILLARY_TOKEN is set.
// 3. Otherwise a button that opens Google Street View at the pin.
const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_TOKEN;

interface MlyImage { id: string; thumb_2048_url: string; captured_at: number; is_pano: boolean }

export function streetViewUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

export function SitePhoto({ lat, lng, name }: { lat: number; lng: number; name: string }) {
  if (GOOGLE_KEY) {
    return (
      <figure className="overflow-hidden rounded-xl bg-slate-200">
        <iframe
          title={`Street View near ${name}`}
          className="aspect-[2/1] w-full"
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps/embed/v1/streetview?key=${GOOGLE_KEY}&location=${lat},${lng}&fov=100`}
        />
        <Caption lat={lat} lng={lng} text="Street View near the pin · drag to look around" />
      </figure>
    );
  }
  if (MAPILLARY_TOKEN) return <MapillaryPhoto lat={lat} lng={lng} name={name} />;
  return <Placeholder lat={lat} lng={lng} />;
}

function MapillaryPhoto({ lat, lng, name }: { lat: number; lng: number; name: string }) {
  const [state, setState] = useState<{ img: MlyImage | null; loading: boolean }>({ img: null, loading: true });
  useEffect(() => {
    let alive = true;
    const d = 0.0018; // about 150-200 m around the pin
    const url = `https://graph.mapillary.com/images?access_token=${MAPILLARY_TOKEN}&fields=id,thumb_2048_url,captured_at,is_pano&bbox=${lng - d},${lat - d},${lng + d},${lat + d}&limit=50`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then(({ data }: { data: MlyImage[] }) => {
        // Prefer panoramas, then the newest photo.
        const best = [...(data ?? [])].sort((a, b) => Number(b.is_pano) - Number(a.is_pano) || b.captured_at - a.captured_at)[0] ?? null;
        if (alive) setState({ img: best, loading: false });
      })
      .catch(() => alive && setState({ img: null, loading: false }));
    return () => { alive = false; };
  }, [lat, lng]);

  if (state.loading) return <div className="aspect-[2/1] w-full animate-pulse rounded-xl bg-slate-200" />;
  if (!state.img) return <Placeholder lat={lat} lng={lng} />;
  const taken = new Date(state.img.captured_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  return (
    <figure className="overflow-hidden rounded-xl bg-slate-200">
      <a href={`https://www.mapillary.com/app/?pKey=${state.img.id}`} target="_blank" rel="noreferrer">
        <img src={state.img.thumb_2048_url} alt={`Street photo near ${name}`} className="aspect-[2/1] w-full object-cover" />
      </a>
      <Caption lat={lat} lng={lng} text={`${state.img.is_pano ? "360° photo" : "Photo"} taken ${taken} · © Mapillary contributors`} />
    </figure>
  );
}

function Caption({ lat, lng, text }: { lat: number; lng: number; text: string }) {
  return (
    <figcaption className="flex items-center justify-between gap-2 bg-white px-3 py-1.5 text-xs text-slate-500">
      <span>{text}</span>
      <a className="shrink-0 font-semibold text-slate-700 underline" href={streetViewUrl(lat, lng)} target="_blank" rel="noreferrer">Street View ↗</a>
    </figcaption>
  );
}

function Placeholder({ lat, lng }: { lat: number; lng: number }) {
  return (
    <a href={streetViewUrl(lat, lng)} target="_blank" rel="noreferrer"
      className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-white">
      <span className="text-3xl">🏗️</span>
      <span className="font-semibold">See the site in Street View ↗</span>
      <span className="text-xs text-slate-300">Opens Google Maps at the pin</span>
    </a>
  );
}
