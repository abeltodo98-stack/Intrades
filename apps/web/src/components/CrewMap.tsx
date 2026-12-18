"use client";
import { useEffect, useRef } from "react";
import maplibregl, { type Map as MLMap } from "maplibre-gl";

export interface CrewPoint { id: string; lat: number; lng: number; label: string; colour: string; selected?: boolean }

/** A small map of where crew members live, with an optional site marker to measure travel against. */
export function CrewMap({ points, site, onPick }: { points: CrewPoint[]; site: { lat: number; lng: number; label: string } | null; onPick?: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: "https://tiles.openfreemap.org/styles/positron", center: [-0.1, 51.52], zoom: 8.5, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];
    const bounds = new maplibregl.LngLatBounds();
    for (const p of points) {
      const dot = document.createElement("button");
      dot.title = p.label;
      dot.setAttribute("aria-label", p.label);
      dot.style.cssText = `width:${p.selected ? 18 : 14}px;height:${p.selected ? 18 : 14}px;border-radius:9999px;background:${p.colour};border:2px solid ${p.selected ? "#0b1220" : "#fff"};box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer`;
      dot.addEventListener("click", () => onPick?.(p.id));
      markers.current.push(new maplibregl.Marker({ element: dot }).setLngLat([p.lng, p.lat]).addTo(m));
      bounds.extend([p.lng, p.lat]);
    }
    if (site) {
      const pin = document.createElement("div");
      pin.title = site.label;
      pin.style.cssText = "width:26px;height:26px;border-radius:8px;background:#f59e0b;border:3px solid #0b1220;display:flex;align-items:center;justify-content:center;font-size:13px";
      pin.textContent = "🏗";
      markers.current.push(new maplibregl.Marker({ element: pin }).setLngLat([site.lng, site.lat]).addTo(m));
      bounds.extend([site.lng, site.lat]);
    }
    if (!bounds.isEmpty()) m.fitBounds(bounds, { padding: 40, maxZoom: 12, duration: 0 });
  }, [points, site, onPick]);

  return <div ref={el} className="h-full w-full" />;
}
