import {LatLng, PlaceResult, RouteInfo, RouteStep, TravelMode} from '../types/navigation';

const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

interface OsrmManeuver {
  type: string;
  modifier?: string;
  location: [number, number];
  exit?: number;
  bearing_before?: number;
  bearing_after?: number;
}

interface OsrmStep {
  name: string;
  distance: number;
  duration: number;
  maneuver: OsrmManeuver;
  geometry?: {
    coordinates: [number, number][];
  };
  ref?: string;
}

interface OsrmLeg {
  summary: string;
  distance: number;
  duration: number;
  steps: OsrmStep[];
}

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: {
    coordinates: [number, number][];
  };
  legs: OsrmLeg[];
}

interface OsrmResponse {
  code: string;
  message?: string;
  routes?: OsrmRoute[];
}

const MODE_PROFILE: Record<TravelMode, string> = {
  motorcycle: 'driving',
  driving: 'driving',
  cycling: 'cycling',
  foot: 'foot',
};

export function translateManeuver(
  type: string,
  modifier: string | undefined,
  streetName: string,
  exit?: number,
): string {
  const street = streetName ? ` ke ${streetName}` : '';
  const onStreet = streetName ? ` di ${streetName}` : '';
  const mod = modifier?.toLowerCase() ?? '';

  if (type === 'depart') {
    const dir = mod.includes('left')
      ? 'Belok kiri untuk mulai'
      : mod.includes('right')
        ? 'Belok kanan untuk mulai'
        : 'Mulai perjalanan';
    return streetName ? `${dir} di ${streetName}` : dir;
  }

  if (type === 'arrive') {
    if (mod === 'left') return 'Tiba di tujuan di sebelah kiri Anda';
    if (mod === 'right') return 'Tiba di tujuan di sebelah kanan Anda';
    return 'Anda telah tiba di tujuan';
  }

  if (type === 'roundabout' || type === 'rotary') {
    const exitText = exit ? `ambil pintu keluar ke-${exit}` : 'ikuti bundaran';
    return `Di bundaran, ${exitText}${street}`;
  }

  if (type === 'exit roundabout' || type === 'exit rotary') {
    return `Keluar dari bundaran${street}`;
  }

  if (type === 'fork') {
    if (mod.includes('left')) return `Ambil cabang kiri${street}`;
    if (mod.includes('right')) return `Ambil cabang kanan${street}`;
    return `Ikuti persimpangan${street}`;
  }

  if (type === 'merge') {
    if (mod.includes('left')) return `Gabung ke kiri${street}`;
    if (mod.includes('right')) return `Gabung ke kanan${street}`;
    return `Gabung ke jalur utama${street}`;
  }

  if (type === 'on ramp') {
    if (mod.includes('left')) return `Masuk jalur tanjakan di kiri${street}`;
    if (mod.includes('right')) return `Masuk jalur tanjakan di kanan${street}`;
    return `Masuk ke jalur akses${street}`;
  }

  if (type === 'off ramp') {
    if (mod.includes('left')) return `Ambil jalur keluar di kiri${street}`;
    if (mod.includes('right')) return `Ambil jalur keluar di kanan${street}`;
    return `Ambil jalur keluar${street}`;
  }

  if (type === 'turn' || type === 'end of road' || type === 'continue' || type === 'new name') {
    switch (mod) {
      case 'uturn':
        return `Putar balik${onStreet}`;
      case 'sharp left':
        return `Belok tajam ke kiri${street}`;
      case 'left':
        return `Belok kiri${street}`;
      case 'slight left':
        return `Serong kiri${street}`;
      case 'sharp right':
        return `Belok tajam ke kanan${street}`;
      case 'right':
        return `Belok kanan${street}`;
      case 'slight right':
        return `Serong kanan${street}`;
      case 'straight':
      default:
        return type === 'new name' && streetName
          ? `Lanjutkan ke ${streetName}`
          : `Lurus terus${onStreet}`;
    }
  }

  return streetName ? `Lanjutkan di ${streetName}` : 'Lurus terus';
}

export async function computeRoutes(
  waypoints: PlaceResult[],
  mode: TravelMode,
  signal?: AbortSignal,
  options?: {avoidTolls?: boolean},
): Promise<RouteInfo[]> {
  if (waypoints.length < 2) {
    throw new Error('Pilih titik awal dan tujuan terlebih dahulu.');
  }

  const coords = waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(';');
  const profile = MODE_PROFILE[mode];
  const avoidTolls = mode === 'motorcycle' ? true : Boolean(options?.avoidTolls);
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
    alternatives: waypoints.length === 2 ? 'true' : 'false',
  });
  if (avoidTolls && profile === 'driving') {
    params.set('exclude', 'toll');
  }

  const url = `${OSRM_BASE}/${profile}/${coords}?${params.toString()}`;

  let res = await fetch(url, {signal});
  // Fallback without exclude=toll if public OSRM instance rejects exclusion parameter
  if (!res.ok && avoidTolls) {
    params.delete('exclude');
    res = await fetch(`${OSRM_BASE}/${profile}/${coords}?${params.toString()}`, {signal});
  }
  if (!res.ok) {
    throw new Error('Tidak dapat menghubungi layanan rute. Periksa koneksi Anda.');
  }

  const data = (await res.json()) as OsrmResponse;
  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error('Rute tidak ditemukan di antara titik yang dipilih.');
  }

  // Slight pacing adjustment for motorcycle (more agile in city traffic)
  const durationScale = mode === 'motorcycle' ? 0.88 : 1;

  return data.routes.map((route, routeIdx) => {
    const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]) => ({
      lat,
      lng,
    }));

    const steps: RouteStep[] = [];
    route.legs.forEach((leg, legIdx) => {
      leg.steps.forEach((step, stepIdx) => {
        const streetName = step.name || step.ref || '';
        const stepCoords: LatLng[] = step.geometry
          ? step.geometry.coordinates.map(([lng, lat]) => ({lat, lng}))
          : [{lat: step.maneuver.location[1], lng: step.maneuver.location[0]}];
        steps.push({
          id: `r${routeIdx}-l${legIdx}-s${stepIdx}`,
          instruction: translateManeuver(
            step.maneuver.type,
            step.maneuver.modifier,
            streetName,
            step.maneuver.exit,
          ),
          streetName,
          distance: step.distance,
          duration: step.duration * durationScale,
          type: step.maneuver.type,
          modifier: step.maneuver.modifier,
          exit: step.maneuver.exit,
          location: {
            lat: step.maneuver.location[1],
            lng: step.maneuver.location[0],
          },
          coordinates: stepCoords,
        });
      });
    });

    const summary =
      route.legs
        .map((l) => l.summary)
        .filter(Boolean)
        .join(' · ') ||
      steps.find((s) => s.streetName)?.streetName ||
      `Rute ${routeIdx + 1}`;

    return {
      id: `route-${mode}-${routeIdx}-${Date.now()}`,
      summary,
      distance: route.distance,
      duration: route.duration * durationScale,
      geometry,
      steps,
      mode,
      avoidTolls,
      isPrimary: routeIdx === 0,
    };
  });
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 950) {
    const rounded = meters < 100 ? Math.round(meters / 5) * 5 : Math.round(meters / 10) * 10;
    return `${rounded} m`;
  }
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0 mnt';
  if (seconds < 60) return '< 1 mnt';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} mnt`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return `${hours} jam`;
  return `${hours} j ${mins} mnt`;
}

export function formatEta(durationSeconds: number): string {
  const arrival = new Date(Date.now() + durationSeconds * 1000);
  return arrival.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function haversineDistance(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function computeBearing(from: LatLng, to: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function buildCumulativeDistances(points: LatLng[]): number[] {
  const cum: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + haversineDistance(points[i - 1], points[i]));
  }
  return cum;
}

export function interpolateAlongPolyline(
  points: LatLng[],
  cumDistances: number[],
  distanceMeters: number,
): {position: LatLng; heading: number; segmentIndex: number} {
  if (points.length === 0) {
    return {position: {lat: -6.2088, lng: 106.8456}, heading: 0, segmentIndex: 0};
  }
  if (points.length === 1 || distanceMeters <= 0) {
    const heading = points.length > 1 ? computeBearing(points[0], points[1]) : 0;
    return {position: points[0], heading, segmentIndex: 0};
  }
  const total = cumDistances[cumDistances.length - 1];
  if (distanceMeters >= total) {
    const last = points.length - 1;
    return {
      position: points[last],
      heading: computeBearing(points[last - 1], points[last]),
      segmentIndex: last - 1,
    };
  }

  let low = 0;
  let high = cumDistances.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if (cumDistances[mid] <= distanceMeters) low = mid;
    else high = mid;
  }

  const segLen = cumDistances[high] - cumDistances[low];
  const t = segLen > 0 ? (distanceMeters - cumDistances[low]) / segLen : 0;
  const p1 = points[low];
  const p2 = points[high];
  return {
    position: {
      lat: p1.lat + (p2.lat - p1.lat) * t,
      lng: p1.lng + (p2.lng - p1.lng) * t,
    },
    heading: computeBearing(p1, p2),
    segmentIndex: low,
  };
}
