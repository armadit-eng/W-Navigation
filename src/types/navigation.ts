export type TravelMode = 'motorcycle' | 'driving' | 'cycling' | 'foot';

export type MapLayerType = 'default' | 'osm' | 'satellite';

export type SidebarMode = 'explore' | 'directions' | 'saved' | 'watch';

export type WatchShape = 'round' | 'square' | 'band';

export type WatchEcosystem = 'huawei' | 'amazfit' | 'xiaomi' | 'wearos';

export type WatchScreen = 'maneuver' | 'minimap' | 'trip';

export interface WatchSettings {
  shape: WatchShape;
  ecosystem: WatchEcosystem;
  screen: WatchScreen;
  aodMode: boolean;
  hapticEnabled: boolean;
  hapticDistanceMeters: 100 | 200 | 300;
  speedLimitKmh: number;
  keepScreenAwake: boolean;
  notificationsEnabled: boolean;
  showFloatingWatch: boolean;
  connectedDeviceName: string | null;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category?: string;
  source?: 'search' | 'pin' | 'gps' | 'saved' | 'poi';
}

export interface SavedPlace extends PlaceResult {
  label?: 'home' | 'work' | 'favorite';
  savedAt: number;
}

export interface RecentRoute {
  id: string;
  origin: PlaceResult;
  destination: PlaceResult;
  mode: TravelMode;
  distance: number;
  duration: number;
  timestamp: number;
}

export interface RouteStep {
  id: string;
  instruction: string;
  streetName: string;
  distance: number;
  duration: number;
  type: string;
  modifier?: string;
  exit?: number;
  location: LatLng;
  coordinates: LatLng[];
}

export interface RouteInfo {
  id: string;
  summary: string;
  distance: number; // meters
  duration: number; // seconds
  geometry: LatLng[];
  steps: RouteStep[];
  mode: TravelMode;
  avoidTolls?: boolean;
  isPrimary?: boolean;
}

export interface WaypointInput {
  id: string;
  place: PlaceResult | null;
  query: string;
}

export interface GpsPosition {
  lat: number;
  lng: number;
  accuracy: number;
  heading: number | null;
  speed: number | null; // m/s
  timestamp: number;
}

export interface NavigationSession {
  active: boolean;
  route: RouteInfo;
  origin: PlaceResult;
  destination: PlaceResult;
  trackingMode: 'simulation' | 'gps';
  paused: boolean;
  simSpeedMultiplier: 1 | 2 | 5;
  voiceEnabled: boolean;
  followUser: boolean;
  currentPosition: LatLng;
  currentHeading: number; // degrees 0-360
  currentSpeedKmh: number;
  currentStepIndex: number;
  distanceToNextTurn: number; // meters
  remainingDistance: number; // meters
  remainingDuration: number; // seconds
  progressFraction: number; // 0..1
  arrived: boolean;
}

export interface CategoryDef {
  id: string;
  label: string;
  osmQuery: string;
  nominatimQuery: string;
  color: string;
}
