import { onSiteNow, tradeCover } from "@intrades/shared";
import type { FirmState, ManagedSite } from "@/lib/firm";

/** Who is on a site right now and how that covers the trades it needs. */
export function siteSnapshot(f: FirmState, site: ManagedSite) {
  const here = onSiteNow(f.checkIns.filter((c) => c.siteId === site.id));
  const people = here.map((c) => f.workers.find((w) => w.id === c.workerId)!).filter(Boolean);
  const cover = tradeCover(site.trades, people.map((p) => p.trade));
  const needed = cover.filter((c) => c.needed > 0);
  return { here, people, cover, missing: needed.filter((c) => c.state === "missing"), short: needed.filter((c) => c.state === "short"), coveredCount: needed.filter((c) => c.state === "covered").length, neededCount: needed.length };
}
