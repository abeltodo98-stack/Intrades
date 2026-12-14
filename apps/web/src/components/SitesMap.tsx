"use client";
import { useEffect, useRef } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import type { Site } from "@intrades/shared";

export const CATEGORY_COLOURS: Record<Site["category"], string> = {
  building: "#2563eb",
  roads: "#f59e0b",
  refurbishment: "#16a34a",
  "mechanical-electrical": "#9333ea",
  groundworks: "#b45309",
  other: "#475569",
};

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const UK = { centre: [-2.5, 54.2] as [number, number], zoom: 4.8 };

function circlePolygon(lat: number, lng: number, miles: number) {
  const coords: [number, number][] = [];
  const dLat = miles / 69.0;
  const dLng = miles / (69.0 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [coords] } };
}

export function SitesMap({ sites, centre, radiusMiles, selectedId, onSelect }: {
  sites: Site[];
  centre: { lat: number; lng: number } | null;
  radiusMiles: number | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const me = useRef<maplibregl.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const latest = useRef({ sites, centre, radiusMiles, selectedId });
  latest.current = { sites, centre, radiusMiles, selectedId };

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current!, style: STYLE, center: UK.centre, zoom: UK.zoom, attributionControl: { compact: true } });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      m.addSource("radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#f59e0b", "fill-opacity": 0.08 } });
      m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#f59e0b", "line-width": 2, "line-dasharray": [2, 2] } });
      m.addSource("sites", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 45, clusterMaxZoom: 12 });
      m.addLayer({
        id: "clusters", type: "circle", source: "sites", filter: ["has", "point_count"],
        paint: {
          "circle-color": "#0f172a", "circle-opacity": 0.85, "circle-stroke-color": "#f59e0b", "circle-stroke-width": 2,
          "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26, 200, 32],
        },
      });
      m.addLayer({
        id: "cluster-count", type: "symbol", source: "sites", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13, "text-font": ["Noto Sans Bold"] },
        paint: { "text-color": "#ffffff" },
      });
      m.addLayer({
        id: "site-points", type: "circle", source: "sites", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "colour"],
          "circle-radius": ["case", ["==", ["get", "id"], ["literal", ""]], 11, 8],
          "circle-stroke-color": "#ffffff", "circle-stroke-width": 2,
        },
      });
      m.on("click", "clusters", async (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const zoom = await (m.getSource("sites") as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id);
        m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom });
      });
      m.on("click", "site-points", (e) => { const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current(id); });
      for (const layer of ["clusters", "site-points"]) {
        m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
      }
      ready.current = true;
      drawData();
      drawArea(true);
    });
    return () => { m.remove(); map.current = null; ready.current = false; };
  }, []);

  function drawData() {
    const m = map.current;
    if (!m || !ready.current) return;
    const { sites } = latest.current;
    (m.getSource("sites") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: sites.map((s) => ({
        type: "Feature", properties: { id: s.id, colour: CATEGORY_COLOURS[s.category] },
        geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      })),
    });
  }

  function drawArea(fit: boolean) {
    const m = map.current;
    if (!m || !ready.current) return;
    const { centre, radiusMiles } = latest.current;
    const src = m.getSource("radius") as GeoJSONSource;
    me.current?.remove();
    if (!centre) {
      src.setData({ type: "FeatureCollection", features: [] });
      if (fit) m.easeTo({ center: UK.centre, zoom: UK.zoom });
      return;
    }
    const dot = document.createElement("div");
    dot.className = "h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-[0_0_0_6px_rgba(14,165,233,0.25)]";
    me.current = new maplibregl.Marker({ element: dot }).setLngLat([centre.lng, centre.lat]).addTo(m);
    if (radiusMiles == null) {
      src.setData({ type: "FeatureCollection", features: [] });
      if (fit) m.easeTo({ center: [centre.lng, centre.lat], zoom: 9 });
      return;
    }
    const poly = circlePolygon(centre.lat, centre.lng, radiusMiles);
    src.setData({ type: "FeatureCollection", features: [poly] });
    if (fit) {
      const ring = poly.geometry.coordinates[0];
      const lngs = ring.map((c) => c[0]), lats = ring.map((c) => c[1]);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 30, duration: 800 });
    }
  }

  useEffect(drawData, [sites]);
  useEffect(() => drawArea(true), [centre?.lat, centre?.lng, radiusMiles]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    m.setPaintProperty("site-points", "circle-radius", ["case", ["==", ["get", "id"], selectedId ?? ""], 12, 8]);
    m.setPaintProperty("site-points", "circle-stroke-width", ["case", ["==", ["get", "id"], selectedId ?? ""], 4, 2]);
    const s = latest.current.sites.find((x) => x.id === selectedId);
    if (s && !m.getBounds().contains([s.lng, s.lat])) m.easeTo({ center: [s.lng, s.lat], zoom: Math.max(m.getZoom(), 11) });
  }, [selectedId]);

  return <div ref={el} className="h-full w-full" />;
}
