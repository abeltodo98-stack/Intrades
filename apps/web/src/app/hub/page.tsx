"use client";
// Old address for the quality and safety hub: QC and H&S now live inside each site. Sends people to their first site.
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { NavBar } from "@/components/NavBar";
import { RequireAccount } from "@/components/RequireAccount";
import type { Lens } from "@/lib/quality";
import { useHubViewer } from "@/lib/hubViewer";

export default function HubPage() {
  return <RequireAccount><NavBar /><Suspense fallback={null}><ToSite /></Suspense></RequireAccount>;
}

function ToSite() {
  const params = useSearchParams();
  const router = useRouter();
  const v = useHubViewer(params.get("as"), (params.get("lens") as Lens | null) ?? null);
  useEffect(() => {
    if (!v) return;
    const site = params.get("site") ?? v.siteIds[0] ?? "st0";
    const section = params.get("section") ?? (v.lens === "hs" ? "hs" : "qc");
    const keep = new URLSearchParams();
    for (const k of ["as", "lens", "tab"]) { const x = params.get(k); if (x) keep.set(k, x); }
    router.replace(`/my-sites/${site}/${section}${keep.size ? `?${keep}` : ""}`);
  }, [v, params, router]);
  return null;
}
