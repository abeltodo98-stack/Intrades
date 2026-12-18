"use client";
import { useEffect } from "react";

/** Registers the service worker so opened pages keep working on site with no signal. Production only. */
export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => { /* offline support is a bonus */ });
  }, []);
  return null;
}
