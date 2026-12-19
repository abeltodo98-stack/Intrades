"use client";
import { applyBlockers, leadFirm, tradeForSite, type Site } from "@intrades/shared";
import { update, historyStats, isNoCscsCleaner, type Profile, type Application } from "./store";

export function blockersFor(p: Profile): string[] {
  return applyBlockers({ photo: p.photo, mainTrade: p.mainTrade, trades: p.trades, cscsNumber: p.cscs?.number ?? "", rightToWork: p.rightToWork.status, noCscsCleaner: isNoCscsCleaner(p) });
}

const tick = (ok: boolean) => (ok ? "✓ verified" : "awaiting check");

/** The lines a firm sees when this profile applies: everything comes from the profile, so there is no form. */
export function sharedSummary(p: Profile, trade: string): string[] {
  const stats = historyStats(p.history);
  const level = p.tradeLevels[trade];
  const tickets = [p.ipaf?.palNumber && "IPAF", ...p.otherTickets.map((t) => t.name)].filter(Boolean);
  return [
    `${p.fullName}, ${trade}${level ? ` (self-rated ${level}/5)` : ""}${p.yearsExperience != null ? `, ${p.yearsExperience} years` : ""}`,
    p.cscs?.number ? `CSCS ${p.cscs.cardType.split(" ")[0]} card, ${tick(p.cscs.status === "verified")}` : "Cleaner, no CSCS card",
    `Right to work, ${tick(p.rightToWork.status === "verified")}`,
    tickets.length ? `Tickets: ${tickets.join(", ")}` : "",
    stats.sites ? `${stats.sites} confirmed sites, ${stats.totalWeeks} weeks on site` : "",
    p.references.some((r) => r.status === "received") ? `${p.references.filter((r) => r.status === "received").length} references` : "",
    p.availableFrom ? `Available from ${p.availableFrom}` : p.workStatus.state === "available-now" ? "Available now" : "",
    p.showDayRate && p.dayRate ? `Day rate £${p.dayRate}` : "",
    [p.ownTools && "own tools", p.ownVan ? "own van" : p.ownTransport && "own transport"].filter(Boolean).join(", "),
    p.phone ? "Phone number, so they can call you" : "",
  ].filter(Boolean);
}

export function applyToSite(site: Site, p: Profile) {
  const trade = tradeForSite(site, p);
  const app: Application = {
    siteId: site.id, site: site.name, contractor: leadFirm(site.contractor || site.client), postcode: site.postcode, lat: site.lat, lng: site.lng,
    category: site.category, trade, appliedAt: new Date().toISOString(), status: "sent", startDate: "", shared: sharedSummary(p, trade),
  };
  update((st) => ({ ...st, applications: [app, ...st.applications.filter((a) => a.siteId !== site.id)] }));
}

export function setApplication(siteId: string, patch: Partial<Application>) {
  update((st) => ({ ...st, applications: st.applications.map((a) => (a.siteId === siteId ? { ...a, ...patch } : a)) }));
}
