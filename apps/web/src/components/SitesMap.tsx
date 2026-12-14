"use client";
import { useEffect, useRef } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import type { Site } from "@intrades/shared";

export const CATEGORY_COLOURS: Record<Site["category"], string> = {
  building: "#2563eb",
  roads: "#ea8a00",
  refurbishment: "#059669",
  "mechanical-electrical": "#7c3aed",
  groundworks: "#b45309",
  other: "#475569",
};

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const UK = { centre: [-2.6, 54.4] as [number, number], zoom: 4.9 };
const CLUSTER_MAX_ZOOM = 6; // group only at country level; regions and cities show every pin
const CITY_ZOOM = 10.5;

/** Draws a teardrop pin with a white core into an ImageData for MapLibre. */
function pinImage(colour: string, scale = 2) {
  const w = 36, h = 46;
  const c = document.createElement("canvas");
  c.width = w * scale; c.height = h * scale;
  const ctx = c.getContext("2d")!;
  ctx.scale(scale, scale);
  const cx = w / 2, cy = 17, r = 13;
  ctx.shadowColor = "rgba(15,23,42,0.35)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.82, Math.PI * 2.18);
  ctx.quadraticCurveTo(cx + 6, cy + 17, cx, h - 4);
  ctx.quadraticCurveTo(cx - 6, cy + 17, cx - r * Math.cos(Math.PI * 0.18), cy + r * Math.sin(Math.PI * 0.18));
  ctx.closePath();
  ctx.fillStyle = colour; ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  // white core with a small hard-hat glyph
  ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(cx, cy + 1.5, 4.5, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - 6, cy + 1.2, 12, 1.8);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** Sites sharing one spot (often the same postcode) are fanned out in rings so each can be clicked. */
function spread(sites: Site[]) {
  const groups = new Map<string, Site[]>();
  for (const s of sites) {
    const k = `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const out: { site: Site; lng: number; lat: number; stacked: boolean }[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) { out.push({ site: group[0], lng: group[0].lng, lat: group[0].lat, stacked: false }); continue; }
    let i = 0, ring = 1;
    while (i < group.length) {
      const slots = 8 * ring;
      const radius = 0.0026 * ring; // about 290 m per ring, clear of each other at city zoom
      for (let j = 0; j < slots && i < group.length; j++, i++) {
        const a = (j / Math.min(slots, group.length - (i - j))) * 2 * Math.PI + ring * 0.5;
        const s = group[i];
        out.push({ site: s, lat: s.lat + radius * Math.sin(a), lng: s.lng + (radius * Math.cos(a)) / Math.cos((s.lat * Math.PI) / 180), stacked: true });
      }
      ring++;
    }
  }
  return out;
}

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
  const latest = useRef({ sites, centre, radiusMiles, selectedId });
  useEffect(() => {
    onSelectRef.current = onSelect;
    latest.current = { sites, centre, radiusMiles, selectedId };
  });

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current!, style: STYLE, center: UK.centre, zoom: UK.zoom, attributionControl: { compact: true }, maxPitch: 0 });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      for (const [cat, colour] of Object.entries(CATEGORY_COLOURS)) m.addImage(`pin-${cat}`, pinImage(colour), { pixelRatio: 2 });

      m.addSource("radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#f59e0b", "fill-opacity": 0.06 } });
      m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#f59e0b", "line-width": 1.5, "line-dasharray": [3, 2] } });

      m.addSource("sites", {
        type: "geojson", data: { type: "FeatureCollection", features: [] },
        cluster: true, clusterRadius: 55, clusterMaxZoom: CLUSTER_MAX_ZOOM,
      });
      // Clusters: amber disc with a soft halo, sized by count.
      const size = ["interpolate", ["linear"], ["get", "point_count"], 2, 18, 50, 26, 300, 36] as maplibregl.ExpressionSpecification;
      m.addLayer({ id: "cluster-halo", type: "circle", source: "sites", filter: ["has", "point_count"],
        paint: { "circle-color": "#f59e0b", "circle-opacity": 0.18, "circle-radius": ["+", size, 9], "circle-blur": 0.2 } });
      m.addLayer({ id: "clusters", type: "circle", source: "sites", filter: ["has", "point_count"],
        paint: { "circle-color": "#0f172a", "circle-radius": size, "circle-stroke-color": "#fbbf24", "circle-stroke-width": 2.5 } });
      m.addLayer({ id: "cluster-count", type: "symbol", source: "sites", filter: ["has", "point_count"],
        layout: { "text-field": ["concat", ["get", "point_count_abbreviated"], "\njobs"], "text-size": ["interpolate", ["linear"], ["get", "point_count"], 2, 11, 300, 13], "text-font": ["Noto Sans Bold"], "text-line-height": 1.05 },
        paint: { "text-color": "#ffffff" } });

      // Individual pins.
      m.addLayer({ id: "site-pins", type: "symbol", source: "sites", filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", "pin-", ["get", "category"]], "icon-anchor": "bottom", "icon-allow-overlap": true,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.55, 10, 0.7, 13, 0.95, 15, 1.05],
          "symbol-sort-key": ["get", "order"],
          "text-field": ["step", ["zoom"], "", 12.5, ["get", "name"]], "text-font": ["Noto Sans Bold"], "text-size": 11.5,
          "text-anchor": "top", "text-offset": [0, 0.3], "text-max-width": 12, "text-optional": true,
        },
        paint: { "text-color": "#0f172a", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } });
      m.addLayer({ id: "site-hover", type: "symbol", source: "sites", filter: ["==", ["get", "id"], ""],
        layout: { "icon-image": ["concat", "pin-", ["get", "category"]], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-size": 1.25 } });
      m.addLayer({ id: "site-selected-ring", type: "circle", source: "sites", filter: ["==", ["get", "id"], ""],
        paint: { "circle-radius": 9, "circle-color": "#f59e0b", "circle-opacity": 0.35, "circle-stroke-color": "#f59e0b", "circle-stroke-width": 2 } });
      m.addLayer({ id: "site-selected", type: "symbol", source: "sites", filter: ["==", ["get", "id"], ""],
        layout: { "icon-image": ["concat", "pin-", ["get", "category"]], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-size": 1.45 } });

      m.on("click", "clusters", async (e) => {
        const f = e.features?.[0];
        if (!f) return;
        // Fly straight into the busiest city inside the group so its jobs show spread out.
        const src = m.getSource("sites") as GeoJSONSource;
        const leaves = await src.getClusterLeaves(f.properties!.cluster_id, 1000, 0);
        const pts = leaves.map((l) => (l.geometry as unknown as { coordinates: [number, number] }).coordinates);
        let best = pts[0], bestCount = 0;
        for (const p of pts) {
          const near = pts.filter((q) => Math.abs(q[0] - p[0]) < 0.25 && Math.abs(q[1] - p[1]) < 0.15).length;
          if (near > bestCount) { best = p; bestCount = near; }
        }
        const city = pts.filter((q) => Math.abs(q[0] - best[0]) < 0.25 && Math.abs(q[1] - best[1]) < 0.15);
        const centreOf: [number, number] = [city.reduce((a, q) => a + q[0], 0) / city.length, city.reduce((a, q) => a + q[1], 0) / city.length];
        m.flyTo({ center: centreOf, zoom: CITY_ZOOM, speed: 1.6, essential: true });
      });
      const pick = (e: maplibregl.MapLayerMouseEvent) => { const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current(id); };
      m.on("click", "site-pins", pick);
      m.on("click", "site-hover", pick);
      m.on("mousemove", "site-pins", (e) => {
        m.getCanvas().style.cursor = "pointer";
        m.setFilter("site-hover", ["==", ["get", "id"], e.features?.[0]?.properties?.id ?? ""]);
      });
      m.on("mouseleave", "site-pins", () => { m.getCanvas().style.cursor = ""; m.setFilter("site-hover", ["==", ["get", "id"], ""]); });
      m.on("mouseenter", "clusters", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "clusters", () => (m.getCanvas().style.cursor = ""));
      ready.current = true;
      drawData();
      drawArea(true);
      drawSelected();
    });
    return () => { m.remove(); map.current = null; ready.current = false; };
  }, []);

  function drawData() {
    const m = map.current;
    if (!m || !ready.current) return;
    const placed = spread(latest.current.sites);
    (m.getSource("sites") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: placed.map((p, i) => ({
        type: "Feature",
        properties: { id: p.site.id, category: p.site.category, name: p.site.name.length > 48 ? `${p.site.name.slice(0, 46)}…` : p.site.name, order: i },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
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
      if (fit) m.flyTo({ center: UK.centre, zoom: UK.zoom, speed: 1.6 });
      return;
    }
    const dot = document.createElement("div");
    dot.className = "h-4 w-4 rounded-full border-[3px] border-white bg-sky-500 shadow-[0_0_0_8px_rgba(14,165,233,0.22)]";
    me.current = new maplibregl.Marker({ element: dot }).setLngLat([centre.lng, centre.lat]).addTo(m);
    if (radiusMiles == null) {
      src.setData({ type: "FeatureCollection", features: [] });
      if (fit) m.flyTo({ center: [centre.lng, centre.lat], zoom: 9, speed: 1.6 });
      return;
    }
    const poly = circlePolygon(centre.lat, centre.lng, radiusMiles);
    src.setData({ type: "FeatureCollection", features: [poly] });
    if (fit) {
      const ring = poly.geometry.coordinates[0];
      const lngs = ring.map((c) => c[0]), lats = ring.map((c) => c[1]);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 30, duration: 900 });
    }
  }

  function drawSelected() {
    const m = map.current;
    if (!m || !ready.current) return;
    const id = latest.current.selectedId ?? "";
    m.setFilter("site-selected", ["==", ["get", "id"], id]);
    m.setFilter("site-selected-ring", ["==", ["get", "id"], id]);
    const s = latest.current.sites.find((x) => x.id === id);
    if (s && (m.getZoom() < 13 || !m.getBounds().contains([s.lng, s.lat]))) {
      // Close enough that pins sharing a postcode are clearly apart.
      m.flyTo({ center: [s.lng, s.lat], zoom: Math.max(m.getZoom(), 13.5), speed: 1.6, offset: [window.innerWidth >= 768 ? -180 : 0, 0] });
    }
  }

  useEffect(drawData, [sites]);
  useEffect(() => drawArea(true), [centre?.lat, centre?.lng, radiusMiles]);
  useEffect(drawSelected, [selectedId]);

  return <div ref={el} className="h-full w-full" />;
}
