export interface GeoSearchResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateTransitBadge(
  from: { lat: number | null; lng: number | null },
  to: { lat: number | null; lng: number | null },
  explicitHint?: string,
): { mode: 'walk' | 'drive'; label: string } | null {
  if (explicitHint) {
    const isWalk = /步行|徒步|走/.test(explicitHint);
    return { mode: isWalk ? 'walk' : 'drive', label: explicitHint };
  }
  if (from.lat == null || from.lng == null || to.lat == null || to.lng == null) {
    return null;
  }
  const km = haversineKm(from.lat, from.lng, to.lat, to.lng);
  if (km < 0.08) return null;
  if (km <= 1.2) {
    const mins = Math.max(2, Math.round((km / 4.5) * 60));
    return { mode: 'walk', label: `步行約 ${mins} 分鐘 (${km.toFixed(1)} km)` };
  }
  const mins = Math.max(5, Math.round((km * 1.25 / 38) * 60));
  return { mode: 'drive', label: `車程約 ${mins} 分鐘 (${km.toFixed(1)} km)` };
}

export function buildGoogleMapsUrl(title: string, lat: number | null, lng: number | null): string {
  if (lat != null && lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(title)}`;
}

export function buildAppleMapsUrl(title: string, lat: number | null, lng: number | null): string {
  if (lat != null && lng != null) {
    return `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(title)}`;
  }
  return `https://maps.apple.com/?q=${encodeURIComponent(title)}`;
}

export async function searchNominatim(query: string): Promise<GeoSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    name?: string;
  }>;
  return data.map((d) => ({
    name: d.name || d.display_name.split(',')[0],
    displayName: d.display_name,
    lat: Number(Number(d.lat).toFixed(6)),
    lng: Number(Number(d.lon).toFixed(6)),
  }));
}
