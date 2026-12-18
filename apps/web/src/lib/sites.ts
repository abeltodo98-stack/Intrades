"use client";
import { useEffect, useMemo, useState } from "react";
import { alertSites, timeLeft, type Site } from "@intrades/shared";
import { useDemo, update } from "./store";
import { lookupPostcode } from "./geo";

let loading: Promise<Site[]> | null = null;

/** The public site data, fetched once per page load and shared by every component that needs it. */
export function loadSites(): Promise<Site[]> {
  loading ??= fetch("/data/sites.json").then((r) => r.json()).then((d) => d.sites as Site[]).catch((e) => { loading = null; throw e; });
  return loading;
}

export function useSites(): Site[] | null {
  const [sites, setSites] = useState<Site[] | null>(null);
  useEffect(() => { loadSites().then((s) => setSites(s.filter((x) => timeLeft(x).status !== "finished"))).catch(() => setSites([])); }, []);
  return sites;
}

/** Sites that match the worker's alert settings, with the ones they haven't seen yet. */
export function useAlerts() {
  const s = useDemo();
  const sites = useSites();
  const a = s.alerts;
  const p = s.profile;
  const postcode = (a.postcode || p?.postcode || "").trim().toUpperCase();
  const trades = useMemo(() => (a.trades.length ? a.trades : p?.trades ?? []), [a.trades, p?.trades]);
  const radiusMiles = a.radiusMiles ?? p?.travelMiles ?? 25;

  // Look up the search postcode once and keep its coordinates, so alerts work without a network call each time.
  useEffect(() => {
    if (!s.hydrated || !postcode || a.centre?.label === postcode) return;
    lookupPostcode(postcode).then((pl) => update((st) => ({ ...st, alerts: { ...st.alerts, centre: { lat: pl.lat, lng: pl.lng, label: postcode } } }))).catch(() => {});
  }, [s.hydrated, postcode, a.centre?.label]);

  const matches = useMemo(
    () => (sites && a.on && a.centre ? alertSites(sites, { centre: a.centre, radiusMiles, trades }) : []),
    [sites, a.on, a.centre, radiusMiles, trades],
  );
  const seen = useMemo(() => new Set(a.seen), [a.seen]);
  const fresh = matches.filter((m) => !seen.has(m.id));
  return { loading: !sites, matches, fresh, postcode, trades, radiusMiles, settings: a };
}

export function markAlertsSeen(ids: string[]) {
  update((st) => ({ ...st, alerts: { ...st.alerts, seen: [...new Set([...st.alerts.seen, ...ids])] } }));
}
