export type SiteCategory =
  | "building"
  | "roads"
  | "refurbishment"
  | "mechanical-electrical"
  | "groundworks"
  | "cleaning"
  | "other";

export interface Site {
  id: string;
  name: string;
  description: string;
  category: SiteCategory;
  client: string; // who commissioned the work (the buyer)
  contractor: string; // who was awarded the work
  postcode: string;
  lat: number;
  lng: number;
  region: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  valueGbp: number | null;
  source: "contracts-finder";
  sourceUrl: string;
}

export const CATEGORY_LABELS: Record<SiteCategory, string> = {
  building: "New build",
  roads: "Road and civil works",
  refurbishment: "Refurbishment and repairs",
  "mechanical-electrical": "M&E installation",
  groundworks: "Demolition and groundworks",
  cleaning: "Cleaning",
  other: "Other construction",
};

/** Kinds of work as shown on the map: similar categories share one colour and one filter. */
export type WorkGroup = "new-build" | "refurb" | "civils" | "cleaning" | "other";

export const WORK_GROUPS: { id: WorkGroup; label: string; categories: SiteCategory[] }[] = [
  { id: "new-build", label: "New build", categories: ["building"] },
  { id: "refurb", label: "Refurb, repairs and M&E", categories: ["refurbishment", "mechanical-electrical"] },
  { id: "civils", label: "Roads, civils and groundworks", categories: ["roads", "groundworks"] },
  { id: "cleaning", label: "Cleaning", categories: ["cleaning"] },
  { id: "other", label: "Other", categories: ["other"] },
];

export function workGroup(category: SiteCategory): WorkGroup {
  return WORK_GROUPS.find((g) => g.categories.includes(category))!.id;
}

/** What is being built or worked on, read from a site's notice. Drives the shape of its map pin. */
export type BuildingType = "homes" | "public" | "leisure" | "commercial" | "civils" | "bridge" | "water" | "cleaning";

export const BUILDING_TYPE_LABELS: Record<BuildingType, string> = {
  homes: "Homes",
  public: "Schools, hospitals, public",
  leisure: "Sports and leisure",
  commercial: "Offices, industrial, other",
  civils: "Roads",
  bridge: "Bridges",
  water: "Drainage and flood",
  cleaning: "Cleaning",
};

export { ALL_TRADES as TRADES } from "./trades.ts";

export const CSCS_CARD_TYPES = [
  "Green (Labourer)",
  "Red (Trainee / Apprentice)",
  "Blue (Skilled worker)",
  "Gold (Advanced craft / Supervisor)",
  "Black (Manager)",
  "White (Professionally qualified / Academically qualified)",
] as const;

export const IPAF_CATEGORIES = ["1a", "1b", "3a", "3b", "PAV", "Harness", "MCWP"] as const;
