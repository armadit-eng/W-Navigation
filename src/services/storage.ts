import {PlaceResult, RecentRoute, SavedPlace, WatchSettings} from '../types/navigation';

const SAVED_KEY = 'jalanku_saved_places_v1';
const RECENT_PLACES_KEY = 'jalanku_recent_places_v1';
const RECENT_ROUTES_KEY = 'jalanku_recent_routes_v1';
const THEME_KEY = 'jalanku_theme_v1';
const WATCH_SETTINGS_KEY = 'jalanku_watch_settings_v1';

export const DEFAULT_WATCH_SETTINGS: WatchSettings = {
  shape: 'round',
  ecosystem: 'huawei',
  watchModel: 'HUAWEI WATCH GT 4',
  screen: 'hud',
  hudStyle: 'signs',
  accentColor: '#10b981',
  showClock: true,
  showSpeed: true,
  showSpeedLimit: true,
  showEta: true,
  aodMode: false,
  hapticEnabled: true,
  hapticDistanceMeters: 200,
  speedLimitKmh: 60,
  keepScreenAwake: true,
  notificationsEnabled: false,
  showFloatingWatch: true,
  connectedDeviceName: null,
};

export function loadWatchSettings(): WatchSettings {
  try {
    const raw = localStorage.getItem(WATCH_SETTINGS_KEY);
    if (!raw) return DEFAULT_WATCH_SETTINGS;
    const parsed = JSON.parse(raw) as Omit<Partial<WatchSettings>, 'screen'> & {screen?: string};
    let screen: string | undefined = parsed.screen;
    if (screen === 'maneuver') screen = 'text';
    else if (screen === 'minimap') screen = 'map';
    else if (screen === 'trip') screen = 'text';
    else if (screen !== 'text' && screen !== 'map' && screen !== 'hud' && screen !== 'offline') {
      screen = DEFAULT_WATCH_SETTINGS.screen;
    }
    return {
      ...DEFAULT_WATCH_SETTINGS,
      ...parsed,
      screen: screen as WatchSettings['screen'],
    };
  } catch {
    return DEFAULT_WATCH_SETTINGS;
  }
}

export function saveWatchSettings(settings: WatchSettings): void {
  try {
    localStorage.setItem(WATCH_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadSavedPlaces(): SavedPlace[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    return raw ? (JSON.parse(raw) as SavedPlace[]) : [];
  } catch {
    return [];
  }
}

export function saveSavedPlaces(items: SavedPlace[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecentPlaces(): PlaceResult[] {
  try {
    const raw = localStorage.getItem(RECENT_PLACES_KEY);
    return raw ? (JSON.parse(raw) as PlaceResult[]) : [];
  } catch {
    return [];
  }
}

export function pushRecentPlace(place: PlaceResult): PlaceResult[] {
  const existing = loadRecentPlaces().filter((p) => p.id !== place.id && p.name !== place.name);
  const next = [place, ...existing].slice(0, 8);
  try {
    localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearRecentPlaces(): void {
  try {
    localStorage.removeItem(RECENT_PLACES_KEY);
  } catch {
    // Ignore
  }
}

export function loadRecentRoutes(): RecentRoute[] {
  try {
    const raw = localStorage.getItem(RECENT_ROUTES_KEY);
    return raw ? (JSON.parse(raw) as RecentRoute[]) : [];
  } catch {
    return [];
  }
}

export function pushRecentRoute(route: RecentRoute): RecentRoute[] {
  const existing = loadRecentRoutes().filter(
    (r) =>
      !(
        r.origin.name === route.origin.name &&
        r.destination.name === route.destination.name
      ),
  );
  const next = [route, ...existing].slice(0, 6);
  try {
    localStorage.setItem(RECENT_ROUTES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}
