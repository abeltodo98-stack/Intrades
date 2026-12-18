"use client";
import { useEffect, useRef } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import { buildingType, isLikelyHiring, workGroup, type BuildingType, type Site, type SiteCategory } from "@intrades/shared";
import { BUILDING_SHAPES, CATEGORY_COLOURS, GROUP_COLOURS, drawPin, pinImageId, type Highlight } from "@/lib/pins";
import { WORK_GROUPS } from "@intrades/shared";

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const UK = { centre: [-2.6, 54.4] as [number, number], zoom: 4.9 };
const CLUSTER_MAX_ZOOM = 3; // group only when zoomed right out past the whole UK (tiles cluster by whole zoom level, so the UK view at 4.9 shows every pin)
const CITY_ZOOM = 10.5;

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

/** A job post on the map: a day-rate tag, red when it starts within two days. */
export interface JobPin { id: string; lat: number; lng: number; dayRate: number; urgent: boolean; title: string }

export function SitesMap({ sites, centre, radiusMiles, selectedId, onSelect, highlight = null, jobs = [], selectedJobId = null, onSelectJob }: {
  sites: Site[];
  jobs?: JobPin[];
  selectedJobId?: string | null;
  onSelectJob?: (id: string) => void;
  centre: { lat: number; lng: number } | null;
  radiusMiles: number | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  highlight?: Highlight;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const me = useRef<maplibregl.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onSelectJobRef = useRef(onSelectJob);
  const latest = useRef({ sites, centre, radiusMiles, selectedId, highlight, jobs, selectedJobId });
  useEffect(() => {
    onSelectRef.current = onSelect;
    onSelectJobRef.current = onSelectJob;
    latest.current = { sites, centre, radiusMiles, selectedId, highlight, jobs, selectedJobId };
  });

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current!, style: STYLE, center: UK.centre, zoom: UK.zoom, attributionControl: { compact: true }, maxPitch: 0 });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      for (const [cat, colour] of Object.entries(CATEGORY_COLOURS) as [SiteCategory, string][])
        for (const type of Object.keys(BUILDING_SHAPES) as BuildingType[])
          for (const hiring of [false, true]) m.addImage(pinImageId(cat, type, hiring), drawPin(colour, type, hiring), { pixelRatio: 2 });

      m.addSource("radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#f59e0b", "fill-opacity": 0.06 } });
      m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#f59e0b", "line-width": 1.5, "line-dasharray": [3, 2] } });

      m.addSource("sites", {
        type: "geojson", data: { type: "FeatureCollection", features: [] },
        cluster: true, clusterRadius: 55, clusterMaxZoom: CLUSTER_MAX_ZOOM,
        // count of each kind of work inside a cluster, so the bubble can take the main one's colour
        clusterProperties: Object.fromEntries(WORK_GROUPS.map((g) => [g.id, ["+", ["case", ["==", ["get", "group"], g.id], 1, 0]]])),
      });
      // Clusters: a disc in the colour of the kind of work most of its sites are, with a soft halo, sized by count.
      const ids = WORK_GROUPS.map((g) => g.id);
      const mainColour = ["case",
        ...ids.slice(0, -1).flatMap((id) => [["all", ...ids.filter((o) => o !== id).map((o) => [">=", ["get", id], ["get", o]])], GROUP_COLOURS[id]]),
        GROUP_COLOURS[ids[ids.length - 1]],
      ] as maplibregl.ExpressionSpecification;
      const size = ["interpolate", ["linear"], ["get", "point_count"], 2, 18, 50, 26, 300, 36] as maplibregl.ExpressionSpecification;
      m.addLayer({ id: "cluster-halo", type: "circle", source: "sites", filter: ["has", "point_count"],
        paint: { "circle-color": mainColour, "circle-opacity": 0.22, "circle-radius": ["+", size, 8], "circle-blur": 0.2 } });
      m.addLayer({ id: "clusters", type: "circle", source: "sites", filter: ["has", "point_count"],
        paint: { "circle-color": mainColour, "circle-radius": size, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 } });
      m.addLayer({ id: "cluster-count", type: "symbol", source: "sites", filter: ["has", "point_count"],
        layout: { "text-field": ["concat", ["get", "point_count_abbreviated"], "\njobs"], "text-size": ["interpolate", ["linear"], ["get", "point_count"], 2, 11, 300, 13], "text-font": ["Noto Sans Bold"], "text-line-height": 1.05 },
        paint: { "text-color": "#ffffff" } });

      // Individual pins.
      m.addLayer({ id: "site-pins", type: "symbol", source: "sites", filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["get", "icon"], "icon-anchor": "bottom", "icon-allow-overlap": true,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.65, 10, 0.85, 13, 1, 15, 1.1],
          "symbol-sort-key": ["get", "order"],
          "text-field": ["step", ["zoom"], "", 12.5, ["get", "name"]], "text-font": ["Noto Sans Bold"], "text-size": 11.5,
          "text-anchor": "top", "text-offset": [0, 0.3], "text-max-width": 12, "text-optional": true,
        },
        paint: { "text-color": "#0f172a", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } });
      m.addLayer({ id: "site-hover", type: "symbol", source: "sites", filter: ["==", ["get", "id"], ""],
        layout: { "icon-image": ["get", "icon"], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-size": 1.25 } });
      m.addLayer({ id: "site-selected-ring", type: "circle", source: "sites", filter: ["==", ["get", "id"], ""],
        paint: { "circle-radius": 9, "circle-color": "#f59e0b", "circle-opacity": 0.35, "circle-stroke-color": "#f59e0b", "circle-stroke-width": 2 } });
      m.addLayer({ id: "site-selected", type: "symbol", source: "sites", filter: ["==", ["get", "id"], ""],
        layout: { "icon-image": ["get", "icon"], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-size": 1.45 } });

      // Pins picked from the map key: never clustered, drawn larger above everything else.
      m.addSource("highlight", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "highlight-pins", type: "symbol", source: "highlight",
        layout: {
          "icon-image": ["get", "icon"], "icon-anchor": "bottom", "icon-allow-overlap": true, "text-allow-overlap": false,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.95, 10, 1.25, 14, 1.5],
          "text-field": ["step", ["zoom"], "", 10.5, ["get", "name"]], "text-font": ["Noto Sans Bold"], "text-size": 12,
          "text-anchor": "top", "text-offset": [0, 0.3], "text-max-width": 12, "text-optional": true,
        },
        paint: { "text-color": "#0f172a", "text-halo-color": "#ffffff", "text-halo-width": 1.8 } }, "site-selected-ring");
      // Job posts: a tag with the day rate on top of the site pins. Red for short notice.
      m.addSource("jobs", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "job-tags", type: "circle", source: "jobs",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 5, 7.5, 9, 9, 16, 13, 20],
          "circle-color": ["case", ["get", "urgent"], "#dc2626", "#16a34a"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2,
          "circle-translate": [10, -30], "circle-translate-anchor": "viewport",
        } });
      m.addLayer({ id: "job-tag-text", type: "symbol", source: "jobs", minzoom: 7.5,
        layout: { "text-field": ["concat", "£", ["get", "rate"]], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 8, 10, 13, 12.5], "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": "#ffffff", "text-translate": [10, -30], "text-translate-anchor": "viewport" } });
      m.addLayer({ id: "job-selected", type: "circle", source: "jobs", filter: ["==", ["get", "id"], ""],
        paint: { "circle-radius": 22, "circle-color": "#f59e0b", "circle-opacity": 0.3, "circle-stroke-color": "#f59e0b", "circle-stroke-width": 2, "circle-translate": [10, -30], "circle-translate-anchor": "viewport" } }, "job-tags");
      const pickJob = (e: maplibregl.MapLayerMouseEvent) => { const id = e.features?.[0]?.properties?.id; if (id) { e.preventDefault(); onSelectJobRef.current?.(id); } };
      m.on("click", "job-tags", pickJob);
      m.on("mouseenter", "job-tags", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "job-tags", () => (m.getCanvas().style.cursor = ""));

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
      const pick = (e: maplibregl.MapLayerMouseEvent) => { if (e.defaultPrevented) return; const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current(id); };
      m.on("click", "site-pins", pick);
      m.on("click", "site-hover", pick);
      m.on("click", "highlight-pins", pick);
      m.on("mouseenter", "highlight-pins", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "highlight-pins", () => (m.getCanvas().style.cursor = ""));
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
      drawHighlight(false);
      drawJobs();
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
        properties: { id: p.site.id, category: p.site.category, group: workGroup(p.site.category), shape: buildingType(p.site), icon: pinImageId(p.site.category, buildingType(p.site), isLikelyHiring(p.site)), name: p.site.name.length > 48 ? `${p.site.name.slice(0, 46)}…` : p.site.name, order: i },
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

  /** Fades everything else, draws pins matching the picked map key entry larger on top, and flies to them. */
  function drawHighlight(fly: boolean) {
    const m = map.current;
    if (!m || !ready.current) return;
    const h = latest.current.highlight;
    const hit = (s: Site) => !!h && (h.kind === "group" ? workGroup(s.category) === h.id : h.kind === "shape" ? buildingType(s) === h.id : isLikelyHiring(s));
    const placed = spread(latest.current.sites).filter((p) => hit(p.site));
    (m.getSource("highlight") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: placed.map((p) => ({
        type: "Feature",
        properties: { id: p.site.id, icon: pinImageId(p.site.category, buildingType(p.site), isLikelyHiring(p.site)), name: p.site.name.length > 48 ? `${p.site.name.slice(0, 46)}…` : p.site.name },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      })),
    });
    const fade = h ? 0.25 : 1;
    m.setPaintProperty("site-pins", "icon-opacity", fade);
    m.setPaintProperty("site-pins", "text-opacity", h ? 0 : 1);
    for (const id of ["clusters", "cluster-count"]) m.setPaintProperty(id, id === "clusters" ? "circle-opacity" : "text-opacity", fade);
    m.setPaintProperty("clusters", "circle-stroke-opacity", fade);
    m.setPaintProperty("cluster-halo", "circle-opacity", h ? 0.05 : 0.22);
    if (!h || !fly || !placed.length) return;
    const lngs = placed.map((p) => p.lng), lats = placed.map((p) => p.lat);
    m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: { top: 80, bottom: 60, left: window.innerWidth >= 768 ? 300 : 40, right: 50 }, maxZoom: 13.5, duration: 1200 });
  }

  function drawJobs() {
    const m = map.current;
    if (!m || !ready.current) return;
    const { jobs: list, selectedJobId: sel } = latest.current;
    (m.getSource("jobs") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: list.map((j) => ({ type: "Feature", properties: { id: j.id, rate: j.dayRate, urgent: j.urgent }, geometry: { type: "Point", coordinates: [j.lng, j.lat] } })),
    });
    m.setFilter("job-selected", ["==", ["get", "id"], sel ?? ""]);
    const j = list.find((x) => x.id === sel);
    if (j && (m.getZoom() < 12 || !m.getBounds().contains([j.lng, j.lat])))
      m.flyTo({ center: [j.lng, j.lat], zoom: Math.max(m.getZoom(), 13), speed: 1.6, offset: [window.innerWidth >= 768 ? -180 : 0, 0] });
  }

  useEffect(() => { drawData(); drawHighlight(false); }, [sites]);
  useEffect(drawJobs, [jobs, selectedJobId]);
  useEffect(() => drawHighlight(true), [highlight?.kind, highlight?.id]);
  useEffect(() => drawArea(true), [centre?.lat, centre?.lng, radiusMiles]);
  useEffect(drawSelected, [selectedId]);

  return <div ref={el} className="h-full w-full" />;
}
