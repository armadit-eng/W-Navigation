import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileJson,
  HardDrive,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Trash2,
  Watch,
  WifiOff,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  DownloadProgress,
  estimateRegionDownload,
  exportOfflineRegionJson,
  formatBytes,
  OFFLINE_REGION_PRESETS,
  RegionPreset,
  WATCH_STORAGE_LIMIT_BYTES,
} from '../services/offlineMaps';
import {formatDistance, formatDuration} from '../services/routing';
import {
  LatLng,
  OfflineMapRegion,
  OfflineRoutePack,
  PlaceResult,
  WatchEcosystem,
} from '../types/navigation';
import {PlaceAutocomplete} from './PlaceAutocomplete';

interface OfflineMapsPanelProps {
  ecosystem: WatchEcosystem;
  connectedDeviceName: string | null;
  watchModel: string;
  mapCenter: LatLng;
  installedRegions: OfflineMapRegion[];
  offlineRoutes: OfflineRoutePack[];
  activeDownloadId: string | null;
  downloadProgress: DownloadProgress | null;
  onDownloadPreset: (preset: RegionPreset) => void;
  onCancelDownload: () => void;
  onDeleteRegion: (region: OfflineMapRegion) => void;
  onFocusRegion: (region: OfflineMapRegion) => void;
  onPreviewCenter?: (center: LatLng) => void;
  onOpenWatchOfflineMenu: () => void;
  onStartOfflineRoute: (pack: OfflineRoutePack) => void;
  onDeleteOfflineRoute: (id: string) => void;
  onToast: (msg: string) => void;
  onBack: () => void;
}

export function OfflineMapsPanel({
  connectedDeviceName,
  watchModel,
  mapCenter,
  installedRegions,
  offlineRoutes,
  activeDownloadId,
  downloadProgress,
  onDownloadPreset,
  onCancelDownload,
  onDeleteRegion,
  onFocusRegion,
  onPreviewCenter,
  onOpenWatchOfflineMenu,
  onStartOfflineRoute,
  onDeleteOfflineRoute,
  onToast,
  onBack,
}: OfflineMapsPanelProps) {
  // Custom area search state (e.g. Sragen, Karanganyar, Ngawi, etc.)
  const [customQuery, setCustomQuery] = useState('');
  const [customPlace, setCustomPlace] = useState<PlaceResult | null>(null);
  const [customRadiusKm, setCustomRadiusKm] = useState<number>(6);
  const [zoomMode, setZoomMode] = useState<'standard' | 'detail'>('detail');

  const usedBytes =
    installedRegions.reduce((acc, r) => acc + r.sizeBytes, 0) +
    offlineRoutes.reduce((acc, r) => acc + r.sizeBytes, 0);
  const usedPct = Math.min(100, (usedBytes / WATCH_STORAGE_LIMIT_BYTES) * 100);
  const watchName = connectedDeviceName || watchModel;
  const installedIds = new Set(installedRegions.map((r) => r.id));

  const customZooms = useMemo(
    () => (zoomMode === 'detail' ? [12, 13, 14] : [12, 13]),
    [zoomMode],
  );

  const customEstimate = useMemo(() => {
    const center = customPlace ? {lat: customPlace.lat, lng: customPlace.lng} : mapCenter;
    return estimateRegionDownload(center, customRadiusKm, customZooms, 64);
  }, [customPlace, mapCenter, customRadiusKm, customZooms]);

  const handleDownloadCustom = () => {
    const targetName = customPlace
      ? customPlace.name
      : `Area (${mapCenter.lat.toFixed(2)}, ${mapCenter.lng.toFixed(2)})`;
    const slug = targetName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const center = customPlace
      ? {lat: customPlace.lat, lng: customPlace.lng}
      : mapCenter;

    onDownloadPreset({
      id: `custom-${slug || 'area'}-${customRadiusKm}km`,
      name: targetName,
      province: customPlace ? customPlace.address.split(',').slice(1, 3).join(',').trim() || 'Area Kustom' : 'Area peta saat ini',
      center,
      radiusKm: customRadiusKm,
      zoomLevels: customZooms,
      isCustom: true,
    });
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            Peta di Jam Tangan
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenWatchOfflineMenu}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Watch className="w-3.5 h-3.5" />
          <span>Menu Jam</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto nav-scroll p-4 space-y-5">
        {/* Watch Sync Storage Overview */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <HardDrive className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Penyimpanan {watchName}</span>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {formatBytes(usedBytes)} / {formatBytes(WATCH_STORAGE_LIMIT_BYTES)}
            </span>
          </div>

          <div className="mt-2.5 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{width: `${Math.max(usedBytes > 0 ? 3 : 0, usedPct)}%`}}
            />
          </div>
        </div>

        {/* Custom Area Offline Map Creator (Sragen, Karanganyar, Ngawi, ANY location!) */}
        <div className="rounded-2xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-800/70 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Unduh area kustom (kota / kabupaten / kecamatan)
            </h3>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus-within:border-blue-500">
            <PlaceAutocomplete
              value={customQuery}
              placeholder="Ketik kota, mis. Sragen, Karanganyar, Ngawi..."
              biasCenter={mapCenter}
              onChangeText={setCustomQuery}
              onSelectPlace={(p) => {
                setCustomPlace(p);
                onPreviewCenter?.({lat: p.lat, lng: p.lng});
              }}
              onClear={() => setCustomPlace(null)}
            />
          </div>

          {customPlace ? (
            <div className="flex items-center gap-2 text-[11px] text-blue-700 dark:text-blue-300">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-medium">
                {customPlace.name} ({customPlace.lat.toFixed(3)}, {customPlace.lng.toFixed(3)})
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Atau biarkan kosong untuk mengunduh area peta yang sedang tampil saat ini.
            </p>
          )}

          {/* Radius & Detail controls */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Radius area
              </span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {customRadiusKm} km
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={15}
              step={1}
              value={customRadiusKm}
              onChange={(e) => setCustomRadiusKm(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setZoomMode('standard')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    zoomMode === 'standard'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Standar
                </button>
                <button
                  type="button"
                  onClick={() => setZoomMode('detail')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    zoomMode === 'detail'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Detail
                </button>
              </div>
              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                ~{customEstimate.tileCount} tile · ~{formatBytes(customEstimate.estimatedBytes)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(activeDownloadId)}
            onClick={handleDownloadCustom}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              Unduh {customPlace ? customPlace.name : 'Area Peta Saat Ini'} & Pasang ke Jam
            </span>
          </button>
        </div>

        {/* Active Download / Sync Progress Card */}
        {activeDownloadId && downloadProgress && (
          <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  {downloadProgress.phase === 'syncing'
                    ? `Memasang otomatis ke ${watchName}...`
                    : `Mengunduh tile peta (${downloadProgress.completedTiles}/${downloadProgress.totalTiles})...`}
                </span>
              </div>
              <button
                type="button"
                onClick={onCancelDownload}
                aria-label="Batalkan unduhan"
                className="p-1 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2 h-2 rounded-full bg-emerald-200/70 dark:bg-emerald-900/60 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-200"
                style={{width: `${downloadProgress.percent}%`}}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
              <span>{downloadProgress.percent}%</span>
              <span>{formatBytes(downloadProgress.downloadedBytes)}</span>
            </div>
          </div>
        )}

        {/* Installed Offline Map Regions */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Terpasang di Jam ({installedRegions.length})
          </h3>
          {installedRegions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 px-4 py-5 text-center">
              <WifiOff className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada peta luring yang terpasang di jam. Cari wilayah seperti Sragen, Karanganyar, atau Ngawi di atas.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {installedRegions.map((region) => (
                <div
                  key={region.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusRegion(region)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {region.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        Radius {region.radiusKm} km · {formatBytes(region.sizeBytes)} · {region.tileCount} tile
                      </div>
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Terpasang di jam · Siap luring</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          exportOfflineRegionJson(region, offlineRoutes);
                          onToast(`Paket ${region.name} diekspor (.json) untuk Wear Engine GT 4.`);
                        }}
                        title="Ekspor paket JSON untuk transfer ke Huawei Watch GT 4"
                        aria-label={`Ekspor ${region.name}`}
                        className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer"
                      >
                        <FileJson className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRegion(region)}
                        aria-label={`Hapus peta ${region.name}`}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Offline Routes */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Rute luring di jam ({offlineRoutes.length})
          </h3>
          {offlineRoutes.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 px-1">
              Di menu Rute, tekan &ldquo;Simpan rute ke jam&rdquo; agar rute bisa dinavigasi mandiri tanpa HP.
            </p>
          ) : (
            <div className="space-y-2">
              {offlineRoutes.map((pack) => (
                <div
                  key={pack.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {pack.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {formatDistance(pack.route.distance)} · {formatDuration(pack.route.duration)} · {formatBytes(pack.sizeBytes)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartOfflineRoute(pack)}
                      title="Mulai navigasi luring mandiri di jam"
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Navigation className="w-3 h-3 fill-current" />
                      <span>Luring</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOfflineRoute(pack.id)}
                      aria-label="Hapus rute luring"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Popular Preset Shortcuts */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Pintasan kota besar
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            {OFFLINE_REGION_PRESETS.map((preset) => {
              const isInstalled = installedIds.has(preset.id);
              const isDownloading = activeDownloadId === preset.id;
              return (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {preset.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {preset.province} · Radius {preset.radiusKm} km
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(activeDownloadId) || isInstalled}
                    onClick={() => onDownloadPreset(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isInstalled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 cursor-default'
                        : isDownloading
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white disabled:opacity-50'
                    }`}
                  >
                    {isInstalled ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Terpasang</span>
                      </>
                    ) : isDownloading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Proses</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
