"use client";
// Who is looking at the site running tools, and which slice (lens) they get.
import { staffRole } from "@intrades/shared";
import { useHubViewer, type HubViewer } from "./hubViewer";
import { useTeam } from "./team";

export type OpsLens = "operative" | "subcontractor" | "logistics" | "manager" | "commercial";
export const OPS_LENS_LABEL: Record<OpsLens, string> = { operative: "Operative", subcontractor: "Subcontractor", logistics: "Logistics", manager: "Site manager", commercial: "QS / commercial" };

export interface OpsViewer extends Omit<HubViewer, "lens"> { lens: OpsLens }

export function useOpsViewer(asId: string | null, lens: OpsLens | null): OpsViewer | null {
  const base = useHubViewer(asId, null);
  const t = useTeam();
  if (!base) return null;
  const seat = asId ? t.seats.find((x) => x.id === asId) : undefined;
  const view = seat ? staffRole(seat.roleId)?.view : undefined;
  const own: OpsLens = view === "logistics" ? "logistics" : view === "commercial" ? "commercial" : base.staff ? "manager" : base.title === "Subcontractor" ? "subcontractor" : "operative";
  const v: OpsViewer = { ...base, lens: own };
  return lens && lens !== own ? { ...v, lens, title: `${v.title}, previewing the ${OPS_LENS_LABEL[lens]} view` } : v;
}
