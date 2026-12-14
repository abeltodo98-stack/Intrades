export type SiteCategory =
  | "building"
  | "roads"
  | "refurbishment"
  | "mechanical-electrical"
  | "groundworks"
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
  other: "Other construction",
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
