import type { SiteCategory } from "@intrades/shared";

// Illustrative stock photos for each project type, from the official Unsplash API
// (free licence, commercial use allowed). Needs UNSPLASH_ACCESS_KEY on the server.
// Results are cached for a day, so the free 50 requests/hour limit is never reached.
const QUERIES: Record<SiteCategory, string> = {
  building: "construction site crane building",
  roads: "road construction works",
  refurbishment: "building scaffolding renovation",
  "mechanical-electrical": "electrician construction installation",
  groundworks: "excavator construction site",
  other: "construction site",
};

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
  alt_description: string | null;
  urls: { regular: string };
  links: { html: string };
  user: { name: string; links: { html: string } };
}

const UTM = "utm_source=intrades&utm_medium=referral";

export async function GET(request: Request) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  const category = new URL(request.url).searchParams.get("category") as SiteCategory | null;
  if (!key || !category || !(category in QUERIES)) return Response.json({ photos: [] });
  const q = new URLSearchParams({ query: QUERIES[category], orientation: "landscape", per_page: "12", content_filter: "high" });
  const res = await fetch(`https://api.unsplash.com/search/photos?${q}`, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
    next: { revalidate: 86_400 },
  });
  if (!res.ok) return Response.json({ photos: [] });
  const { results } = (await res.json()) as { results: UnsplashResult[] };
  const photos: StockPhoto[] = results.map((r) => ({
    id: r.id,
    url: `${r.urls.regular}`,
    alt: r.alt_description ?? "Construction site",
    author: r.user.name,
    authorUrl: `${r.user.links.html}?${UTM}`,
    photoUrl: `${r.links.html}?${UTM}`,
  }));
  return Response.json({ photos }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
