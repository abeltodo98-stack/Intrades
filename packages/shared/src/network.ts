// Networking rules shared by web and the future app: who you've worked with, mutual connections,
// and what is free versus premium. Pure functions only, so they are easy to test.

export type MemberRole = "tradesperson" | "contractor" | "main-contractor";

/** A spell on one site, as logged in a work history. */
export interface SiteStint {
  site: string;
  postcode: string;
  contractor?: string;
  trade?: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface SharedSite {
  site: string;
  postcode: string;
  /** First and last day you were both there. */
  from: string;
  to: string;
  days: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const sameSite = (a: SiteStint, b: SiteStint) =>
  norm(a.site) === norm(b.site) && (!a.postcode || !b.postcode || norm(a.postcode) === norm(b.postcode));
const dayNumber = (iso: string) => Math.floor(Date.parse(iso + "T00:00:00Z") / 86_400_000);

/** Sites where both histories overlap in place and time (at least one day together). */
export function sharedSites(mine: SiteStint[], theirs: SiteStint[]): SharedSite[] {
  const out: SharedSite[] = [];
  for (const a of mine) {
    for (const b of theirs) {
      if (!sameSite(a, b)) continue;
      const from = a.from > b.from ? a.from : b.from;
      const to = a.to < b.to ? a.to : b.to;
      if (from > to) continue;
      out.push({ site: a.site, postcode: a.postcode || b.postcode, from, to, days: dayNumber(to) - dayNumber(from) + 1 });
    }
  }
  return out.sort((x, y) => y.days - x.days);
}

/** Connections as an undirected graph: member id to the ids they're connected with. */
export type Graph = Record<string, string[]>;

export function neighbours(graph: Graph, id: string): Set<string> {
  const out = new Set(graph[id] ?? []);
  for (const [k, v] of Object.entries(graph)) if (v.includes(id)) out.add(k);
  out.delete(id);
  return out;
}

export function mutualConnections(graph: Graph, a: string, b: string): string[] {
  const na = neighbours(graph, a);
  return [...neighbours(graph, b)].filter((x) => na.has(x) && x !== a && x !== b).sort();
}

/** 1 = connected, 2 = a connection of a connection, 3 = further away. */
export function degree(graph: Graph, from: string, to: string): 1 | 2 | 3 {
  if (from === to) return 1;
  if (neighbours(graph, from).has(to)) return 1;
  return mutualConnections(graph, from, to).length ? 2 : 3;
}

export interface Suggestion<M> {
  member: M;
  shared: SharedSite[];
  mutual: string[];
  reason: "worked-together" | "mutual";
}

/**
 * People to connect with: first anyone you've worked on site with (longest time together first),
 * then people with mutual connections. Leaves out yourself, people you're connected to and anyone in `skip`.
 */
export function suggestConnections<M extends { id: string; history: SiteStint[] }>(
  me: { id: string; history: SiteStint[] },
  members: M[],
  graph: Graph,
  skip: Iterable<string> = [],
): Suggestion<M>[] {
  const mine = neighbours(graph, me.id);
  const skipped = new Set(skip);
  const out: Suggestion<M>[] = [];
  for (const m of members) {
    if (m.id === me.id || mine.has(m.id) || skipped.has(m.id)) continue;
    const shared = sharedSites(me.history, m.history);
    const mutual = mutualConnections(graph, me.id, m.id);
    if (shared.length) out.push({ member: m, shared, mutual, reason: "worked-together" });
    else if (mutual.length) out.push({ member: m, shared, mutual, reason: "mutual" });
  }
  const together = (s: Suggestion<M>) => s.shared.reduce((n, x) => n + x.days, 0);
  return out.sort((a, b) =>
    (a.reason === b.reason ? 0 : a.reason === "worked-together" ? -1 : 1) || together(b) - together(a) || b.mutual.length - a.mutual.length);
}

/** New conversations or connection requests a free firm can start each month with people outside its network. */
export const FREE_FIRM_OUTREACH_PER_MONTH = 5;

export interface NetworkAccess {
  /** Connecting and messaging. Always free: workers must never pay to contact firms. */
  connectAndMessage: true;
  /** New outreach to people outside your connections each month, or null for unlimited. */
  outreachLimit: number | null;
  /** Search everyone on Intrades, not just your connections and their connections. */
  searchBeyondNetwork: boolean;
  advancedFilters: boolean;
  seeProfileViewers: boolean;
  /** Shown first in people search and applicant lists. */
  priorityPlacement: boolean;
}

export const isFirm = (role: MemberRole) => role !== "tradesperson";

export function networkAccess(role: MemberRole, premium: boolean): NetworkAccess {
  const firm = isFirm(role);
  return {
    connectAndMessage: true,
    outreachLimit: firm && !premium ? FREE_FIRM_OUTREACH_PER_MONTH : null,
    searchBeyondNetwork: !firm || premium,
    advancedFilters: premium,
    seeProfileViewers: premium,
    priorityPlacement: !firm && premium,
  };
}

/** How much outreach is left this month. Workers and premium firms are unlimited (remaining = null). */
export function outreachLeft(access: NetworkAccess, usedThisMonth: number): { allowed: boolean; remaining: number | null } {
  if (access.outreachLimit == null) return { allowed: true, remaining: null };
  const remaining = Math.max(0, access.outreachLimit - usedThisMonth);
  return { allowed: remaining > 0, remaining };
}

/** Orders people search results: premium workers first (priority placement), then closer in your network, then by name. */
export function rankPeople<M extends { id: string; name: string; role: MemberRole; premium: boolean }>(people: M[], graph: Graph, meId: string): M[] {
  const boosted = (m: M) => networkAccess(m.role, m.premium).priorityPlacement;
  return [...people].sort((a, b) =>
    Number(boosted(b)) - Number(boosted(a)) || degree(graph, meId, a.id) - degree(graph, meId, b.id) || a.name.localeCompare(b.name));
}

export interface Endorsement {
  from: string;
  to: string;
  skill: string;
}

/** Endorsements count per skill, most endorsed first. Repeats from the same person count once. */
export function endorsementCounts(list: Endorsement[], to: string): { skill: string; count: number; from: string[] }[] {
  const by = new Map<string, Set<string>>();
  for (const e of list) {
    if (e.to !== to) continue;
    if (!by.has(e.skill)) by.set(e.skill, new Set());
    by.get(e.skill)!.add(e.from);
  }
  return [...by.entries()].map(([skill, f]) => ({ skill, count: f.size, from: [...f] })).sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill));
}

/** Only people you're connected with can endorse you, and only for trades on your profile. */
export function canEndorse(graph: Graph, from: string, to: string, skill: string, theirSkills: string[]): boolean {
  return from !== to && neighbours(graph, from).has(to) && theirSkills.includes(skill);
}

/** Matches a company to contract notices by its name, ignoring case, punctuation and "Ltd"-style endings. */
export function companyMatches(contractor: string, patterns: string[]): boolean {
  const c = norm(contractor);
  return patterns.some((p) => c.includes(norm(p)));
}
