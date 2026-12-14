import type { SiteCategory } from "@intrades/shared";

// Illustrative stock photos for each project type, from the official Unsplash API
// (free licence, commercial use allowed). Needs UNSPLASH_ACCESS_KEY on the server.
// Results are cached for a day (3 searches per project type), well inside the free 50 requests an hour.
// Wide shots of whole sites, not close-ups of people. Several searches per type, merged.
const QUERIES: Record<SiteCategory, string[]> = {
  building: ["construction site cranes aerial", "building site tower crane skyline", "construction site wide view"],
  roads: ["road construction aerial", "highway construction site", "road works machinery"],
  refurbishment: ["building scaffolding facade", "scaffolding apartment building renovation", "building renovation exterior scaffold"],
  "mechanical-electrical": ["building under construction interior structure", "construction site steel frame building", "construction site crane building"],
  groundworks: ["excavator earthworks construction site", "construction site aerial excavation", "demolition site machinery"],
  other: ["construction site aerial", "construction site cranes", "building site wide"],
};

// Photos whose description mentions people or close-ups are skipped; we want the whole site.
const PEOPLE = /\b(man|men|woman|women|person|people|worker|workers|engineer|builder|labou?rer|portrait|face|hand|hands|holding|wearing|helmet|hard ?hat|vest|smiling|standing|sitting|selfie|boy|girl|guy|team|tool|tools|closeup|close-up|close up)\b/i;
const SITE = /\b(construction|site|crane|cranes|building|buildings|scaffold|scaffolding|road|highway|excavator|aerial|skyline|city|structure|demolition|bridge)\b/i;
const MIN_RATIO = 1.4; // landscape and wide

// Photos spotted as unsuitable, by Unsplash id.
const BLOCKED = new Set<string>([]);

export interface StockPhoto {
  id: string;
  url: string;
  alt: string;
  author: string;
  authorUrl: string;
  photoUrl: string;
}

interface UnsplashResult {
  id: string;
  width: number;
  height: number;
  description: string | null;
  alt_description: string | null;
  tags?: { title: string }[];
  urls: { raw: string; regular: string };
  links: { html: string };
  user: { name: string; links: { html: string } };
}

const UTM = "utm_source=intrades&utm_medium=referral";

export async function GET(request: Request) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  const category = new URL(request.url).searchParams.get("category") as SiteCategory | null;
  if (!key || !category || !(category in QUERIES)) return Response.json({ photos: [] });
  const searches = await Promise.all(QUERIES[category].map(async (query) => {
    const q = new URLSearchParams({ query, orientation: "landscape", per_page: "30", content_filter: "high", order_by: "relevant" });
    const res = await fetch(`https://api.unsplash.com/search/photos?${q}`, {
      headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
      next: { revalidate: 86_400 },
    });
    return res.ok ? ((await res.json()) as { results: UnsplashResult[] }).results : [];
  }));
  const seen = new Set<string>();
  const all = searches.flat().filter((r) => !seen.has(r.id) && !BLOCKED.has(r.id) && seen.add(r.id) && r.width / r.height >= MIN_RATIO);
  const textOf = (r: UnsplashResult) => `${r.alt_description ?? ""} ${r.description ?? ""} ${(r.tags ?? []).map((t) => t.title).join(" ")}`;
  const noPeople = all.filter((r) => !PEOPLE.test(textOf(r)));
  const strict = noPeople.filter((r) => SITE.test(textOf(r)));
  // Prefer wide whole-site shots; relax only if a project type would otherwise have too few.
  const wide = strict.length >= 6 ? strict : noPeople;
  const photos: StockPhoto[] = wide.slice(0, 24).map((r) => ({
    id: r.id,
    // Ask Unsplash's image CDN for a wide 2:1 crop at panel size.
    url: `${r.urls.raw}&w=1600&h=800&fit=crop&crop=entropy&q=80&auto=format`,
    alt: r.alt_description ?? "Construction site",
    author: r.user.name,
    authorUrl: `${r.user.links.html}?${UTM}`,
    photoUrl: `${r.links.html}?${UTM}`,
  }));
  return Response.json({ photos }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
