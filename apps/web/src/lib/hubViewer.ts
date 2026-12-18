"use client";
// Who is looking at the quality and safety hub, and which slice (lens) they get.
import { useSyncExternalStore } from "react";
import { staffRole } from "@intrades/shared";
import { activeRole, currentHat, useDemo } from "./store";
import { useFirm } from "./firm";
import { useTeam } from "./team";
import type { Lens } from "./quality";

export interface HubViewer { id: string; name: string; title: string; lens: Lens; siteIds: string[]; company: string; staff: boolean }

export const LENS_LABEL: Record<Lens, string> = { operative: "Operative", qc: "QC inspector", hs: "H&S", manager: "Manager" };

/** The lens a staff job title lands on. */
export function lensForRole(roleId: string): Lens {
  if (/^(qc-inspector|quality-manager)$/.test(roleId)) return "qc";
  if (/^(hs-|environmental|temporary-works)/.test(roleId)) return "hs";
  return "manager";
}

export function useHubViewer(asId: string | null, lens: Lens | null): HubViewer | null {
  const s = useDemo();
  const f = useFirm();
  const t = useTeam();
  if (!s.hydrated || !f.hydrated || !t.hydrated || !s.profile) return null;
  const all = f.sites.map((x) => x.id);
  const seat = asId ? t.seats.find((x) => x.id === asId) : undefined;
  const vis = asId ? t.visitors.find((x) => x.id === asId) : undefined;
  let v: HubViewer;
  if (seat) {
    v = { id: seat.id, name: seat.name, title: staffRole(seat.roleId)?.title ?? "Staff", lens: lensForRole(seat.roleId), siteIds: seat.siteIds, company: t.companyName, staff: true };
  } else if (vis) {
    v = { id: vis.id, name: vis.name, title: `${vis.trade} (visitor)`, lens: /safety/i.test(vis.trade) ? "hs" : "qc", siteIds: vis.siteIds, company: vis.company, staff: true };
  } else {
    const role = activeRole(s);
    const own = s.profile.role === "contractor" && currentHat(s) === "operative";
    if (role === "main-contractor") v = { id: "me", name: s.profile.fullName, title: "Principal contractor (admin)", lens: "manager", siteIds: all, company: t.companyName, staff: true };
    else if (role === "contractor" && !own) v = { id: "me", name: s.profile.fullName, title: "Subcontractor", lens: "operative", siteIds: all, company: f.pack.company || "Apex Interiors (demo)", staff: false };
    else v = { id: "me", name: s.profile.fullName, title: s.profile.mainTrade || "Operative", lens: "operative", siteIds: all, company: "Apex Interiors (demo)", staff: false };
  }
  return lens && lens !== v.lens ? { ...v, lens, title: `${v.title}, previewing the ${LENS_LABEL[lens]} view` } : v;
}

const AS_KEY = "intrades-hub-as";

/** Remembers which staff login and lens the hub was opened as, so a QR scan afterwards opens with the same person. */
export function rememberHubAs(asId: string | null, lens: Lens | null) {
  if (asId || lens) sessionStorage.setItem(AS_KEY, JSON.stringify({ asId, lens }));
  else sessionStorage.removeItem(AS_KEY);
}

export function rememberedHubAs(): { asId: string | null; lens: Lens | null } {
  try { return JSON.parse(sessionStorage.getItem(AS_KEY) ?? "null") ?? { asId: null, lens: null }; } catch { return { asId: null, lens: null }; }
}

const noop = () => () => {};

/**
 * The top-bar shortcut for inspectors only: QC staff and visiting QC inspectors get "QC", H&S staff and advisors get
 * "H&S", straight to that section of their first site. Everyone else reaches QC and H&S from inside each site.
 */
export function useInspectorShortcut(): { href: string; label: string } | null {
  const s = useDemo();
  const t = useTeam();
  const raw = useSyncExternalStore(noop, () => sessionStorage.getItem(AS_KEY) ?? "", () => "");
  if (!s.hydrated || !t.hydrated || !s.profile) return null;
  let asId: string | null = null;
  try { asId = raw ? (JSON.parse(raw) as { asId: string | null }).asId : null; } catch { /* ignore */ }
  const seat = asId ? t.seats.find((x) => x.id === asId) : undefined;
  const vis = asId ? t.visitors.find((x) => x.id === asId) : undefined;
  let lens: Lens | null = null;
  let siteId = "st0";
  if (seat) { const l = lensForRole(seat.roleId); lens = l === "manager" ? null : l; siteId = seat.siteIds[0] ?? siteId; }
  else if (vis) { lens = /safety/i.test(vis.trade) ? "hs" : "qc"; siteId = vis.siteIds[0] ?? siteId; }
  else if (/QC inspector|Quality manager|Clerk of works/i.test(s.profile.mainTrade)) lens = "qc";
  else if (/safety/i.test(s.profile.mainTrade)) lens = "hs";
  if (!lens) return null;
  return { href: `/my-sites/${siteId}/${lens}${asId ? `?as=${asId}` : `?lens=${lens}`}`, label: lens === "qc" ? "QC" : "H&S" };
}
