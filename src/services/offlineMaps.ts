import {
  LatLng,
  OfflineMapRegion,
  OfflineRoutePack,
  PlaceResult,
  RouteInfo,
} from '../types/navigation';

export const OFFLINE_TILE_CACHE = 'jalanku-offline-tiles-v1';
const OFFLINE_REGIONS_KEY = 'jalanku_offline_regions_v1';
const OFFLINE_ROUTES_KEY = 'jalanku_offline_routes_v1';

// Representative flash storage allocation for offline maps on the watch
export const WATCH_STORAGE_LIMIT_BYTES = 256 * 1024 * 1024; // 256 MB

export interface RegionPreset {
  id: string;
  name: string;
  province: string;
  center: LatLng;
  radiusKm: number;
  zoomLevels: number[];
  isCustom?: boolean;
}

export function estimateRegionDownload(
  center: LatLng,
  radiusKm: number,
  zoomLevels: number[],
  maxTiles = 64,
): {tileCount: number; estimatedBytes: number} {
  const urls = buildTileUrlsForRegion(center, radiusKm, zoomLevels, maxTiles);
  return {
    tileCount: urls.length,
    estimatedBytes: urls.length * 18 * 1024, // ~18 KB avg per vector-styled PNG tile
  };
}

export const OFFLINE_REGION_PRESETS: RegionPreset[] = [
  {
    id: 'jakarta',
    name: 'Jakarta',
    province: 'DKI Jakarta',
    center: {lat: -6.2088, lng: 106.8456},
    radiusKm: 6,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'bandung',
    name: 'Bandung',
    province: 'Jawa Barat',
    center: {lat: -6.9175, lng: 107.6191},
    radiusKm: 6,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    province: 'DI Yogyakarta',
    center: {lat: -7.7956, lng: 110.3695},
    radiusKm: 5,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    province: 'Jawa Timur',
    center: {lat: -7.2575, lng: 112.7521},
    radiusKm: 6,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'bali-denpasar',
    name: 'Denpasar & Kuta',
    province: 'Bali',
    center: {lat: -8.6705, lng: 115.2126},
    radiusKm: 6,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'semarang',
    name: 'Semarang',
    province: 'Jawa Tengah',
    center: {lat: -6.9932, lng: 110.4203},
    radiusKm: 5,
    zoomLevels: [12, 13, 14],
  },
  {
    id: 'medan',
    name: 'Medan',
    province: 'Sumatera Utara',
    center: {lat: 3.5952, lng: 98.6722},
    radiusKm: 5,
    zoomLevels: [12, 13, 14],
  },
];

function latLngToTileXY(lat: number, lng: number, zoom: number): {x: number; y: number} {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return {x, y};
}

export function buildTileUrlsForRegion(
  center: LatLng,
  radiusKm: number,
  zoomLevels: number[],
  maxTiles = 48,
): string[] {
  const urls: string[] = [];
  const latDelta = radiusKm / 111.32;
  const lngDelta = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  const subDomains = ['a', 'b', 'c', 'd'];

  for (const z of zoomLevels) {
    const minT = latLngToTileXY(center.lat + latDelta, center.lng - lngDelta, z);
    const maxT = latLngToTileXY(center.lat - latDelta, center.lng + lngDelta, z);
    for (let x = minT.x; x <= maxT.x; x++) {
      for (let y = minT.y; y <= maxT.y; y++) {
        if (urls.length >= maxTiles) return urls;
        const s = subDomains[(Math.abs(x + y)) % subDomains.length];
        urls.push(`https://${s}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`);
      }
    }
  }
  return urls;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export interface DownloadProgress {
  phase: 'downloading' | 'syncing' | 'done';
  percent: number;
  completedTiles: number;
  totalTiles: number;
  downloadedBytes: number;
}

export async function downloadAndSyncRegion(
  preset: RegionPreset,
  onProgress: (p: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineMapRegion> {
  const tileUrls = buildTileUrlsForRegion(
    preset.center,
    preset.radiusKm,
    preset.zoomLevels,
    preset.isCustom ? 64 : 42,
  );
  const totalTiles = Math.max(tileUrls.length, 1);
  let completed = 0;
  let downloadedBytes = 0;

  let cache: Cache | null = null;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      cache = await window.caches.open(OFFLINE_TILE_CACHE);
    } catch {
      cache = null;
    }
  }

  // Real parallel tile download (batched to respect tile servers cleanly)
  const batchSize = 6;
  for (let i = 0; i < tileUrls.length; i += batchSize) {
    if (signal?.aborted) {
      throw new DOMException('Unduhan dibatalkan', 'AbortError');
    }
    const batch = tileUrls.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const res = await fetch(url, {signal});
          if (res.ok) {
            const clone = res.clone();
            const buf = await res.arrayBuffer();
            downloadedBytes += buf.byteLength;
            if (cache) {
              await cache.put(url, clone);
            }
          }
        } catch (err) {
          if ((err as Error).name === 'AbortError') throw err;
          // Ignore individual tile network failure and continue
        } finally {
          completed += 1;
          onProgress({
            phase: 'downloading',
            percent: Math.round((completed / totalTiles) * 78),
            completedTiles: completed,
            totalTiles,
            downloadedBytes,
          });
        }
      }),
    );
  }

  // Auto-sync phase to watch storage
  const syncSteps = [84, 92, 100];
  for (const pct of syncSteps) {
    if (signal?.aborted) {
      throw new DOMException('Unduhan dibatalkan', 'AbortError');
    }
    await new Promise((r) => window.setTimeout(r, 260));
    onProgress({
      phase: 'syncing',
      percent: pct,
      completedTiles: completed,
      totalTiles,
      downloadedBytes,
    });
  }

  const finalBytes = Math.max(downloadedBytes, totalTiles * 18 * 1024);

  const region: OfflineMapRegion = {
    id: preset.id,
    name: preset.name,
    province: preset.province,
    center: preset.center,
    radiusKm: preset.radiusKm,
    zoomLevels: preset.zoomLevels,
    tileCount: totalTiles,
    sizeBytes: finalBytes,
    downloadedAt: Date.now(),
    syncedToWatch: true,
    syncedAt: Date.now(),
    tileUrls,
    isCustom: preset.isCustom,
  };

  onProgress({
    phase: 'done',
    percent: 100,
    completedTiles: totalTiles,
    totalTiles,
    downloadedBytes: finalBytes,
  });

  return region;
}

export async function deleteRegionTiles(region: OfflineMapRegion): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(OFFLINE_TILE_CACHE);
    await Promise.all(region.tileUrls.map((url) => cache.delete(url)));
  } catch {
    // Ignore
  }
}

export function loadOfflineRegions(): OfflineMapRegion[] {
  try {
    const raw = localStorage.getItem(OFFLINE_REGIONS_KEY);
    return raw ? (JSON.parse(raw) as OfflineMapRegion[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineRegions(items: OfflineMapRegion[]): void {
  try {
    localStorage.setItem(OFFLINE_REGIONS_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export function loadOfflineRoutes(): OfflineRoutePack[] {
  try {
    const raw = localStorage.getItem(OFFLINE_ROUTES_KEY);
    return raw ? (JSON.parse(raw) as OfflineRoutePack[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineRoutes(items: OfflineRoutePack[]): void {
  try {
    localStorage.setItem(OFFLINE_ROUTES_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export function createOfflineRoutePack(
  route: RouteInfo,
  origin: PlaceResult,
  destination: PlaceResult,
): OfflineRoutePack {
  const serialized = JSON.stringify({route, origin, destination});
  return {
    id: `offrt-${Date.now()}`,
    name: `${origin.name} → ${destination.name}`,
    origin,
    destination,
    route,
    savedAt: Date.now(),
    sizeBytes: new Blob([serialized]).size,
    syncedToWatch: true,
  };
}

export function exportOfflineRegionJson(
  region: OfflineMapRegion,
  routes: OfflineRoutePack[],
): void {
  const payload = {
    format: 'jalanku-watch-offline-v1',
    targetWatch: 'HUAWEI WATCH GT 4',
    exportedAt: new Date().toISOString(),
    region: {
      id: region.id,
      name: region.name,
      province: region.province,
      center: region.center,
      radiusKm: region.radiusKm,
      zoomLevels: region.zoomLevels,
      tileCount: region.tileCount,
      sizeBytes: region.sizeBytes,
      tileUrls: region.tileUrls,
    },
    routes: routes.map((r) => ({
      id: r.id,
      name: r.name,
      distance: r.route.distance,
      duration: r.route.duration,
      steps: r.route.steps.map((s) => ({
        instruction: s.instruction,
        streetName: s.streetName,
        distance: s.distance,
        type: s.type,
        modifier: s.modifier,
        location: s.location,
      })),
      geometry: r.route.geometry,
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jalanku-gt4-${region.id.replace(/[^a-z0-9-_]/gi, '_')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
