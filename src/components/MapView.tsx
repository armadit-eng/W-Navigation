import L from 'leaflet';
import {useEffect, useImperativeHandle, useRef, forwardRef} from 'react';
import {
  GpsPosition,
  LatLng,
  MapLayerType,
  NavigationSession,
  PlaceResult,
  RouteInfo,
} from '../types/navigation';

export interface MapViewHandle {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  fitRoute: (route: RouteInfo) => void;
  fitPoints: (points: LatLng[]) => void;
  getCenter: () => LatLng;
}

interface MapViewProps {
  theme: 'light' | 'dark';
  layer: MapLayerType;
  selectedPlace: PlaceResult | null;
  poiResults: PlaceResult[];
  poiColor?: string;
  routes: RouteInfo[];
  selectedRouteIndex: number;
  waypoints: PlaceResult[];
  userLocation: GpsPosition | null;
  navigation: NavigationSession | null;
  onMapClick: (lat: number, lng: number) => void;
  onSelectRoute: (index: number) => void;
  onSelectPoi: (place: PlaceResult) => void;
  onUserPanDuringNav: () => void;
  onCenterChange?: (center: LatLng) => void;
}

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456]; // Jakarta
const DEFAULT_ZOOM = 13;

function getTileConfig(layer: MapLayerType, theme: 'light' | 'dark') {
  if (layer === 'satellite') {
    return {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      labelsUrl:
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; Esri, Maxar, Earthstar Geographics',
      maxZoom: 19,
    };
  }
  if (layer === 'osm') {
    return {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      labelsUrl: null,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      maxZoom: 19,
    };
  }
  if (theme === 'dark') {
    return {
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      labelsUrl: null,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/" target="_blank" rel="noreferrer">CARTO</a>',
      maxZoom: 20,
    };
  }
  return {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    labelsUrl: null,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 20,
  };
}

function createDestinationIcon() {
  return L.divIcon({
    className: 'custom-dest-marker',
    html: `<div style="position:relative;width:32px;height:40px;transform:translate(-50%,-100%);filter:drop-shadow(0 4px 8px rgba(0,0,0,0.32));">
      <svg viewBox="0 0 32 40" width="32" height="40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 10.667 15 23 15 23s15-12.333 15-23C31 7.716 24.284 1 16 1z" fill="#DC2626" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createOriginIcon() {
  return L.divIcon({
    className: 'custom-origin-marker',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#FFFFFF;border:4px solid #1A73E8;box-shadow:0 2px 8px rgba(26,115,232,0.45);transform:translate(-50%,-50%);"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createWaypointIcon(label: string) {
  return L.divIcon({
    className: 'custom-wp-marker',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0F172A;color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.3);transform:translate(-50%,-50%);">${label}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createSelectedPinIcon() {
  return L.divIcon({
    className: 'custom-selected-pin',
    html: `<div style="position:relative;width:30px;height:38px;transform:translate(-50%,-100%);filter:drop-shadow(0 4px 8px rgba(0,0,0,0.28));">
      <svg viewBox="0 0 32 40" width="30" height="38" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 10.667 15 23 15 23s15-12.333 15-23C31 7.716 24.284 1 16 1z" fill="#1A73E8" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createPoiIcon(color: string) {
  return L.divIcon({
    className: 'custom-poi-marker',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.28);transform:translate(-50%,-50%);cursor:pointer;transition:transform 150ms ease;"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createNavPuckIcon(heading: number, activeNav: boolean) {
  if (activeNav) {
    return L.divIcon({
      className: 'custom-nav-puck',
      html: `<div style="position:relative;width:48px;height:48px;transform:translate(-50%,-50%);pointer-events:none;">
        <div class="gps-puck-ring" style="position:absolute;top:50%;left:50%;width:32px;height:32px;border-radius:9999px;background:rgba(26,115,232,0.28);"></div>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(${heading}deg);transition:transform 180ms linear;">
          <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.4));">
            <circle cx="21" cy="21" r="17" fill="#FFFFFF" stroke="#1A73E8" stroke-width="2.5"/>
            <path d="M21 9L29 29L21 24.5L13 29L21 9Z" fill="#1A73E8"/>
          </svg>
        </div>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }
  return L.divIcon({
    className: 'custom-gps-puck',
    html: `<div style="position:relative;width:36px;height:36px;transform:translate(-50%,-50%);pointer-events:none;">
      <div class="gps-puck-ring" style="position:absolute;top:50%;left:50%;width:24px;height:24px;border-radius:9999px;background:rgba(26,115,232,0.35);"></div>
      <div style="position:absolute;top:50%;left:50%;width:16px;height:16px;border-radius:9999px;background:#1A73E8;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);transform:translate(-50%,-50%);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  {
    theme,
    layer,
    selectedPlace,
    poiResults,
    poiColor = '#2563eb',
    routes,
    selectedRouteIndex,
    waypoints,
    userLocation,
    navigation,
    onMapClick,
    onSelectRoute,
    onSelectPoi,
    onUserPanDuringNav,
    onCenterChange,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseTileRef = useRef<L.TileLayer | null>(null);
  const labelTileRef = useRef<L.TileLayer | null>(null);

  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const poiLayerRef = useRef<L.LayerGroup | null>(null);
  const selectedMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userAccuracyRef = useRef<L.Circle | null>(null);

  const callbacksRef = useRef({
    onMapClick,
    onSelectRoute,
    onSelectPoi,
    onUserPanDuringNav,
    onCenterChange,
    navActive: Boolean(navigation?.active),
    followUser: Boolean(navigation?.followUser),
  });

  useEffect(() => {
    callbacksRef.current = {
      onMapClick,
      onSelectRoute,
      onSelectPoi,
      onUserPanDuringNav,
      onCenterChange,
      navActive: Boolean(navigation?.active),
      followUser: Boolean(navigation?.followUser),
    };
  }, [
    onMapClick,
    onSelectRoute,
    onSelectPoi,
    onUserPanDuringNav,
    onCenterChange,
    navigation?.active,
    navigation?.followUser,
  ]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.scale({imperial: false, metric: true, position: 'bottomright'}).addTo(map);

    routesLayerRef.current = L.layerGroup().addTo(map);
    poiLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (callbacksRef.current.navActive) return;
      callbacksRef.current.onMapClick(e.latlng.lat, e.latlng.lng);
    });

    map.on('dragstart', () => {
      if (callbacksRef.current.navActive && callbacksRef.current.followUser) {
        callbacksRef.current.onUserPanDuringNav();
      }
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      callbacksRef.current.onCenterChange?.({lat: c.lat, lng: c.lng});
    });

    mapRef.current = map;

    // Force layout recalc on mount
    requestAnimationFrame(() => map.invalidateSize());

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Expose imperative actions
  useImperativeHandle(ref, () => ({
    flyTo(lat: number, lng: number, zoom?: number) {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo([lat, lng], zoom ?? Math.max(map.getZoom(), 15), {
        duration: 0.65,
      });
    },
    zoomIn() {
      mapRef.current?.zoomIn();
    },
    zoomOut() {
      mapRef.current?.zoomOut();
    },
    fitRoute(route: RouteInfo) {
      const map = mapRef.current;
      if (!map || route.geometry.length === 0) return;
      const bounds = L.latLngBounds(route.geometry.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, {
        paddingTopLeft: [window.innerWidth >= 1024 ? 420 : 40, window.innerWidth >= 1024 ? 70 : 120],
        paddingBottomRight: [60, window.innerWidth >= 1024 ? 70 : 260],
        maxZoom: 16,
      });
    },
    fitPoints(points: LatLng[]) {
      const map = mapRef.current;
      if (!map || points.length === 0) return;
      if (points.length === 1) {
        map.flyTo([points[0].lat, points[0].lng], 15, {duration: 0.5});
        return;
      }
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, {
        paddingTopLeft: [window.innerWidth >= 1024 ? 420 : 50, 90],
        paddingBottomRight: [60, window.innerWidth >= 1024 ? 60 : 200],
        maxZoom: 15,
      });
    },
    getCenter() {
      const c = mapRef.current?.getCenter();
      return c ? {lat: c.lat, lng: c.lng} : {lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1]};
    },
  }));

  // Switch tile layers when layer or theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseTileRef.current) {
      map.removeLayer(baseTileRef.current);
      baseTileRef.current = null;
    }
    if (labelTileRef.current) {
      map.removeLayer(labelTileRef.current);
      labelTileRef.current = null;
    }

    const cfg = getTileConfig(layer, theme);
    baseTileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    baseTileRef.current.bringToBack();

    if (cfg.labelsUrl) {
      labelTileRef.current = L.tileLayer(cfg.labelsUrl, {
        maxZoom: cfg.maxZoom,
        opacity: 0.9,
      }).addTo(map);
    }
  }, [layer, theme]);

  // Draw routes
  useEffect(() => {
    const group = routesLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (navigation?.active) {
      const coords = navigation.route.geometry.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(coords, {
        color: '#064e3b',
        weight: 11,
        opacity: 0.32,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(coords, {
        color: '#059669',
        weight: 7,
        opacity: 0.96,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      return;
    }

    // Draw alternative routes first (underneath)
    routes.forEach((route, idx) => {
      if (idx === selectedRouteIndex) return;
      const coords = route.geometry.map((p) => [p.lat, p.lng] as [number, number]);
      const outline = L.polyline(coords, {
        color: theme === 'dark' ? '#0f172a' : '#ffffff',
        weight: 9,
        opacity: 0.75,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      const line = L.polyline(coords, {
        color: theme === 'dark' ? '#64748b' : '#94a3b8',
        weight: 5.5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      const handleClick = (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onSelectRoute(idx);
      };
      outline.on('click', handleClick);
      line.on('click', handleClick);
    });

    // Draw selected route on top
    const active = routes[selectedRouteIndex];
    if (active) {
      const coords = active.geometry.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(coords, {
        color: theme === 'dark' ? '#0b3b8c' : '#174ea6',
        weight: 10,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(coords, {
        color: '#4285F4',
        weight: 6.5,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }
  }, [routes, selectedRouteIndex, navigation?.active, navigation?.route, theme]);

  // Draw route waypoint markers
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (waypoints.length < 2) return;
    waypoints.forEach((wp, idx) => {
      let icon: L.DivIcon;
      if (idx === 0) {
        icon = createOriginIcon();
      } else if (idx === waypoints.length - 1) {
        icon = createDestinationIcon();
      } else {
        icon = createWaypointIcon(String(idx));
      }
      L.marker([wp.lat, wp.lng], {icon, interactive: false}).addTo(group);
    });
  }, [waypoints]);

  // Draw selected / dropped pin marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedMarkerRef.current) {
      map.removeLayer(selectedMarkerRef.current);
      selectedMarkerRef.current = null;
    }

    if (selectedPlace && !navigation?.active && routes.length === 0) {
      selectedMarkerRef.current = L.marker([selectedPlace.lat, selectedPlace.lng], {
        icon: createSelectedPinIcon(),
        zIndexOffset: 600,
      }).addTo(map);
    }
  }, [selectedPlace, navigation?.active, routes.length]);

  // Draw nearby POI markers
  useEffect(() => {
    const group = poiLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (navigation?.active || routes.length > 0) return;

    poiResults.forEach((poi) => {
      const marker = L.marker([poi.lat, poi.lng], {
        icon: createPoiIcon(poiColor),
      });
      marker.bindTooltip(poi.name, {
        direction: 'top',
        offset: [0, -10],
        className: 'font-sans text-xs font-medium',
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onSelectPoi(poi);
      });
      marker.addTo(group);
    });
  }, [poiResults, poiColor, navigation?.active, routes.length]);

  // Draw user GPS dot OR active navigation puck
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (navigation?.active) {
      const pos = navigation.currentPosition;
      if (userAccuracyRef.current) {
        map.removeLayer(userAccuracyRef.current);
        userAccuracyRef.current = null;
      }
      if (!userMarkerRef.current) {
        userMarkerRef.current = L.marker([pos.lat, pos.lng], {
          icon: createNavPuckIcon(navigation.currentHeading, true),
          zIndexOffset: 1000,
          interactive: false,
        }).addTo(map);
      } else {
        userMarkerRef.current.setLatLng([pos.lat, pos.lng]);
        userMarkerRef.current.setIcon(createNavPuckIcon(navigation.currentHeading, true));
      }

      if (navigation.followUser) {
        map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), 16), {
          animate: true,
          duration: 0.35,
        });
      }
      return;
    }

    if (userLocation) {
      if (!userAccuracyRef.current) {
        userAccuracyRef.current = L.circle([userLocation.lat, userLocation.lng], {
          radius: Math.min(userLocation.accuracy || 40, 200),
          color: '#1A73E8',
          weight: 1,
          fillColor: '#1A73E8',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
      } else {
        userAccuracyRef.current.setLatLng([userLocation.lat, userLocation.lng]);
        userAccuracyRef.current.setRadius(Math.min(userLocation.accuracy || 40, 200));
      }

      if (!userMarkerRef.current) {
        userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
          icon: createNavPuckIcon(0, false),
          zIndexOffset: 900,
          interactive: false,
        }).addTo(map);
      } else {
        userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
        userMarkerRef.current.setIcon(createNavPuckIcon(0, false));
      }
    } else {
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
        userMarkerRef.current = null;
      }
      if (userAccuracyRef.current) {
        map.removeLayer(userAccuracyRef.current);
        userAccuracyRef.current = null;
      }
    }
  }, [
    userLocation,
    navigation?.active,
    navigation?.currentPosition,
    navigation?.currentHeading,
    navigation?.followUser,
  ]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full z-0"
      aria-label="Peta navigasi interaktif"
    />
  );
});
