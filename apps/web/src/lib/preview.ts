// Private preview gate shared by proxy.ts and the unlock route.
export const PREVIEW_COOKIE = "intrades_preview";

/** The password from the environment, with stray spaces, newlines or quotes from copy-paste removed. */
export function previewPassword(): string | null {
  const raw = process.env.DEMO_PASSWORD;
  if (!raw) return null;
  const p = raw.trim().replace(/^["']|["']$/g, "").trim();
  return p || null;
}

export async function previewToken(password: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`intrades-preview:${password}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
