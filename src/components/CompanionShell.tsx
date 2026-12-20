import {
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CornerUpRight,
  Download,
  HelpCircle,
  Home,
  Info,
  Loader2,
  Map as MapIcon,
  MapPin,
  Palette,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Watch,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {formatBytes} from '../services/offlineMaps';
import {
  isBluetoothSupported,
  isNativeAndroidApk,
  requestNotificationPermission,
  requestWatchBluetoothDevice,
  sendTurnNotification,
  triggerHaptic,
} from '../services/watchBridge';
import {
  LatLng,
  MapLayerType,
  NavigationSession,
  OfflineMapRegion,
  OfflineRoutePack,
  PlaceResult,
  TravelMode,
  WatchEcosystem,
  WatchSettings,
  WatchShape,
} from '../types/navigation';
import {PlaceAutocomplete} from './PlaceAutocomplete';
import {SmartwatchDisplay} from './SmartwatchDisplay';

export type CompanionTab = 'home' | 'connect' | 'settings';

interface CompanionShellProps {
  activeTab: CompanionTab;
  onChangeTab: (tab: CompanionTab) => void;
  watchSettings: WatchSettings;
  session: NavigationSession | null;
  offlineRegions: OfflineMapRegion[];
  offlineRoutes: OfflineRoutePack[];
  hapticFlash: boolean;
  currentAddress: string;
  locating: boolean;
  hasGpsLocation: boolean;
  mapCenter: LatLng;
  recentPlaces: PlaceResult[];
  travelMode: TravelMode;
  avoidTolls: boolean;
  theme: 'light' | 'dark';
  mapLayer: MapLayerType;
  onUpdateWatchSettings: (patch: Partial<WatchSettings>) => void;
  onLocateUser: () => void;
  onSelectDestination: (place: PlaceResult) => void;
  onOpenMapExplore: () => void;
  onOpenDirections: () => void;
  onOpenWatchStudio: () => void;
  onOpenOfflineMaps: () => void;
  onOpenSaved: () => void;
  onStartOfflineRoute: (pack: OfflineRoutePack) => void;
  onChangeTravelMode: (mode: TravelMode) => void;
  onToggleAvoidTolls: () => void;
  onToggleTheme: () => void;
  onChangeMapLayer: (layer: MapLayerType) => void;
  onTestAlert: () => void;
  onToast: (msg: string) => void;
}

const WATCH_MODELS: {
  model: string;
  ecosystem: WatchEcosystem;
  shape: WatchShape;
}[] = [
  {model: 'HUAWEI WATCH GT 4', ecosystem: 'huawei', shape: 'round'},
  {model: 'HUAWEI WATCH GT 3 / Fit', ecosystem: 'huawei', shape: 'square'},
  {model: 'Amazfit GTR / Zepp OS', ecosystem: 'amazfit', shape: 'round'},
  {model: 'Redmi Watch / Mi Band', ecosystem: 'xiaomi', shape: 'band'},
  {model: 'Wear OS (Pixel / Galaxy)', ecosystem: 'wearos', shape: 'round'},
];

const MODE_LABELS: {id: TravelMode; label: string}[] = [
  {id: 'motorcycle', label: 'Motor'},
  {id: 'driving', label: 'Mobil'},
  {id: 'cycling', label: 'Sepeda'},
  {id: 'foot', label: 'Jalan'},
];

export function CompanionShell({
  activeTab,
  onChangeTab,
  watchSettings,
  session,
  offlineRegions,
  offlineRoutes,
  hapticFlash,
  currentAddress,
  locating,
  hasGpsLocation,
  mapCenter,
  recentPlaces,
  travelMode,
  avoidTolls,
  theme,
  mapLayer,
  onUpdateWatchSettings,
  onLocateUser,
  onSelectDestination,
  onOpenMapExplore,
  onOpenDirections,
  onOpenWatchStudio,
  onOpenOfflineMaps,
  onOpenSaved,
  onStartOfflineRoute,
  onChangeTravelMode,
  onToggleAvoidTolls,
  onToggleTheme,
  onChangeMapLayer,
  onTestAlert,
  onToast,
}: CompanionShellProps) {
  const [searchText, setSearchText] = useState('');
  const [stabilityOpen, setStabilityOpen] = useState(false);
  const [checkingConn, setCheckingConn] = useState(false);
  const [activeModal, setActiveModal] = useState<
    null | 'model' | 'install' | 'road' | 'keep' | 'app' | 'about'
  >(null);

  const totalBytes = useMemo(
    () =>
      offlineRegions.reduce((a, b) => a + b.sizeBytes, 0) +
      offlineRoutes.reduce((a, b) => a + b.sizeBytes, 0),
    [offlineRegions, offlineRoutes],
  );

  const readinessScore = useMemo(() => {
    let ok = 0;
    if (hasGpsLocation) ok += 1;
    if (watchSettings.notificationsEnabled) ok += 1;
    if (watchSettings.keepScreenAwake) ok += 1;
    return ok;
  }, [hasGpsLocation, watchSettings.notificationsEnabled, watchSettings.keepScreenAwake]);

  const watchStatusLabel = watchSettings.connectedDeviceName
    ? 'Terhubung'
    : watchSettings.notificationsEnabled
      ? 'Via Huawei Health'
      : 'Perlu disiapkan';

  const handleToggleNotifications = async () => {
    if (watchSettings.notificationsEnabled) {
      onUpdateWatchSettings({notificationsEnabled: false});
      onToast('Notifikasi belokan dimatikan.');
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      onUpdateWatchSettings({notificationsEnabled: true});
      await sendTurnNotification(
        '→ 150 m · Jl. Sukowati',
        'Mirroring notifikasi belokan ke HUAWEI WATCH GT 4 aktif.',
      );
      onToast('Notifikasi aktif. Pastikan JalanKu dicentang di Huawei Health.');
    } else {
      onToast('Izin notifikasi ditolak. Aktifkan di pengaturan HP.');
    }
  };

  const handleCheckConnection = async () => {
    setCheckingConn(true);
    try {
      const checks: string[] = [];
      checks.push(isNativeAndroidApk() ? 'APK Android siap' : 'Mode Web');

      if (watchSettings.notificationsEnabled) {
        const sent = await sendTurnNotification(
          '→ Tes Koneksi GT 4',
          'Panduan belokan JalanKu siap dikirim ke jam tangan.',
        );
        checks.push(sent ? 'Notifikasi terkirim' : 'Notifikasi gagal');
      } else {
        checks.push('Notifikasi belum aktif');
      }

      if (isBluetoothSupported()) {
        try {
          const device = await requestWatchBluetoothDevice();
          onUpdateWatchSettings({connectedDeviceName: device.name});
          checks.push(`BT: ${device.name}`);
        } catch {
          // User canceled or BT skipped
        }
      }

      triggerHaptic([100, 50, 100]);
      onTestAlert();
      onToast(checks.join(' · '));
    } finally {
      setCheckingConn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-black text-white flex flex-col overflow-hidden">
      {/* Main Scrollable Viewport (Centered phone width on desktop) */}
      <div className="flex-1 overflow-y-auto nav-scroll">
        <div className="w-full max-w-md mx-auto px-4 pt-3 pb-28">
          {/* BERANDA TAB (matches G Navigation Home screenshot) */}
          {activeTab === 'home' && (
            <div className="space-y-3.5">
              {/* Top Peeking Watch Preview */}
              <div className="relative flex flex-col items-center pt-1 pb-1 overflow-hidden">
                <div
                  role="group"
                  aria-label="Pratinjau jam tangan"
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    onOpenWatchStudio();
                  }}
                  className="cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <SmartwatchDisplay
                    settings={watchSettings}
                    session={session}
                    offlineRegions={offlineRegions}
                    offlineRoutes={offlineRoutes}
                    hapticFlash={hapticFlash}
                    scale="compact"
                    showStylePreviewWhenIdle
                    onChangeScreen={(screen) => onUpdateWatchSettings({screen})}
                    onStartOfflineRoute={onStartOfflineRoute}
                  />
                </div>
              </div>

              {/* Search Card + Current Location */}
              <div className="rounded-[26px] bg-[#16171a] border border-white/8 p-4 space-y-3 shadow-xl">
                <div className="dark flex items-center gap-2 bg-[#2a2b30] rounded-2xl px-3 py-1.5 border border-white/6 focus-within:border-blue-500/80 transition-colors">
                  <Search className="w-4 h-4 text-neutral-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <PlaceAutocomplete
                      value={searchText}
                      placeholder="Mau ke mana?"
                      biasCenter={mapCenter}
                      recentSuggestions={recentPlaces}
                      inputClassName="!text-white !placeholder:text-neutral-400"
                      onChangeText={setSearchText}
                      onSelectPlace={(p) => {
                        setSearchText('');
                        onSelectDestination(p);
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLocateUser}
                  className="w-full flex items-center gap-3 text-left group cursor-pointer px-1"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MapPin className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white">
                      Lokasi saat ini
                    </div>
                    <div className="text-xs text-neutral-400 truncate mt-0.5">
                      {currentAddress}
                    </div>
                  </div>
                </button>
              </div>

              {/* 2x2 Bento Quick Cards */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChangeTab('connect')}
                  className="rounded-[24px] bg-[#16171a] hover:bg-[#1e2024] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[126px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center text-white">
                      <Watch className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500" />
                  </div>
                  <div className="mt-4">
                    <div className="text-[11px] text-neutral-400">Perangkat</div>
                    <div className="text-sm font-bold text-white leading-snug line-clamp-2 mt-0.5">
                      {watchSettings.watchModel}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenOfflineMaps}
                  className="rounded-[24px] bg-[#16171a] hover:bg-[#1e2024] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[126px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white">
                      <Download className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500" />
                  </div>
                  <div className="mt-4">
                    <div className="text-sm font-bold text-white leading-snug">
                      Peta luring
                    </div>
                    <div className="text-[11px] text-neutral-400 font-mono tabular-nums mt-0.5">
                      {offlineRegions.length} area · {formatBytes(totalBytes)}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenMapExplore}
                  className="rounded-[24px] bg-[#16171a] hover:bg-[#1e2024] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[126px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-full bg-rose-500 flex items-center justify-center text-white">
                      <MapIcon className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500" />
                  </div>
                  <div className="mt-4">
                    <div className="text-sm font-bold text-white leading-snug">
                      Peta & rute langsung
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                      Buka peta penuh
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenDirections}
                  className="rounded-[24px] bg-[#16171a] hover:bg-[#1e2024] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between min-h-[126px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white">
                      <CornerUpRight className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500" />
                  </div>
                  <div className="mt-4">
                    <div className="text-sm font-bold text-white leading-snug">
                      Mulai navigasi baru
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                      {watchSettings.notificationsEnabled
                        ? 'Notif GT 4 aktif'
                        : 'Mode peta & suara'}
                    </div>
                  </div>
                </button>
              </div>

              {/* Expandable "Berjalan stabil" Checklist Card */}
              <div className="rounded-[24px] bg-[#16171a] border border-white/8 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setStabilityOpen((prev) => !prev)}
                  className="w-full p-4 flex items-center justify-between gap-3 cursor-pointer text-left hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-teal-500 flex items-center justify-center text-white shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        Berjalan stabil
                      </div>
                      <div className="text-xs text-neutral-400 mt-0.5">
                        {readinessScore === 3
                          ? 'Semua siap digunakan'
                          : `${readinessScore}/3 siap · Perlu disiapkan`}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-400 transition-transform ${
                      stabilityOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {stabilityOpen && (
                  <div className="px-4 pb-4 pt-1 space-y-2 border-t border-white/6 text-xs">
                    <button
                      type="button"
                      onClick={onLocateUser}
                      className="w-full flex items-center justify-between py-2 text-left cursor-pointer"
                    >
                      <span className="text-neutral-200">Izin lokasi GPS akurat</span>
                      <span
                        className={
                          hasGpsLocation ? 'text-emerald-400 font-semibold' : 'text-blue-400 font-semibold'
                        }
                      >
                        {hasGpsLocation ? 'Aktif' : 'Aktifkan'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleNotifications()}
                      className="w-full flex items-center justify-between py-2 text-left cursor-pointer"
                    >
                      <span className="text-neutral-200">Notifikasi mirroring GT 4</span>
                      <span
                        className={
                          watchSettings.notificationsEnabled
                            ? 'text-emerald-400 font-semibold'
                            : 'text-blue-400 font-semibold'
                        }
                      >
                        {watchSettings.notificationsEnabled ? 'Aktif' : 'Aktifkan'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWatchSettings({keepScreenAwake: !watchSettings.keepScreenAwake})
                      }
                      className="w-full flex items-center justify-between py-2 text-left cursor-pointer"
                    >
                      <span className="text-neutral-200">Layar tetap menyala saat jalan</span>
                      <span
                        className={
                          watchSettings.keepScreenAwake
                            ? 'text-emerald-400 font-semibold'
                            : 'text-neutral-500 font-semibold'
                        }
                      >
                        {watchSettings.keepScreenAwake ? 'Aktif' : 'Mati'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* KONEKSI TAB (matches G Navigation Koneksi screenshot) */}
          {activeTab === 'connect' && (
            <div className="space-y-4 pt-3">
              <div className="flex items-start justify-between gap-2 px-1">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Koneksi
                  </h1>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Ponsel dan jam tangan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('model')}
                  className="text-sm font-semibold text-blue-400 hover:text-blue-300 pt-1 cursor-pointer"
                >
                  Ganti perangkat
                </button>
              </div>

              {/* Hero Device Card */}
              <div className="rounded-[24px] bg-[#16171a] border border-white/8 overflow-hidden">
                <div className="p-5 flex items-center gap-4">
                  {/* Minimal Watch Illustration matching screenshot */}
                  <div className="relative w-20 h-24 flex items-center justify-center shrink-0">
                    <div className="w-8 h-24 rounded-md bg-neutral-800 border border-white/8" />
                    <div className="absolute w-16 h-16 rounded-full bg-gradient-to-br from-neutral-600 to-neutral-900 border-2 border-neutral-500 flex items-center justify-center shadow-lg">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-b from-slate-900 to-sky-950 flex items-center justify-center">
                        <svg viewBox="0 0 36 36" className="w-8 h-8">
                          <path
                            d="M9 26 C 14 26, 15 11, 27 10"
                            fill="none"
                            stroke="#60a5fa"
                            strokeWidth="4"
                            strokeLinecap="round"
                          />
                          <path
                            d="M9 26 C 14 26, 15 11, 27 10"
                            fill="none"
                            stroke="#e0f2fe"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    </div>
                    <div className="absolute right-0.5 top-9 w-1.5 h-3.5 rounded-r bg-neutral-500" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold text-white leading-snug">
                      {watchSettings.watchModel}
                    </div>
                    <div className="text-xs text-neutral-400 mt-0.5">
                      JalanKu Sync · {isNativeAndroidApk() ? 'APK Android' : 'Web App'}
                    </div>
                    <div
                      className={`text-sm font-medium mt-1 ${
                        watchSettings.connectedDeviceName || watchSettings.notificationsEnabled
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {watchStatusLabel}
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/8 divide-y divide-white/8 text-sm">
                  <div className="px-5 py-3.5 flex items-center justify-between">
                    <span className="text-white font-medium">Ponsel</span>
                    <span className="text-neutral-300">Siap</span>
                  </div>
                  <div className="px-5 py-3.5 flex items-center justify-between">
                    <span className="text-white font-medium">Jam tangan</span>
                    <span className="text-neutral-300">{watchStatusLabel}</span>
                  </div>
                </div>
              </div>

              {/* Info Banner */}
              <div className="rounded-[20px] bg-[#16171a] border border-white/8 p-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-neutral-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-white">Siap</div>
                  <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                    Panduan akan dikirim otomatis ke jam lewat notifikasi Huawei Health saat Anda memulai perjalanan.
                  </p>
                </div>
              </div>

              {/* Big Blue CTA */}
              <button
                type="button"
                disabled={checkingConn}
                onClick={() => void handleCheckConnection()}
                className="w-full py-3.5 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {checkingConn ? 'Memeriksa...' : 'Periksa koneksi'}
              </button>

              {/* Setup Guide Row */}
              <button
                type="button"
                onClick={() => setActiveModal('install')}
                className="w-full rounded-[20px] bg-black hover:bg-[#16171a] border border-white/15 px-5 py-4 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <span className="text-sm font-medium text-white">
                  Panduan pasang di {watchSettings.watchModel}
                </span>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>

              {/* Notification Mirroring Toggle Section */}
              <div className="pt-2 space-y-2.5">
                <h2 className="text-sm font-semibold text-neutral-300 px-1">
                  Jam tangan dan gelang lain
                </h2>
                <div className="rounded-[22px] bg-[#16171a] border border-white/8 p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Petunjuk lewat notifikasi
                    </div>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                      Untuk jam seperti Huawei Watch GT 4 tanpa aplikasi jam native: menjelang setiap belokan, ponsel mengirim notifikasi berisi panah arah dan nama jalan.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={watchSettings.notificationsEnabled}
                    onClick={() => void handleToggleNotifications()}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                      watchSettings.notificationsEnabled ? 'bg-blue-600' : 'bg-neutral-600'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-transform ${
                        watchSettings.notificationsEnabled ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PENGATURAN TAB (matches G Navigation Pengaturan screenshot) */}
          {activeTab === 'settings' && (
            <div className="space-y-5 pt-3">
              <h1 className="text-2xl font-bold tracking-tight text-white px-1">
                Pengaturan
              </h1>

              {/* Group 1: Perangkat & navigasi */}
              <div className="space-y-2">
                <h2 className="text-xs font-semibold text-neutral-400 px-1">
                  Perangkat & navigasi
                </h2>
                <div className="rounded-[24px] bg-[#16171a] border border-white/8 divide-y divide-white/8 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setActiveModal('road')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-white shrink-0">
                        <CornerUpRight className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        Panduan di jalan
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenWatchStudio}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-indigo-500 flex items-center justify-center text-white shrink-0">
                        <Watch className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        Tampilan di jam tangan
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenOfflineMaps}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                        <Download className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">
                          Peta di jam tangan
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono tabular-nums">
                          {offlineRegions.length} wilayah · {formatBytes(totalBytes)}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModal('keep')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-teal-500 flex items-center justify-center text-white shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        Menjaga koneksi
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Group 2: Aplikasi & data */}
              <div className="space-y-2">
                <h2 className="text-xs font-semibold text-neutral-400 px-1">
                  Aplikasi & data
                </h2>
                <div className="rounded-[24px] bg-[#16171a] border border-white/8 divide-y divide-white/8 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setActiveModal('app')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-rose-500 flex items-center justify-center text-white shrink-0">
                        <Palette className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">Aplikasi</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSaved}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-purple-500 flex items-center justify-center text-white shrink-0">
                        <Bookmark className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        Lokasi tersimpan
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModal('install')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-cyan-500 flex items-center justify-center text-white shrink-0">
                        <HelpCircle className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">Dukungan</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModal('about')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-neutral-500 flex items-center justify-center text-white shrink-0">
                        <Info className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        Tentang aplikasi
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Glass Pill Bottom Dock (matching all 3 screenshots) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm">
        <nav
          aria-label="Navigasi utama"
          className="grid grid-cols-3 p-1.5 rounded-full bg-neutral-900/88 backdrop-blur-xl border border-white/12 shadow-2xl shadow-black/70"
        >
          {(
            [
              {id: 'home', label: 'Beranda', Icon: Home},
              {id: 'connect', label: 'Koneksi', Icon: Radio},
              {id: 'settings', label: 'Pengaturan', Icon: Settings},
            ] as {id: CompanionTab; label: string; Icon: typeof Home}[]
          ).map(({id, label, Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`py-2 px-2 rounded-full flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-white/10 text-blue-400'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Contextual Bottom Sheet Modal */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#16171a] border border-white/12 p-5 text-white shadow-2xl space-y-4 max-h-[82dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {activeModal === 'model' && 'Pilih model jam tangan'}
                {activeModal === 'install' && `Panduan ${watchSettings.watchModel}`}
                {activeModal === 'road' && 'Panduan di jalan'}
                {activeModal === 'keep' && 'Menjaga koneksi'}
                {activeModal === 'app' && 'Tampilan aplikasi'}
                {activeModal === 'about' && 'Tentang JalanKu'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === 'model' && (
              <div className="space-y-2">
                {WATCH_MODELS.map((m) => (
                  <button
                    key={m.model}
                    type="button"
                    onClick={() => {
                      onUpdateWatchSettings({
                        watchModel: m.model,
                        ecosystem: m.ecosystem,
                        shape: m.shape,
                      });
                      setActiveModal(null);
                      onToast(`Perangkat disetel ke ${m.model}`);
                    }}
                    className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between text-left text-sm font-medium cursor-pointer ${
                      watchSettings.watchModel === m.model
                        ? 'bg-blue-600/20 border border-blue-500/60 text-blue-300'
                        : 'bg-white/5 hover:bg-white/10 text-white'
                    }`}
                  >
                    <span>{m.model}</span>
                    {watchSettings.watchModel === m.model && (
                      <CheckCircle2 className="w-4 h-4 text-blue-400" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {activeModal === 'install' && (
              <div className="space-y-3 text-xs text-neutral-300 leading-relaxed">
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 space-y-1.5">
                  <div className="font-bold text-emerald-300">
                    Cara paling mudah (tanpa DevEco Studio)
                  </div>
                  <p>1. Pasang APK JalanKu hasil GitHub Actions di HP Anda.</p>
                  <p>2. Buka Huawei Health → Perangkat → HUAWEI WATCH GT 4 → Notifikasi.</p>
                  <p>3. Aktifkan notifikasi untuk aplikasi <strong>JalanKu</strong>.</p>
                  <p>4. Nyalakan “Petunjuk lewat notifikasi” di tab Koneksi.</p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-1.5">
                  <div className="font-bold text-white">
                    Opsi lanjutan (tampilan HUD/peta penuh di jam)
                  </div>
                  <p>
                    Memerlukan akun Huawei Developer, Wear Engine SDK, dan build proyek{' '}
                    <code className="font-mono text-amber-300">harmonyos-gt4/</code> di DevEco Studio (PC 16 GB RAM).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleToggleNotifications();
                  }}
                  className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Bell className="w-4 h-4" />
                  <span>
                    {watchSettings.notificationsEnabled
                      ? 'Notifikasi GT 4 sudah aktif'
                      : 'Aktifkan Notifikasi Sekarang'}
                  </span>
                </button>
              </div>
            )}

            {activeModal === 'road' && (
              <div className="space-y-4 text-sm">
                <div>
                  <div className="text-xs text-neutral-400 mb-2">Mode perjalanan default</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MODE_LABELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeTravelMode(m.id)}
                        className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          travelMode === m.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/5 text-neutral-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
                  <span>Hindari jalan tol</span>
                  <input
                    type="checkbox"
                    checked={avoidTolls}
                    onChange={onToggleAvoidTolls}
                    className="w-4 h-4 accent-blue-500"
                  />
                </label>
              </div>
            )}

            {activeModal === 'keep' && (
              <div className="space-y-3 text-xs">
                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <span>Layar tetap menyala saat navigasi</span>
                  <input
                    type="checkbox"
                    checked={watchSettings.keepScreenAwake}
                    onChange={(e) =>
                      onUpdateWatchSettings({keepScreenAwake: e.target.checked})
                    }
                    className="w-4 h-4 accent-teal-500"
                  />
                </label>
                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <span>Getaran peringatan sebelum belok</span>
                  <input
                    type="checkbox"
                    checked={watchSettings.hapticEnabled}
                    onChange={(e) =>
                      onUpdateWatchSettings({hapticEnabled: e.target.checked})
                    }
                    className="w-4 h-4 accent-teal-500"
                  />
                </label>
                <p className="text-neutral-400 leading-relaxed pt-1">
                  Di HP Android, matikan optimasi baterai untuk <strong>JalanKu</strong> dan <strong>Huawei Health</strong> agar notifikasi belokan tidak tertunda saat layar mati.
                </p>
              </div>
            )}

            {activeModal === 'app' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span>Tema peta</span>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="px-3 py-1.5 rounded-xl bg-white/10 font-semibold cursor-pointer"
                  >
                    {theme === 'dark' ? 'Gelap' : 'Terang'}
                  </button>
                </div>
                <div>
                  <div className="text-neutral-400 mb-2">Gaya peta</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        {id: 'default', label: 'Standar'},
                        {id: 'osm', label: 'OSM'},
                        {id: 'satellite', label: 'Satelit'},
                      ] as {id: MapLayerType; label: string}[]
                    ).map((ly) => (
                      <button
                        key={ly.id}
                        type="button"
                        onClick={() => onChangeMapLayer(ly.id)}
                        className={`py-2 rounded-xl font-semibold cursor-pointer ${
                          mapLayer === ly.id
                            ? 'bg-rose-600 text-white'
                            : 'bg-white/5 text-neutral-300'
                        }`}
                      >
                        {ly.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'about' && (
              <div className="space-y-2 text-xs text-neutral-300 leading-relaxed">
                <div className="text-sm font-bold text-white">JalanKu v1.0</div>
                <p>
                  Aplikasi navigasi GPS & pendamping smartwatch berbasis peta terbuka (OpenStreetMap, Photon, Nominatim, OSRM).
                </p>
                <p className="text-neutral-400">
                  Seluruh peta luring, rute tersimpan, dan pengaturan disimpan secara lokal di perangkat Anda.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
