"use client";

// Demo-only storage: the account and profile live in this browser's localStorage.
// In the real build this module is replaced by Supabase Auth + Postgres with the same shape.
import { useSyncExternalStore } from "react";

export interface Ticket {
  name: string;
  number: string;
  expiry: string;
}

export interface Profile {
  fullName: string;
  email: string;
  phone: string;
  role: "tradesperson" | "contractor" | "main-contractor";
  photo: string | null; // data URL
  photoSource: "selfie" | "cscs" | null;
  trades: string[];
  yearsExperience: number | null;
  cscs: { cardType: string; number: string; expiry: string; front: string | null; back: string | null; status: "unverified" | "verified" } | null;
  ipaf: { palNumber: string; categories: string[]; expiry: string; photo: string | null; status: "unverified" | "verified" } | null;
  rightToWork: { shareCode: string; status: "not-provided" | "unverified" | "verified" };
  otherTickets: Ticket[];
  cisStatus: "" | "gross" | "net" | "paye";
  availableFrom: string;
  postcode: string;
  travelMiles: number;
  ownTools: boolean;
  ownTransport: boolean;
  drivingLicence: string;
  dayRate: string;
  languages: string;
  history: { site: string; trade: string; from: string; to: string; confirmed: boolean }[];
}

export interface DemoState {
  account: { email: string; passwordHash: string; createdAt: string } | null;
  profile: Profile | null;
  plan: { tier: "free" | "premium"; trialEndsAt: string | null };
  savedSites: string[];
}

const KEY = "intrades-demo-v1";
const EMPTY: DemoState = { account: null, profile: null, plan: { tier: "free", trialEndsAt: null }, savedSites: [] };

let cache: DemoState | null = null;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    cache = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

export function update(fn: (s: DemoState) => DemoState) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Could not save (photos may be too large)", e);
  }
  listeners.forEach((l) => l());
}

export function reset() {
  localStorage.removeItem(KEY);
  cache = null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useDemo(): DemoState & { hydrated: boolean } {
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return { ...s, hydrated };
}

export async function hash(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function emptyProfile(fullName: string, email: string, role: Profile["role"]): Profile {
  return {
    fullName, email, phone: "", role, photo: null, photoSource: null, trades: [], yearsExperience: null,
    cscs: null, ipaf: null, rightToWork: { shareCode: "", status: "not-provided" }, otherTickets: [],
    cisStatus: "", availableFrom: "", postcode: "", travelMiles: 25, ownTools: false, ownTransport: false,
    drivingLicence: "", dayRate: "", languages: "English", history: [],
  };
}

/** Shrinks a photo to fit localStorage (max 480px, JPEG). */
export function readImage(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.8));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function isPremium(s: DemoState): boolean {
  return s.plan.tier === "premium";
}

export function profileStrength(p: Profile | null): { percent: number; missing: string[] } {
  if (!p) return { percent: 0, missing: [] };
  const checks: [boolean, string][] = [
    [!!p.photo, "Photo"],
    [p.trades.length > 0, "Trades"],
    [!!p.cscs?.number, "CSCS card"],
    [!!p.ipaf?.palNumber, "IPAF PAL card"],
    [!!p.rightToWork.shareCode, "Right to work share code"],
    [!!p.postcode, "Home postcode"],
    [!!p.availableFrom, "Availability"],
    [!!p.cisStatus, "CIS status"],
    [p.otherTickets.length > 0, "Other tickets"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, n]) => n) };
}
