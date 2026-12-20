import {
  Bookmark,
  Coffee,
  CornerUpRight,
  Cross,
  Download,
  Fuel,
  Home,
  Hotel,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Moon,
  ParkingSquare,
  Plus,
  Sun,
  Utensils,
  Wallet,
  Watch,
  WifiOff,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {CompanionShell, CompanionTab} from './components/CompanionShell';
import {MapView, MapViewHandle} from './components/MapView';
import {NavigationHud} from './components/NavigationHud';
import {OfflineMapsPanel} from './components/OfflineMapsPanel';
import {PlaceAutocomplete} from './components/PlaceAutocomplete';
import {PlaceDetailSheet} from './components/PlaceDetailSheet';
import {RoutePlannerPanel} from './components/RoutePlannerPanel';
import {SavedPanel} from './components/SavedPanel';
import {SmartwatchDisplay} from './components/SmartwatchDisplay';
import {WatchCompanionPanel} from './components/WatchCompanionPanel';
import {
  createOfflineRoutePack,
  deleteRegionTiles,
  downloadAndSyncRegion,
  DownloadProgress,
  loadOfflineRegions,
  loadOfflineRoutes,
  RegionPreset,
  saveOfflineRegions,
  saveOfflineRoutes,
} from './services/offlineMaps';
import {
  NEARBY_CATEGORIES,
  reverseGeocode,
  searchNearbyCategory,
} from './services/geocoding';
import {
  buildCumulativeDistances,
  computeBearing,
  computeRoutes,
  formatDistance,
  haversineDistance,
  interpolateAlongPolyline,
} from './services/routing';
import {speakGuidance, stopGuidance} from './services/speech';
import {
  clearRecentPlaces,
  loadRecentPlaces,
  loadRecentRoutes,
  loadSavedPlaces,
  loadTheme,
  loadWatchSettings,
  pushRecentPlace,
  pushRecentRoute,
  saveSavedPlaces,
  saveTheme,
  saveWatchSettings,
} from './services/storage';
import {
  acquireWakeLock,
  clearTurnNotification,
  getManeuverArrowGlyph,
  releaseWakeLock,
  sendTurnNotification,
  triggerHaptic,
} from './services/watchBridge';
import {
  CategoryDef,
  GpsPosition,
  LatLng,
  MapLayerType,
  NavigationSession,
  OfflineMapRegion,
  OfflineRoutePack,
  PlaceResult,
  RecentRoute,
  RouteInfo,
  SavedPlace,
  SidebarMode,
  TravelMode,
  WatchSettings,
  WatchShape,
  WaypointInput,
} from './types/navigation';

const CATEGORY_ICON_MAP: Record<string, typeof Fuel> = {
  fuel: Fuel,
  restaurant: Utensils,
  cafe: Coffee,
  hospital: Cross,
  hotel: Hotel,
  parking: ParkingSquare,
  atm: Wallet,
};

function createWaypointInput(id: string, place: PlaceResult | null = null): WaypointInput {
  return {
    id,
    place,
    query: place ? place.name : '',
  };
}

function mapStepDistancesToPolyline(route: RouteInfo, cumDistances: number[]): number[] {
  const stepDistances: number[] = [];
  let searchFrom = 0;
  for (const step of route.steps) {
    let bestIdx = searchFrom;
    let bestDist = Infinity;
    const limit = Math.min(route.geometry.length, searchFrom + 400);
    for (let i = searchFrom; i < limit; i++) {
      const d = haversineDistance(route.geometry[i], step.location);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
        if (d < 5) break;
      }
    }
    searchFrom = bestIdx;
    stepDistances.push(cumDistances[bestIdx] ?? 0);
  }
  return stepDistances;
}

export default function App() {
  const mapRef = useRef<MapViewHandle | null>(null);

  // Theme & Map Layer
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [layer, setLayer] = useState<MapLayerType>('default');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);

  // Watch Companion Settings & State
  const [watchSettings, setWatchSettings] = useState<WatchSettings>(() => loadWatchSettings());
  const [watchFullscreen, setWatchFullscreen] = useState(false);
  const [hapticFlash, setHapticFlash] = useState(false);
  const hapticTimerRef = useRef<number | null>(null);
  const lastHapticStepRef = useRef<number>(-1);

  // Offline Maps & Watch Auto-Sync
  const [offlineRegions, setOfflineRegions] = useState<OfflineMapRegion[]>(() =>
    loadOfflineRegions(),
  );
  const [offlineRoutes, setOfflineRoutes] = useState<OfflineRoutePack[]>(() =>
    loadOfflineRoutes(),
  );
  const [activeDownloadId, setActiveDownloadId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  // Navigation UI mode & G Navigation-style Companion Shell
  const [showCompanionHome, setShowCompanionHome] = useState(true);
  const [companionTab, setCompanionTab] = useState<CompanionTab>('home');
  const [returnToCompanion, setReturnToCompanion] = useState(false);
  const [currentAddress, setCurrentAddress] = useState(
    'Ketuk untuk mengambil lokasi GPS',
  );
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('explore');
  const [mapCenter, setMapCenter] = useState<LatLng>({lat: -6.2088, lng: 106.8456});

  // Search & Selected Place
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  // Nearby Categories / POIs
  const [activeCategory, setActiveCategory] = useState<CategoryDef | null>(null);
  const [poiResults, setPoiResults] = useState<PlaceResult[]>([]);
  const [poiLoading, setPoiLoading] = useState(false);

  // User GPS
  const [userLocation, setUserLocation] = useState<GpsPosition | null>(null);
  const [locating, setLocating] = useState(false);

  // Saved & Recent (localStorage)
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>(() => loadSavedPlaces());
  const [recentPlaces, setRecentPlaces] = useState<PlaceResult[]>(() => loadRecentPlaces());
  const [recentRoutes, setRecentRoutes] = useState<RecentRoute[]>(() => loadRecentRoutes());

  // Route Planning (default to motorcycle for G Navigation style)
  const [travelMode, setTravelMode] = useState<TravelMode>('motorcycle');
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [waypointInputs, setWaypointInputs] = useState<WaypointInput[]>([
    createWaypointInput('wp-origin'),
    createWaypointInput('wp-dest'),
  ]);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeRetryNonce, setRouteRetryNonce] = useState(0);

  // Active Turn-by-Turn Navigation
  const [navSession, setNavSession] = useState<NavigationSession | null>(null);
  const simProgressRef = useRef<number>(0);
  const simCumDistRef = useRef<number[]>([]);
  const simStepDistRef = useRef<number[]>([]);
  const lastSpokenStepRef = useRef<number>(-1);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateWatchSettings = useCallback((patch: Partial<WatchSettings>) => {
    setWatchSettings((prev) => {
      const next = {...prev, ...patch};
      saveWatchSettings(next);
      return next;
    });
  }, []);

  const fireWatchHaptic = useCallback(() => {
    setHapticFlash(true);
    if (hapticTimerRef.current) window.clearTimeout(hapticTimerRef.current);
    hapticTimerRef.current = window.setTimeout(() => setHapticFlash(false), 1400);
    if (watchSettings.hapticEnabled) {
      triggerHaptic([120, 60, 120]);
    }
  }, [watchSettings.hapticEnabled]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist saved places & offline packs
  useEffect(() => {
    saveSavedPlaces(savedPlaces);
  }, [savedPlaces]);

  useEffect(() => {
    saveOfflineRegions(offlineRegions);
  }, [offlineRegions]);

  useEffect(() => {
    saveOfflineRoutes(offlineRoutes);
  }, [offlineRoutes]);

  // Manage Screen Wake Lock during active navigation
  useEffect(() => {
    if (navSession?.active && watchSettings.keepScreenAwake) {
      acquireWakeLock();
    } else {
      releaseWakeLock();
    }
    return () => {
      releaseWakeLock();
    };
  }, [navSession?.active, watchSettings.keepScreenAwake]);

  // Cleanup geolocation watch, speech & timers on unmount
  useEffect(() => {
    return () => {
      stopGuidance();
      releaseWakeLock();
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (hapticTimerRef.current) window.clearTimeout(hapticTimerRef.current);
    };
  }, []);

  // Trigger watch haptic + mirrored notification when approaching next turn
  useEffect(() => {
    if (!navSession?.active || navSession.arrived) return;
    const nextStepIdx = navSession.currentStepIndex + 1;
    if (
      nextStepIdx < navSession.route.steps.length &&
      navSession.distanceToNextTurn > 0 &&
      navSession.distanceToNextTurn <= watchSettings.hapticDistanceMeters &&
      lastHapticStepRef.current !== nextStepIdx
    ) {
      lastHapticStepRef.current = nextStepIdx;
      fireWatchHaptic();
      const upcoming = navSession.route.steps[nextStepIdx];
      if (watchSettings.notificationsEnabled && upcoming) {
        const arrow = getManeuverArrowGlyph(upcoming.type, upcoming.modifier);
        void sendTurnNotification(
          `${arrow} ${formatDistance(navSession.distanceToNextTurn)} · ${upcoming.streetName || 'Belokan'}`,
          upcoming.instruction,
        );
      }
    }
  }, [
    navSession?.active,
    navSession?.arrived,
    navSession?.currentStepIndex,
    navSession?.distanceToNextTurn,
    navSession?.route.steps,
    watchSettings.hapticDistanceMeters,
    watchSettings.notificationsEnabled,
    fireWatchHaptic,
  ]);

  // Active waypoints extracted from inputs
  const activeWaypoints = useMemo(
    () => waypointInputs.map((w) => w.place).filter((p): p is PlaceResult => p !== null),
    [waypointInputs],
  );

  // Auto-compute route whenever all waypoint slots are filled (min 2), mode, or avoidTolls changes
  useEffect(() => {
    const allFilled = waypointInputs.length >= 2 && waypointInputs.every((w) => w.place !== null);
    if (!allFilled) {
      setRoutes([]);
      setRouteError(null);
      return;
    }
    const pts = waypointInputs.map((w) => w.place!) as PlaceResult[];
    const controller = new AbortController();
    let cancelled = false;

    const run = async () => {
      setRouteLoading(true);
      setRouteError(null);
      try {
        const result = await computeRoutes(pts, travelMode, controller.signal, {
          avoidTolls,
        });
        if (cancelled) return;
        setRoutes(result);
        setSelectedRouteIndex(0);
        if (result[0]) {
          mapRef.current?.fitRoute(result[0]);
          const nextRecent = pushRecentRoute({
            id: `rr-${Date.now()}`,
            origin: pts[0],
            destination: pts[pts.length - 1],
            mode: travelMode,
            distance: result[0].distance,
            duration: result[0].duration,
            timestamp: Date.now(),
          });
          setRecentRoutes(nextRecent);
        }
      } catch (err) {
        if (cancelled || (err as Error).name === 'AbortError') return;
        setRoutes([]);
        setRouteError((err as Error).message || 'Gagal menghitung rute.');
      } finally {
        if (!cancelled) setRouteLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [waypointInputs, travelMode, avoidTolls, routeRetryNonce]);

  // Get user's current position once
  const locateUser = useCallback(
    (flyToUser = true): Promise<PlaceResult | null> => {
      return new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          showToast('Browser ini tidak mendukung layanan GPS.');
          resolve(null);
          return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const {latitude, longitude, accuracy, heading, speed} = pos.coords;
            setUserLocation({
              lat: latitude,
              lng: longitude,
              accuracy,
              heading: heading ?? null,
              speed: speed ?? null,
              timestamp: pos.timestamp,
            });
            setLocating(false);
            if (flyToUser) {
              mapRef.current?.flyTo(latitude, longitude, 16);
            }
            const place: PlaceResult = {
              id: `gps-current`,
              name: 'Lokasi Saya',
              address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
              lat: latitude,
              lng: longitude,
              source: 'gps',
            };
            reverseGeocode(latitude, longitude)
              .then((rev) => setCurrentAddress(rev.address || rev.name))
              .catch(() =>
                setCurrentAddress(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`),
              );
            resolve(place);
          },
          (err) => {
            setLocating(false);
            if (err.code === err.PERMISSION_DENIED) {
              showToast('Izin lokasi ditolak. Aktifkan izin lokasi di browser Anda.');
            } else {
              showToast('Tidak dapat memperoleh posisi GPS saat ini.');
            }
            resolve(null);
          },
          {enableHighAccuracy: true, timeout: 10000, maximumAge: 15000},
        );
      });
    },
    [showToast],
  );

  const handleSelectPlace = useCallback((place: PlaceResult, fly = true) => {
    setSelectedPlace(place);
    setSearchQuery(place.name);
    setRoutes([]);
    setSidebarMode('explore');
    const nextRecent = pushRecentPlace(place);
    setRecentPlaces(nextRecent);
    if (fly) {
      mapRef.current?.flyTo(place.lat, place.lng, 16);
    }
  }, []);

  const handleMapClick = useCallback(
    async (lat: number, lng: number) => {
      if (sidebarMode === 'directions') {
        const emptyIdx = waypointInputs.findIndex((w) => w.place === null);
        if (emptyIdx >= 0) {
          const tempPlace: PlaceResult = {
            id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
            name: 'Memuat alamat...',
            address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            lat,
            lng,
            source: 'pin',
          };
          setWaypointInputs((prev) =>
            prev.map((w, i) => (i === emptyIdx ? {...w, place: tempPlace, query: tempPlace.name} : w)),
          );
          const resolved = await reverseGeocode(lat, lng);
          setWaypointInputs((prev) =>
            prev.map((w, i) => (i === emptyIdx ? {...w, place: resolved, query: resolved.name} : w)),
          );
          return;
        }
      }

      setLayerMenuOpen(false);
      setPinLoading(true);
      const loadingPin: PlaceResult = {
        id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
        name: 'Memuat alamat...',
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
        source: 'pin',
      };
      setSelectedPlace(loadingPin);
      setRoutes([]);
      const resolved = await reverseGeocode(lat, lng);
      setSelectedPlace(resolved);
      setPinLoading(false);
    },
    [sidebarMode, waypointInputs],
  );

  const handleToggleCategory = useCallback(
    async (cat: CategoryDef) => {
      if (activeCategory?.id === cat.id) {
        setActiveCategory(null);
        setPoiResults([]);
        return;
      }
      setActiveCategory(cat);
      setPoiLoading(true);
      setSelectedPlace(null);
      try {
        const center = mapRef.current?.getCenter() ?? mapCenter;
        const items = await searchNearbyCategory(cat, center, 4000);
        setPoiResults(items);
        if (items.length === 0) {
          showToast(`Tidak ada ${cat.label} ditemukan di area peta ini.`);
        } else {
          mapRef.current?.fitPoints(items);
        }
      } catch {
        showToast('Gagal memuat tempat di sekitar. Coba lagi.');
        setPoiResults([]);
      } finally {
        setPoiLoading(false);
      }
    },
    [activeCategory, mapCenter, showToast],
  );

  const handleDirectionsTo = useCallback(
    (dest: PlaceResult) => {
      setSelectedPlace(null);
      setActiveCategory(null);
      setPoiResults([]);
      setSidebarMode('directions');

      const existingOrigin =
        userLocation !== null
          ? {
              id: 'gps-current',
              name: 'Lokasi Saya',
              address: `${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)}`,
              lat: userLocation.lat,
              lng: userLocation.lng,
              source: 'gps' as const,
            }
          : waypointInputs[0]?.place ?? null;

      setWaypointInputs([
        createWaypointInput('wp-origin', existingOrigin),
        createWaypointInput('wp-dest', dest),
      ]);
    },
    [userLocation, waypointInputs],
  );

  const handleSetAsOrigin = useCallback((origin: PlaceResult) => {
    setSelectedPlace(null);
    setActiveCategory(null);
    setPoiResults([]);
    setSidebarMode('directions');
    setWaypointInputs((prev) => {
      const dest = prev[prev.length - 1]?.place ?? null;
      return [
        createWaypointInput('wp-origin', origin),
        createWaypointInput('wp-dest', dest),
      ];
    });
  }, []);

  const handleSavePlace = useCallback(
    (place: PlaceResult, label: 'home' | 'work' | 'favorite') => {
      setSavedPlaces((prev) => {
        const filtered =
          label === 'home' || label === 'work'
            ? prev.filter((p) => p.label !== label && p.id !== place.id)
            : prev.filter((p) => p.id !== place.id);
        return [{...place, label, savedAt: Date.now()}, ...filtered];
      });
      showToast(
        label === 'home'
          ? 'Disimpan sebagai Rumah'
          : label === 'work'
            ? 'Disimpan sebagai Kantor'
            : 'Disimpan ke Favorit',
      );
    },
    [showToast],
  );

  const handleRemoveSaved = useCallback(
    (id: string) => {
      setSavedPlaces((prev) => prev.filter((p) => p.id !== id));
      showToast('Lokasi dihapus dari tersimpan');
    },
    [showToast],
  );

  const selectedSavedEntry = useMemo(() => {
    if (!selectedPlace) return undefined;
    return savedPlaces.find(
      (p) =>
        p.id === selectedPlace.id ||
        (Math.abs(p.lat - selectedPlace.lat) < 0.0001 &&
          Math.abs(p.lng - selectedPlace.lng) < 0.0001),
    );
  }, [savedPlaces, selectedPlace]);

  const handleUpdateInputText = (id: string, text: string) => {
    setWaypointInputs((prev) =>
      prev.map((w) => (w.id === id ? {...w, query: text, place: text ? w.place : null} : w)),
    );
  };

  const handleSelectInputPlace = (id: string, place: PlaceResult) => {
    setWaypointInputs((prev) =>
      prev.map((w) => (w.id === id ? {...w, place, query: place.name} : w)),
    );
    setRecentPlaces(pushRecentPlace(place));
  };

  const handleClearInput = (id: string) => {
    setWaypointInputs((prev) =>
      prev.map((w) => (w.id === id ? {...w, place: null, query: ''} : w)),
    );
  };

  const handleUseCurrentLocationForInput = async (id: string) => {
    const gpsPlace = await locateUser(false);
    if (!gpsPlace) return;
    setWaypointInputs((prev) =>
      prev.map((w) => (w.id === id ? {...w, place: gpsPlace, query: gpsPlace.name} : w)),
    );
  };

  const handleAddStop = () => {
    setWaypointInputs((prev) => {
      if (prev.length >= 5) return prev;
      const newStop = createWaypointInput(`wp-stop-${Date.now()}`);
      return [...prev.slice(0, prev.length - 1), newStop, prev[prev.length - 1]];
    });
  };

  const handleRemoveStop = (id: string) => {
    setWaypointInputs((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSwapEndpoints = () => {
    setWaypointInputs((prev) => {
      if (prev.length !== 2) return prev;
      return [
        {...prev[1], id: 'wp-origin'},
        {...prev[0], id: 'wp-dest'},
      ];
    });
  };

  const handleStartNavigation = useCallback(
    (trackingMode: 'simulation' | 'gps') => {
      const route = routes[selectedRouteIndex];
      if (!route || activeWaypoints.length < 2) return;

      const cumDistances = buildCumulativeDistances(route.geometry);
      const stepDistances = mapStepDistancesToPolyline(route, cumDistances);
      simCumDistRef.current = cumDistances;
      simStepDistRef.current = stepDistances;
      simProgressRef.current = 0;
      lastSpokenStepRef.current = 0;
      lastHapticStepRef.current = -1;

      const startPos = route.geometry[0];
      const nextPos = route.geometry[1] ?? startPos;
      const initialHeading = computeBearing(startPos, nextPos);
      const initialStepDist = stepDistances[1] ?? route.distance;

      const simBaseKmh =
        travelMode === 'foot'
          ? 5
          : travelMode === 'cycling'
            ? 18
            : travelMode === 'motorcycle'
              ? 48
              : 54;

      const session: NavigationSession = {
        active: true,
        route,
        origin: activeWaypoints[0],
        destination: activeWaypoints[activeWaypoints.length - 1],
        trackingMode,
        paused: false,
        simSpeedMultiplier: 1,
        voiceEnabled: true,
        followUser: true,
        currentPosition: startPos,
        currentHeading: initialHeading,
        currentSpeedKmh: trackingMode === 'simulation' ? simBaseKmh : 0,
        currentStepIndex: 0,
        distanceToNextTurn: initialStepDist,
        remainingDistance: route.distance,
        remainingDuration: route.duration,
        progressFraction: 0,
        arrived: false,
      };

      setNavSession(session);
      setActiveCategory(null);
      setPoiResults([]);
      setSelectedPlace(null);

      const firstStep = route.steps[0];
      if (firstStep) {
        speakGuidance(firstStep.instruction, true);
      }
      fireWatchHaptic();
      mapRef.current?.flyTo(startPos.lat, startPos.lng, 17);

      if (trackingMode === 'gps') {
        if (!('geolocation' in navigator)) {
          showToast('GPS tidak tersedia di perangkat ini. Beralih ke simulasi.');
          setNavSession((prev) => (prev ? {...prev, trackingMode: 'simulation'} : null));
          return;
        }
        if (gpsWatchIdRef.current !== null) {
          navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        }
        gpsWatchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            const current: LatLng = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            };
            const speedKmh =
              pos.coords.speed && pos.coords.speed > 0
                ? pos.coords.speed * 3.6
                : 0;

            setNavSession((prev) => {
              if (!prev || !prev.active) return prev;
              let closestStepIdx = prev.currentStepIndex;
              let minDist = Infinity;
              for (let i = prev.currentStepIndex; i < prev.route.steps.length; i++) {
                const d = haversineDistance(current, prev.route.steps[i].location);
                if (d < minDist) {
                  minDist = d;
                  closestStepIdx = i;
                }
              }
              const destDist = haversineDistance(current, prev.destination);
              const arrived = destDist < 25;
              const nextStepLoc =
                prev.route.steps[closestStepIdx + 1]?.location ?? prev.destination;
              const distToNext = haversineDistance(current, nextStepLoc);
              const heading =
                pos.coords.heading !== null && !Number.isNaN(pos.coords.heading)
                  ? pos.coords.heading
                  : computeBearing(prev.currentPosition, current);

              if (closestStepIdx !== lastSpokenStepRef.current) {
                lastSpokenStepRef.current = closestStepIdx;
                const step = prev.route.steps[closestStepIdx];
                if (step) speakGuidance(step.instruction, prev.voiceEnabled);
              }
              if (arrived && !prev.arrived) {
                speakGuidance('Anda telah tiba di tujuan.', prev.voiceEnabled);
                triggerHaptic([200, 100, 200, 100, 300]);
                void sendTurnNotification('⚑ Tiba di tujuan', prev.destination.name);
              }

              const totalDist = Math.max(prev.route.distance, 1);
              const remDist = Math.max(0, destDist);
              const ratio = Math.min(1, Math.max(0, 1 - remDist / totalDist));

              return {
                ...prev,
                currentPosition: current,
                currentHeading: heading,
                currentSpeedKmh: speedKmh,
                currentStepIndex: arrived
                  ? prev.route.steps.length - 1
                  : closestStepIdx,
                distanceToNextTurn: arrived ? 0 : distToNext,
                remainingDistance: remDist,
                remainingDuration: prev.route.duration * (1 - ratio),
                progressFraction: ratio,
                arrived,
              };
            });
          },
          () => {
            showToast('Sinyal GPS terputus. Anda bisa memakai mode Simulasi.');
          },
          {enableHighAccuracy: true, maximumAge: 2000, timeout: 10000},
        );
      }
    },
    [routes, selectedRouteIndex, activeWaypoints, travelMode, fireWatchHaptic, showToast],
  );

  // Simulation loop along actual OSRM geometry
  useEffect(() => {
    if (
      !navSession?.active ||
      navSession.trackingMode !== 'simulation' ||
      navSession.paused ||
      navSession.arrived
    ) {
      return;
    }

    let frameId = 0;
    let lastTime = performance.now();
    const cumDistances = simCumDistRef.current;
    const stepDistances = simStepDistRef.current;
    const totalLength = cumDistances[cumDistances.length - 1] || navSession.route.distance || 1;
    const baseSpeedMps =
      navSession.route.mode === 'foot'
        ? 1.5
        : navSession.route.mode === 'cycling'
          ? 5.2
          : navSession.route.mode === 'motorcycle'
            ? 13.5 // ~49 km/h
            : 15; // ~54 km/h

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const advance = baseSpeedMps * navSession.simSpeedMultiplier * dtSec;
      const nextDist = Math.min(totalLength, simProgressRef.current + advance);
      simProgressRef.current = nextDist;

      const {position, heading} = interpolateAlongPolyline(
        navSession.route.geometry,
        cumDistances,
        nextDist,
      );

      let stepIdx = 0;
      for (let i = stepDistances.length - 1; i >= 0; i--) {
        if (nextDist >= stepDistances[i] - 8) {
          stepIdx = i;
          break;
        }
      }

      const nextTurnDist =
        stepIdx + 1 < stepDistances.length
          ? Math.max(0, stepDistances[stepIdx + 1] - nextDist)
          : Math.max(0, totalLength - nextDist);

      const remainingDist = Math.max(0, totalLength - nextDist);
      const progress = Math.min(1, nextDist / totalLength);
      const remainingDur = navSession.route.duration * (1 - progress);
      const arrived = nextDist >= totalLength - 2;

      if (stepIdx !== lastSpokenStepRef.current) {
        lastSpokenStepRef.current = stepIdx;
        const step = navSession.route.steps[stepIdx];
        if (step) {
          speakGuidance(step.instruction, navSession.voiceEnabled);
        }
      }

      if (arrived) {
        triggerHaptic([200, 100, 200]);
      }

      setNavSession((prev) => {
        if (!prev || !prev.active) return prev;
        return {
          ...prev,
          currentPosition: position,
          currentHeading: heading,
          currentSpeedKmh: arrived
            ? 0
            : baseSpeedMps * 3.6 + (prev.simSpeedMultiplier === 5 ? 16 : 0),
          currentStepIndex: arrived ? prev.route.steps.length - 1 : stepIdx,
          distanceToNextTurn: arrived ? 0 : nextTurnDist,
          remainingDistance: remainingDist,
          remainingDuration: remainingDur,
          progressFraction: progress,
          arrived,
        };
      });

      if (!arrived) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [
    navSession?.active,
    navSession?.trackingMode,
    navSession?.paused,
    navSession?.arrived,
    navSession?.simSpeedMultiplier,
    navSession?.voiceEnabled,
    navSession?.route,
  ]);

  const jumpToSimStep = (delta: number) => {
    setNavSession((prev) => {
      if (!prev || prev.trackingMode !== 'simulation') return prev;
      const stepDistances = simStepDistRef.current;
      const cumDistances = simCumDistRef.current;
      const targetIdx = Math.max(
        0,
        Math.min(prev.route.steps.length - 1, prev.currentStepIndex + delta),
      );
      const targetDist = stepDistances[targetIdx] ?? 0;
      simProgressRef.current = targetDist;
      const total = cumDistances[cumDistances.length - 1] || prev.route.distance || 1;
      const {position, heading} = interpolateAlongPolyline(
        prev.route.geometry,
        cumDistances,
        targetDist,
      );
      const arrived = targetIdx === prev.route.steps.length - 1;
      const nextTurnDist =
        targetIdx + 1 < stepDistances.length
          ? Math.max(0, stepDistances[targetIdx + 1] - targetDist)
          : 0;
      lastSpokenStepRef.current = targetIdx;
      lastHapticStepRef.current = -1;
      speakGuidance(prev.route.steps[targetIdx]?.instruction ?? '', prev.voiceEnabled);

      return {
        ...prev,
        currentPosition: position,
        currentHeading: heading,
        currentStepIndex: targetIdx,
        distanceToNextTurn: nextTurnDist,
        remainingDistance: Math.max(0, total - targetDist),
        remainingDuration: prev.route.duration * (1 - targetDist / total),
        progressFraction: targetDist / total,
        arrived,
      };
    });
  };

  const handleEndNavigation = () => {
    stopGuidance();
    releaseWakeLock();
    void clearTurnNotification();
    setWatchFullscreen(false);
    if (gpsWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    const route = navSession?.route;
    setNavSession(null);
    if (route) {
      mapRef.current?.fitRoute(route);
    }
  };

  const handleRestoreRoute = (rt: RecentRoute) => {
    setTravelMode(rt.mode);
    setWaypointInputs([
      createWaypointInput('wp-origin', rt.origin),
      createWaypointInput('wp-dest', rt.destination),
    ]);
    setSidebarMode('directions');
  };

  // Offline Map Download & Auto-Sync to Watch
  const handleDownloadPreset = useCallback(
    async (preset: RegionPreset) => {
      if (activeDownloadId) return;
      const controller = new AbortController();
      downloadAbortRef.current = controller;
      setActiveDownloadId(preset.id);
      setDownloadProgress({
        phase: 'downloading',
        percent: 2,
        completedTiles: 0,
        totalTiles: 42,
        downloadedBytes: 0,
      });

      try {
        const installed = await downloadAndSyncRegion(
          preset,
          (progress) => setDownloadProgress(progress),
          controller.signal,
        );
        setOfflineRegions((prev) => [
          installed,
          ...prev.filter((r) => r.id !== installed.id),
        ]);
        fireWatchHaptic();
        showToast(`${installed.name} terunduh dan langsung terpasang di jam.`);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          showToast('Gagal mengunduh peta luring. Coba lagi.');
        } else {
          showToast('Unduhan peta dibatalkan.');
        }
      } finally {
        setActiveDownloadId(null);
        setDownloadProgress(null);
        downloadAbortRef.current = null;
      }
    },
    [activeDownloadId, fireWatchHaptic, showToast],
  );

  const handleCancelDownload = useCallback(() => {
    downloadAbortRef.current?.abort();
  }, []);

  const handleDeleteRegion = useCallback(
    async (region: OfflineMapRegion) => {
      await deleteRegionTiles(region);
      setOfflineRegions((prev) => prev.filter((r) => r.id !== region.id));
      showToast(`Peta ${region.name} dihapus dari HP dan jam.`);
    },
    [showToast],
  );

  const handleSaveRouteOffline = useCallback(
    (route: RouteInfo) => {
      if (activeWaypoints.length < 2) return;
      const origin = activeWaypoints[0];
      const dest = activeWaypoints[activeWaypoints.length - 1];
      const pack = createOfflineRoutePack(route, origin, dest);
      setOfflineRoutes((prev) => [
        pack,
        ...prev.filter((p) => p.name !== pack.name),
      ]);
      fireWatchHaptic();
      showToast('Rute tersimpan dan terpasang di menu Luring jam.');
    },
    [activeWaypoints, fireWatchHaptic, showToast],
  );

  const handleDeleteOfflineRoute = useCallback(
    (id: string) => {
      setOfflineRoutes((prev) => prev.filter((p) => p.id !== id));
      showToast('Rute luring dihapus dari jam.');
    },
    [showToast],
  );

  const handleStartOfflineRoute = useCallback(
    (pack: OfflineRoutePack) => {
      const route = pack.route;
      const cumDistances = buildCumulativeDistances(route.geometry);
      const stepDistances = mapStepDistancesToPolyline(route, cumDistances);
      simCumDistRef.current = cumDistances;
      simStepDistRef.current = stepDistances;
      simProgressRef.current = 0;
      lastSpokenStepRef.current = 0;
      lastHapticStepRef.current = -1;

      const startPos = route.geometry[0];
      const nextPos = route.geometry[1] ?? startPos;
      const initialHeading = computeBearing(startPos, nextPos);
      const initialStepDist = stepDistances[1] ?? route.distance;

      setNavSession({
        active: true,
        route,
        origin: pack.origin,
        destination: pack.destination,
        trackingMode: 'simulation',
        isOfflineStandalone: true,
        phoneDisconnected: true,
        offlineRegionName: pack.destination.name,
        paused: false,
        simSpeedMultiplier: 1,
        voiceEnabled: true,
        followUser: true,
        currentPosition: startPos,
        currentHeading: initialHeading,
        currentSpeedKmh:
          route.mode === 'foot' ? 5 : route.mode === 'cycling' ? 18 : 48,
        currentStepIndex: 0,
        distanceToNextTurn: initialStepDist,
        remainingDistance: route.distance,
        remainingDuration: route.duration,
        progressFraction: 0,
        arrived: false,
      });

      setWatchSettings((prev) => {
        const nextScreen = prev.screen === 'offline' ? 'hud' : prev.screen;
        const next = {...prev, screen: nextScreen, showFloatingWatch: true};
        saveWatchSettings(next);
        return next;
      });
      setWatchFullscreen(true);
      setActiveCategory(null);
      setPoiResults([]);
      setSelectedPlace(null);
      fireWatchHaptic();
      mapRef.current?.flyTo(startPos.lat, startPos.lng, 16);
      showToast('Navigasi luring mandiri dimulai di jam (tanpa HP).');
    },
    [fireWatchHaptic, showToast],
  );

  const handleStartOfflineRegionPreview = useCallback(
    (region: OfflineMapRegion) => {
      setWatchFullscreen(false);
      setSidebarMode('explore');
      mapRef.current?.flyTo(region.center.lat, region.center.lng, 13);
      showToast(`Membuka peta luring ${region.name}. Simpan rute untuk navigasi mandiri.`);
    },
    [showToast],
  );

  const handleTogglePhoneDisconnect = useCallback(() => {
    setNavSession((prev) => {
      if (!prev) return null;
      const next = !prev.phoneDisconnected;
      showToast(
        next
          ? 'HP terputus — jam melanjutkan navigasi secara mandiri.'
          : 'Tersambung kembali ke HP.',
      );
      return {...prev, phoneDisconnected: next, isOfflineStandalone: next || prev.isOfflineStandalone};
    });
  }, [showToast]);

  const isNavActive = Boolean(navSession?.active);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 select-none">
      {/* Full-Viewport Interactive Map */}
      <MapView
        ref={mapRef}
        theme={theme}
        layer={layer}
        selectedPlace={selectedPlace}
        poiResults={poiResults}
        poiColor={activeCategory?.color}
        routes={routes}
        selectedRouteIndex={selectedRouteIndex}
        waypoints={activeWaypoints}
        userLocation={userLocation}
        navigation={navSession}
        onMapClick={handleMapClick}
        onSelectRoute={setSelectedRouteIndex}
        onSelectPoi={(poi) => handleSelectPlace(poi, true)}
        onUserPanDuringNav={() =>
          setNavSession((prev) => (prev ? {...prev, followUser: false} : null))
        }
        onCenterChange={setMapCenter}
      />

      {/* Active Turn-by-Turn Navigation HUD */}
      {isNavActive && navSession && (
        <>
          {navSession.phoneDisconnected && !watchFullscreen ? (
            <div className="fixed inset-0 z-25 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
              <div className="max-w-xs w-full rounded-2xl bg-slate-900 border border-white/10 p-5 text-center text-white shadow-2xl">
                <WifiOff className="w-8 h-8 mx-auto text-amber-400 mb-2.5" />
                <div className="text-sm font-bold">
                  Mode Luring Mandiri di Jam
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  HP tidak lagi terhubung. Jam terus menjalankan panduan belokan secara independen dari peta yang terpasang.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setWatchFullscreen(true)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Buka Layar Jam Penuh
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePhoneDisconnect}
                    className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Sambungkan Kembali HP
                  </button>
                  <button
                    type="button"
                    onClick={handleEndNavigation}
                    className="w-full py-2 rounded-xl text-rose-400 hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                  >
                    Akhiri Navigasi
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <NavigationHud
              session={navSession}
              speedLimitKmh={watchSettings.speedLimitKmh}
              showFloatingWatch={watchSettings.showFloatingWatch}
              onToggleFloatingWatch={() =>
                updateWatchSettings({showFloatingWatch: !watchSettings.showFloatingWatch})
              }
              onOpenWatchFullscreen={() => setWatchFullscreen(true)}
              onToggleVoice={() => {
                setNavSession((prev) => {
                  if (!prev) return null;
                  const next = !prev.voiceEnabled;
                  if (!next) stopGuidance();
                  return {...prev, voiceEnabled: next};
                });
              }}
              onTogglePause={() =>
                setNavSession((prev) => (prev ? {...prev, paused: !prev.paused} : null))
              }
              onCycleSimSpeed={() =>
                setNavSession((prev) => {
                  if (!prev) return null;
                  const next: 1 | 2 | 5 =
                    prev.simSpeedMultiplier === 1
                      ? 2
                      : prev.simSpeedMultiplier === 2
                        ? 5
                        : 1;
                  return {...prev, simSpeedMultiplier: next};
                })
              }
              onPrevStep={() => jumpToSimStep(-1)}
              onNextStep={() => jumpToSimStep(1)}
              onRecenter={() =>
                setNavSession((prev) => (prev ? {...prev, followUser: true} : null))
              }
              onOverviewRoute={() => {
                setNavSession((prev) => (prev ? {...prev, followUser: false} : null));
                mapRef.current?.fitRoute(navSession.route);
              }}
              onEndNavigation={handleEndNavigation}
            />
          )}

          {/* Floating Live Smartwatch Companion (Desktop bottom-right) */}
          {watchSettings.showFloatingWatch && !watchFullscreen && (
            <div className="hidden sm:block fixed bottom-6 right-5 z-30 p-3 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-2xl">
              <SmartwatchDisplay
                settings={watchSettings}
                session={navSession}
                offlineRegions={offlineRegions}
                offlineRoutes={offlineRoutes}
                hapticFlash={hapticFlash}
                scale="compact"
                onChangeScreen={(screen) => updateWatchSettings({screen})}
                onStartOfflineRoute={handleStartOfflineRoute}
                onStartOfflineRegionPreview={handleStartOfflineRegionPreview}
                onTogglePhoneDisconnect={handleTogglePhoneDisconnect}
                onToggleVoice={() => {
                  setNavSession((prev) => {
                    if (!prev) return null;
                    const next = !prev.voiceEnabled;
                    if (!next) stopGuidance();
                    return {...prev, voiceEnabled: next};
                  });
                }}
                onTogglePause={() =>
                  setNavSession((prev) => (prev ? {...prev, paused: !prev.paused} : null))
                }
                onEndNavigation={handleEndNavigation}
                onOpenFullscreen={() => setWatchFullscreen(true)}
                onClose={() => updateWatchSettings({showFloatingWatch: false})}
              />
            </div>
          )}
        </>
      )}

      {/* Explore Mode: Floating Search Bar & Category Strip */}
      {!isNavActive && sidebarMode === 'explore' && (
        <>
          <div className="fixed top-3 left-3 right-3 sm:left-4 sm:right-auto sm:w-[416px] z-20 flex flex-col gap-2.5 pointer-events-none">
            {/* Search Box */}
            <div className="pointer-events-auto flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-lg shadow-slate-900/10 dark:shadow-black/40 border border-slate-200/80 dark:border-slate-700/80 px-1.5 py-1">
              <button
                type="button"
                onClick={() => {
                  setReturnToCompanion(false);
                  setShowCompanionHome(true);
                }}
                title="Kembali ke Beranda"
                aria-label="Kembali ke Beranda"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Home className="w-4 h-4" />
              </button>
              <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />
              <div className="flex-1 min-w-0">
                <PlaceAutocomplete
                  value={searchQuery}
                  placeholder="Cari tempat atau alamat..."
                  biasCenter={mapCenter}
                  onChangeText={setSearchQuery}
                  onSelectPlace={(p) => handleSelectPlace(p, true)}
                  onClear={() => setSelectedPlace(null)}
                  recentSuggestions={recentPlaces}
                />
              </div>
              <button
                type="button"
                onClick={() => setSidebarMode('directions')}
                title="Rute & Petunjuk Arah"
                aria-label="Buka perencana rute"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer shrink-0"
              >
                <CornerUpRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarMode('offline')}
                title="Unduh Peta Luring & Sinkron Jam"
                aria-label="Buka peta luring"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarMode('watch')}
                title="Pendamping Smartwatch"
                aria-label="Buka pendamping smartwatch"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer shrink-0"
              >
                <Watch className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarMode('saved')}
                title="Lokasi Tersimpan"
                aria-label="Buka lokasi tersimpan"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            {/* Category Quick Search Strip */}
            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible">
              {NEARBY_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICON_MAP[cat.id] ?? MapPin;
                const active = activeCategory?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Nearby Category Results List (Desktop inline) */}
            {activeCategory && !selectedPlace && (
              <div className="hidden sm:block pointer-events-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden max-h-[55dvh]">
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {activeCategory.label} di sekitar ({poiResults.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory(null);
                      setPoiResults([]);
                    }}
                    aria-label="Tutup hasil kategori"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {poiLoading ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Mencari {activeCategory.label}...</span>
                  </div>
                ) : poiResults.length === 0 ? (
                  <div className="py-6 px-4 text-xs text-slate-500 text-center">
                    Tidak ada hasil ditemukan di area ini. Geser peta lalu coba lagi.
                  </div>
                ) : (
                  <div className="overflow-y-auto nav-scroll divide-y divide-slate-100 dark:divide-slate-800 max-h-[44dvh]">
                    {poiResults.map((poi) => {
                      const refPt = userLocation
                        ? {lat: userLocation.lat, lng: userLocation.lng}
                        : mapCenter;
                      const dist = haversineDistance(refPt, {lat: poi.lat, lng: poi.lng});
                      return (
                        <button
                          key={poi.id}
                          type="button"
                          onClick={() => handleSelectPlace(poi, true)}
                          className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {poi.name}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                              {formatDistance(dist)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {poi.address}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Desktop Place Detail Card */}
            {selectedPlace && (
              <div className="hidden sm:block pointer-events-auto">
                <PlaceDetailSheet
                  place={selectedPlace}
                  isSaved={Boolean(selectedSavedEntry)}
                  savedLabel={selectedSavedEntry?.label}
                  onClose={() => setSelectedPlace(null)}
                  onDirectionsTo={handleDirectionsTo}
                  onSetAsOrigin={handleSetAsOrigin}
                  onSavePlace={handleSavePlace}
                  onRemoveSaved={(id) =>
                    handleRemoveSaved(selectedSavedEntry?.id ?? id)
                  }
                />
              </div>
            )}
          </div>

          {/* Mobile Place Detail Bottom Sheet */}
          {selectedPlace && (
            <div className="sm:hidden fixed bottom-3 left-3 right-3 z-25">
              <PlaceDetailSheet
                place={selectedPlace}
                isSaved={Boolean(selectedSavedEntry)}
                savedLabel={selectedSavedEntry?.label}
                onClose={() => setSelectedPlace(null)}
                onDirectionsTo={handleDirectionsTo}
                onSetAsOrigin={handleSetAsOrigin}
                onSavePlace={handleSavePlace}
                onRemoveSaved={(id) =>
                  handleRemoveSaved(selectedSavedEntry?.id ?? id)
                }
              />
            </div>
          )}

          {pinLoading && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow-lg">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Memuat nama lokasi...</span>
            </div>
          )}

          {/* Standby Watch & Offline Maps Quick-Launch Strip on Desktop bottom-left */}
          {!selectedPlace && !activeCategory && (
            <div className="hidden sm:flex fixed bottom-5 left-4 z-20 items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarMode('watch')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-950/92 text-white border border-white/10 shadow-xl hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Watch className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold leading-tight">Mode Jam</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {offlineRegions.length} peta · Menu Luring
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSidebarMode('offline')}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700/80 shadow-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <div className="text-left">
                  <div className="text-xs font-bold leading-tight">Unduh Peta</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Sinkron otomatis ke jam
                  </div>
                </div>
              </button>
            </div>
          )}
        </>
      )}

      {/* Directions Panel */}
      {!isNavActive && sidebarMode === 'directions' && (
        <aside className="fixed z-25 left-0 right-0 bottom-0 h-[58dvh] rounded-t-3xl sm:h-auto sm:top-3 sm:bottom-3 sm:left-3 sm:right-auto sm:w-[410px] sm:rounded-2xl overflow-hidden shadow-2xl shadow-slate-900/18 dark:shadow-black/50 border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
          <RoutePlannerPanel
            mode={travelMode}
            onModeChange={setTravelMode}
            avoidTolls={avoidTolls}
            onToggleAvoidTolls={() => setAvoidTolls((prev) => !prev)}
            waypointInputs={waypointInputs}
            onUpdateInputText={handleUpdateInputText}
            onSelectInputPlace={handleSelectInputPlace}
            onClearInput={handleClearInput}
            onUseCurrentLocation={handleUseCurrentLocationForInput}
            onAddStop={handleAddStop}
            onRemoveStop={handleRemoveStop}
            onSwapEndpoints={handleSwapEndpoints}
            routes={routes}
            selectedRouteIndex={selectedRouteIndex}
            onSelectRoute={setSelectedRouteIndex}
            loading={routeLoading}
            error={routeError}
            onRetry={() => setRouteRetryNonce((n) => n + 1)}
            onStartNavigation={handleStartNavigation}
            onSaveRouteOffline={handleSaveRouteOffline}
            onFocusStep={(loc) => mapRef.current?.flyTo(loc.lat, loc.lng, 17)}
            onBack={() => {
              setSidebarMode('explore');
              setRoutes([]);
              setWaypointInputs([
                createWaypointInput('wp-origin'),
                createWaypointInput('wp-dest'),
              ]);
            }}
            biasCenter={mapCenter}
            recentPlaces={recentPlaces}
          />
        </aside>
      )}

      {/* Offline Maps Download & Watch Auto-Sync Panel */}
      {!isNavActive && sidebarMode === 'offline' && (
        <aside className="fixed z-25 left-0 right-0 bottom-0 h-[72dvh] rounded-t-3xl sm:h-auto sm:top-3 sm:bottom-3 sm:left-3 sm:right-auto sm:w-[410px] sm:rounded-2xl overflow-hidden shadow-2xl shadow-slate-900/18 dark:shadow-black/50 border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
          <OfflineMapsPanel
            ecosystem={watchSettings.ecosystem}
            connectedDeviceName={watchSettings.connectedDeviceName}
            watchModel={watchSettings.watchModel}
            mapCenter={mapCenter}
            installedRegions={offlineRegions}
            offlineRoutes={offlineRoutes}
            activeDownloadId={activeDownloadId}
            downloadProgress={downloadProgress}
            onDownloadPreset={handleDownloadPreset}
            onCancelDownload={handleCancelDownload}
            onDeleteRegion={handleDeleteRegion}
            onFocusRegion={(region) => {
              mapRef.current?.flyTo(region.center.lat, region.center.lng, 13);
              setSidebarMode('explore');
            }}
            onPreviewCenter={(center) => {
              mapRef.current?.flyTo(center.lat, center.lng, 12);
            }}
            onOpenWatchOfflineMenu={() => {
              updateWatchSettings({screen: 'offline'});
              setSidebarMode('watch');
            }}
            onStartOfflineRoute={handleStartOfflineRoute}
            onDeleteOfflineRoute={handleDeleteOfflineRoute}
            onToast={showToast}
            onBack={() => {
              if (returnToCompanion) {
                setReturnToCompanion(false);
                setSidebarMode('explore');
                setShowCompanionHome(true);
              } else {
                setSidebarMode('explore');
              }
            }}
          />
        </aside>
      )}

      {/* Watch Companion Settings & Live Preview Panel */}
      {!isNavActive && sidebarMode === 'watch' && (
        <aside className="fixed z-25 left-0 right-0 bottom-0 h-[72dvh] rounded-t-3xl sm:h-auto sm:top-3 sm:bottom-3 sm:left-3 sm:right-auto sm:w-[400px] sm:rounded-2xl overflow-hidden shadow-2xl shadow-slate-900/18 dark:shadow-black/50 border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
          <WatchCompanionPanel
            settings={watchSettings}
            session={navSession}
            offlineRegions={offlineRegions}
            offlineRoutes={offlineRoutes}
            hapticFlash={hapticFlash}
            onUpdateSettings={updateWatchSettings}
            onTestAlert={fireWatchHaptic}
            onOpenFullscreen={() => setWatchFullscreen(true)}
            onOpenOfflineMaps={() => setSidebarMode('offline')}
            onStartOfflineRoute={handleStartOfflineRoute}
            onToast={showToast}
            onBack={() => {
              if (returnToCompanion) {
                setReturnToCompanion(false);
                setSidebarMode('explore');
                setShowCompanionHome(true);
              } else {
                setSidebarMode('explore');
              }
            }}
          />
        </aside>
      )}

      {/* Saved Places & History Panel */}
      {!isNavActive && sidebarMode === 'saved' && (
        <aside className="fixed z-25 left-0 right-0 bottom-0 h-[62dvh] rounded-t-3xl sm:h-auto sm:top-3 sm:bottom-3 sm:left-3 sm:right-auto sm:w-[390px] sm:rounded-2xl overflow-hidden shadow-2xl shadow-slate-900/18 dark:shadow-black/50 border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
          <SavedPanel
            savedPlaces={savedPlaces}
            recentPlaces={recentPlaces}
            recentRoutes={recentRoutes}
            onSelectPlace={(p) => handleSelectPlace(p, true)}
            onDirectionsTo={handleDirectionsTo}
            onRemoveSaved={handleRemoveSaved}
            onRestoreRoute={handleRestoreRoute}
            onClearHistory={() => {
              clearRecentPlaces();
              setRecentPlaces([]);
              showToast('Riwayat pencarian dibersihkan');
            }}
            onBack={() => {
              if (returnToCompanion) {
                setReturnToCompanion(false);
                setSidebarMode('explore');
                setShowCompanionHome(true);
              } else {
                setSidebarMode('explore');
              }
            }}
          />
        </aside>
      )}

      {/* Right-Side Map Controls */}
      {!isNavActive && (
        <div
          className={`fixed right-3 sm:right-4 z-20 flex flex-col items-end gap-2 ${
            sidebarMode !== 'explore' || selectedPlace
              ? 'top-3 sm:top-auto sm:bottom-10'
              : 'bottom-10'
          }`}
        >
          {layerMenuOpen && (
            <div className="mb-1 p-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-xl flex flex-col gap-1 w-40">
              {(
                [
                  {id: 'default', label: 'Peta Standar'},
                  {id: 'osm', label: 'Jalan OSM'},
                  {id: 'satellite', label: 'Citra Satelit'},
                ] as {id: MapLayerType; label: string}[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLayer(item.id);
                    setLayerMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                    layer === item.id
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setLayerMenuOpen((prev) => !prev)}
            title="Pilih tampilan peta"
            aria-label="Pilih tampilan peta"
            className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Layers className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
            aria-label="Ganti tema peta"
            className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => locateUser(true)}
            title="Lokasi saya saat ini"
            aria-label="Temukan lokasi saya"
            className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {locating ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <LocateFixed className="w-5 h-5" />
            )}
          </button>

          <div className="hidden sm:flex flex-col rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-lg overflow-hidden">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Perbesar peta"
              className="w-11 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Perkecil peta"
              className="w-11 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen OLED Smartwatch HUD Overlay */}
      {watchFullscreen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between p-6 text-white">
          <div className="w-full max-w-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
              {(['round', 'square', 'band'] as WatchShape[]).map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => updateWatchSettings({shape: sh})}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    watchSettings.shape === sh
                      ? 'bg-emerald-500 text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {sh === 'round' ? 'Bulat' : sh === 'square' ? 'Kotak' : 'Band'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setWatchFullscreen(false)}
              aria-label="Tutup mode jam layar penuh"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <SmartwatchDisplay
            settings={watchSettings}
            session={navSession}
            offlineRegions={offlineRegions}
            offlineRoutes={offlineRoutes}
            hapticFlash={hapticFlash}
            scale="large"
            showStylePreviewWhenIdle
            onChangeScreen={(screen) => updateWatchSettings({screen})}
            onStartOfflineRoute={handleStartOfflineRoute}
            onStartOfflineRegionPreview={handleStartOfflineRegionPreview}
            onTogglePhoneDisconnect={handleTogglePhoneDisconnect}
            onToggleVoice={() => {
              setNavSession((prev) => {
                if (!prev) return null;
                const next = !prev.voiceEnabled;
                if (!next) stopGuidance();
                return {...prev, voiceEnabled: next};
              });
            }}
            onTogglePause={() =>
              setNavSession((prev) => (prev ? {...prev, paused: !prev.paused} : null))
            }
            onEndNavigation={handleEndNavigation}
          />

          <div className="flex items-center gap-2 flex-wrap justify-center">
            {navSession?.active && (
              <button
                type="button"
                onClick={handleTogglePhoneDisconnect}
                className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  navSession.phoneDisconnected
                    ? 'bg-amber-400 text-black'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span>
                  {navSession.phoneDisconnected ? 'Mode Mandiri (Tanpa HP)' : 'Putus Koneksi HP'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => updateWatchSettings({aodMode: !watchSettings.aodMode})}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                watchSettings.aodMode
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              {watchSettings.aodMode ? 'AOD Aktif (Redup)' : 'Mode AOD'}
            </button>
            {navSession?.trackingMode === 'simulation' && !navSession.arrived && (
              <button
                type="button"
                onClick={() => jumpToSimStep(1)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Belokan Berikutnya
              </button>
            )}
          </div>
        </div>
      )}

      {/* G Navigation-inspired Dark Companion Shell (Beranda | Koneksi | Pengaturan) */}
      {!isNavActive && showCompanionHome && !watchFullscreen && (
        <CompanionShell
          activeTab={companionTab}
          onChangeTab={setCompanionTab}
          watchSettings={watchSettings}
          session={navSession}
          offlineRegions={offlineRegions}
          offlineRoutes={offlineRoutes}
          hapticFlash={hapticFlash}
          currentAddress={currentAddress}
          locating={locating}
          hasGpsLocation={Boolean(userLocation)}
          mapCenter={mapCenter}
          recentPlaces={recentPlaces}
          travelMode={travelMode}
          avoidTolls={avoidTolls}
          theme={theme}
          mapLayer={layer}
          onUpdateWatchSettings={updateWatchSettings}
          onLocateUser={() => void locateUser(false)}
          onSelectDestination={(place) => {
            setReturnToCompanion(false);
            setShowCompanionHome(false);
            handleDirectionsTo(place);
          }}
          onOpenMapExplore={() => {
            setReturnToCompanion(false);
            setSidebarMode('explore');
            setShowCompanionHome(false);
          }}
          onOpenDirections={() => {
            setReturnToCompanion(false);
            setSidebarMode('directions');
            setShowCompanionHome(false);
          }}
          onOpenWatchStudio={() => {
            setReturnToCompanion(true);
            setSidebarMode('watch');
            setShowCompanionHome(false);
          }}
          onOpenOfflineMaps={() => {
            setReturnToCompanion(true);
            setSidebarMode('offline');
            setShowCompanionHome(false);
          }}
          onOpenSaved={() => {
            setReturnToCompanion(true);
            setSidebarMode('saved');
            setShowCompanionHome(false);
          }}
          onStartOfflineRoute={(pack) => {
            setShowCompanionHome(false);
            handleStartOfflineRoute(pack);
          }}
          onChangeTravelMode={setTravelMode}
          onToggleAvoidTolls={() => setAvoidTolls((prev) => !prev)}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onChangeMapLayer={setLayer}
          onTestAlert={fireWatchHaptic}
          onToast={showToast}
        />
      )}

      {/* Non-blocking Toast Message */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
