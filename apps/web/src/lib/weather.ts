"use client";
// Hourly forecast for a site. Live from Open-Meteo (free for non-commercial use, CC BY 4.0, no key) for the prototype;
// the launch build needs a commercial feed such as Open-Meteo's paid plan or the Met Office. The demo can show a
// stormy, freezing day instead, so the warnings have something to flag.
import { useEffect, useState } from "react";
import type { WeatherHour } from "@intrades/shared";
import { isoDay } from "./firm";

export type WeatherSource = "loading" | "live" | "demo" | "offline";

const cache = new Map<string, WeatherHour[]>();

export function useWeather(lat: number, lng: number, demoStorm: boolean): { hours: WeatherHour[]; source: WeatherSource } {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const [live, setLive] = useState<{ key: string; hours: WeatherHour[] | null } | null>(cache.has(key) ? { key, hours: cache.get(key)! } : null);
  useEffect(() => {
    if (demoStorm || cache.has(key)) return;
    let gone = false;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation&wind_speed_unit=mph&timezone=Europe%2FLondon&forecast_days=3`;
    fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((j) => {
      const h = j.hourly;
      const hours: WeatherHour[] = h.time.map((t: string, i: number) => ({ time: t, tempC: h.temperature_2m[i], windMph: Math.round(h.wind_speed_10m[i]), gustMph: Math.round(h.wind_gusts_10m[i]), rainMm: h.precipitation[i] }));
      cache.set(key, hours);
      if (!gone) setLive({ key, hours });
    }).catch(() => { if (!gone) setLive({ key, hours: null }); });
    return () => { gone = true; };
  }, [key, lat, lng, demoStorm]);
  if (demoStorm) return { hours: stormyDays(), source: "demo" };
  if (!live || live.key !== key) return { hours: [], source: "loading" };
  return live.hours ? { hours: live.hours, source: "live" } : { hours: stormyDays(), source: "offline" };
}

/** Demo: a cold, icy start, gusts building past crane limits late morning, rain after lunch, then a hard frost tomorrow. */
export function stormyDays(): WeatherHour[] {
  const out: WeatherHour[] = [];
  const start = new Date(isoDay(new Date()) + "T00:00:00");
  for (let i = 0; i < 72; i++) {
    const d = new Date(start.getTime() + i * 3_600_000);
    const h = i % 24, day = Math.floor(i / 24);
    const gust = day === 0 ? [14, 14, 15, 15, 15, 16, 16, 16, 18, 21, 28, 36, 41, 39, 31, 24, 20, 18, 17, 16, 15, 15, 14, 14][h] : day === 1 ? 12 + Math.round(4 * Math.sin(h / 4)) : 18 + Math.round(6 * Math.sin(h / 3));
    const temp = day === 0 ? [1, 1, 0.5, 0, 0, 0.5, 1, 1.5, 3.5, 4.5, 5.5, 6.5, 7, 7, 7, 6, 5.5, 5, 4, 3, 2.5, 2, 1.5, 1][h] : day === 1 ? [-1, -2, -2.5, -3, -3, -3, -2.5, -2, -1, 0, 1.5, 3, 4, 4.5, 4, 3, 2, 1, 0, -0.5, -1, -1, -1.5, -1.5][h] : 4 + Math.round(3 * Math.sin((h - 6) / 4));
    const rain = day === 0 && h >= 13 && h <= 15 ? [0.6, 2.4, 1.0][h - 13] : day === 2 && h >= 10 && h <= 12 ? 0.8 : 0;
    const local = `${isoDay(d)}T${String(d.getHours()).padStart(2, "0")}:00`;
    out.push({ time: local, tempC: temp, windMph: Math.round(gust * 0.62), gustMph: gust, rainMm: rain });
  }
  return out;
}
