import {CategoryDef, LatLng, PlaceResult} from '../types/navigation';

const PHOTON_URL = 'https://photon.komoot.io/api/';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';

export const NEARBY_CATEGORIES: CategoryDef[] = [
  {
    id: 'fuel',
    label: 'SPBU',
    osmQuery: 'amenity=fuel',
    nominatimQuery: 'SPBU',
    color: '#d97706',
  },
  {
    id: 'restaurant',
    label: 'Restoran',
    osmQuery: 'amenity=restaurant',
    nominatimQuery: 'restoran',
    color: '#dc2626',
  },
  {
    id: 'cafe',
    label: 'Kafe',
    osmQuery: 'amenity=cafe',
    nominatimQuery: 'kafe',
    color: '#7c2d12',
  },
  {
    id: 'hospital',
    label: 'Rumah Sakit',
    osmQuery: 'amenity=hospital',
    nominatimQuery: 'rumah sakit',
    color: '#e11d48',
  },
  {
    id: 'hotel',
    label: 'Hotel',
    osmQuery: 'tourism=hotel',
    nominatimQuery: 'hotel',
    color: '#2563eb',
  },
  {
    id: 'parking',
    label: 'Parkir',
    osmQuery: 'amenity=parking',
    nominatimQuery: 'parkir',
    color: '#475569',
  },
  {
    id: 'atm',
    label: 'ATM',
    osmQuery: 'amenity=atm',
    nominatimQuery: 'ATM',
    color: '#059669',
  },
];

interface PhotonFeature {
  geometry: {
    coordinates: [number, number];
  };
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_value?: string;
    osm_key?: string;
  };
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  type?: string;
  class?: string;
  address?: {
    road?: string;
    suburb?: string;
    village?: string;
    city?: string;
    town?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

function formatPhotonAddress(p: PhotonFeature['properties']): string {
  const parts = [
    [p.street, p.housenumber].filter(Boolean).join(' '),
    p.district,
    p.city,
    p.state,
    p.country,
  ].filter(Boolean);
  return parts.join(', ') || 'Lokasi di peta';
}

function formatCategoryLabel(raw?: string): string | undefined {
  if (!raw) return undefined;
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function searchPlaces(
  query: string,
  bias?: LatLng,
  signal?: AbortSignal,
): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  // Try Photon first (fast, built for OSM autocomplete with CORS)
  try {
    const params = new URLSearchParams({
      q: trimmed,
      limit: '7',
      lang: 'default',
    });
    if (bias) {
      params.set('lat', bias.lat.toFixed(5));
      params.set('lon', bias.lng.toFixed(5));
    }

    const res = await fetch(`${PHOTON_URL}?${params.toString()}`, {signal});
    if (res.ok) {
      const data = (await res.json()) as {features?: PhotonFeature[]};
      const features = data.features ?? [];
      if (features.length > 0) {
        return features.map((f, idx) => {
          const [lng, lat] = f.geometry.coordinates;
          const p = f.properties;
          const name =
            p.name ||
            [p.street, p.housenumber].filter(Boolean).join(' ') ||
            p.city ||
            trimmed;
          return {
            id: `ph-${p.osm_type ?? 'n'}-${p.osm_id ?? idx}-${lat.toFixed(4)}`,
            name,
            address: formatPhotonAddress(p),
            lat,
            lng,
            category: formatCategoryLabel(p.osm_value || p.osm_key),
            source: 'search',
          };
        });
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    // Fall through to Nominatim
  }

  // Fallback to Nominatim
  const nParams = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '7',
    'accept-language': 'id',
  });
  const nRes = await fetch(`${NOMINATIM_URL}/search?${nParams.toString()}`, {
    signal,
  });
  if (!nRes.ok) {
    throw new Error('Gagal mencari lokasi. Silakan coba lagi.');
  }
  const items = (await nRes.json()) as NominatimResult[];
  return items.map((item) => {
    const name = item.name || item.display_name.split(',')[0].trim();
    const rest = item.display_name.split(',').slice(1).join(',').trim();
    return {
      id: `nm-${item.place_id}`,
      name,
      address: rest || item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      category: formatCategoryLabel(item.type),
      source: 'search',
    };
  });
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<PlaceResult> {
  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lon: lng.toFixed(6),
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'id',
  });
  try {
    const res = await fetch(`${NOMINATIM_URL}/reverse?${params.toString()}`, {
      signal,
    });
    if (!res.ok) throw new Error('Reverse geocoding failed');
    const data = (await res.json()) as NominatimResult;
    const addr = data.address;
    const name =
      data.name ||
      addr?.road ||
      addr?.suburb ||
      addr?.village ||
      data.display_name?.split(',')[0]?.trim() ||
      'Pin di Peta';
    const address =
      data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    return {
      id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
      name,
      address,
      lat,
      lng,
      category: formatCategoryLabel(data.type),
      source: 'pin',
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return {
      id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
      name: 'Titik Terpilih',
      address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      lat,
      lng,
      source: 'pin',
    };
  }
}

export async function searchNearbyCategory(
  category: CategoryDef,
  center: LatLng,
  radiusMeters = 3500,
  signal?: AbortSignal,
): Promise<PlaceResult[]> {
  // Use Nominatim bounded viewbox search (very reliable, fast CORS, zero heavy Overpass timeouts)
  const latDelta = radiusMeters / 111320;
  const lngDelta = radiusMeters / (111320 * Math.cos((center.lat * Math.PI) / 180));
  const west = center.lng - lngDelta;
  const east = center.lng + lngDelta;
  const south = center.lat - latDelta;
  const north = center.lat + latDelta;

  const params = new URLSearchParams({
    q: category.nominatimQuery,
    format: 'jsonv2',
    addressdetails: '1',
    bounded: '1',
    viewbox: `${west.toFixed(5)},${north.toFixed(5)},${east.toFixed(5)},${south.toFixed(5)}`,
    limit: '15',
    'accept-language': 'id',
  });

  const res = await fetch(`${NOMINATIM_URL}/search?${params.toString()}`, {
    signal,
  });
  if (!res.ok) {
    throw new Error('Gagal mencari tempat di sekitar.');
  }
  const items = (await res.json()) as NominatimResult[];
  return items.map((item) => {
    const name = item.name || item.display_name.split(',')[0].trim();
    const rest = item.display_name.split(',').slice(1).join(',').trim();
    return {
      id: `poi-${category.id}-${item.place_id}`,
      name,
      address: rest || item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      category: category.label,
      source: 'poi',
    };
  });
}
