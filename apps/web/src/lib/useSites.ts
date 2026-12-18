"use client";
import { useEffect, useState } from "react";
import { timeLeft, type Site } from "@intrades/shared";

let loaded: Promise<Site[]> | null = null;

/** Live (not finished) sites from the map data, fetched once per page load. */
export function useLiveSites(): Site[] | null {
  const [sites, setSites] = useState<Site[] | null>(null);
  useEffect(() => {
    loaded ??= fetch("/data/sites.json").then((r) => r.json()).then((d: { sites: Site[] }) => d.sites.filter((x) => timeLeft(x).status !== "finished"));
    let alive = true;
    loaded.then((s) => alive && setSites(s)).catch(() => alive && setSites([]));
    return () => { alive = false; };
  }, []);
  return sites;
}
