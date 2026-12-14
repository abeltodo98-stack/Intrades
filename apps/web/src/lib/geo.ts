export interface Place { lat: number; lng: number; label: string }

/** UK postcode (full or outward part, e.g. "SW1A 1AA" or "M1") to coordinates, via postcodes.io. */
export async function lookupPostcode(input: string): Promise<Place> {
  const pc = input.trim().toUpperCase();
  if (!pc) throw new Error("Enter a postcode");
  const full = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc)}`);
  if (full.ok) {
    const { result } = await full.json();
    return { lat: result.latitude, lng: result.longitude, label: result.postcode };
  }
  // Unknown full postcode: fall back to its outward part ("B1 1AA" -> "B1"), or the whole input if it is one.
  const outward = pc.includes(" ") ? pc.split(/\s+/)[0] : pc.length > 4 ? pc.slice(0, -3) : pc;
  const out = await fetch(`https://api.postcodes.io/outcodes/${encodeURIComponent(outward)}`);
  if (out.ok) {
    const { result } = await out.json();
    return { lat: result.latitude, lng: result.longitude, label: result.outcode };
  }
  throw new Error(`We couldn't find the postcode "${pc}"`);
}

export function currentPosition(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location isn't available on this device"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, label: "Your location" }),
      () => reject(new Error("Location permission was refused. Enter a postcode instead.")),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  });
}
