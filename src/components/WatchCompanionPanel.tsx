import {
  Activity,
  ArrowLeft,
  Bell,
  Bluetooth,
  ChevronDown,
  ChevronRight,
  Clock,
  Info,
  Map as MapIcon,
  Maximize2,
  Type,
  Vibrate,
} from 'lucide-react';
import {useState} from 'react';
import {formatBytes} from '../services/offlineMaps';
import {
  isBluetoothSupported,
  requestNotificationPermission,
  requestWatchBluetoothDevice,
  sendTurnNotification,
  triggerHaptic,
} from '../services/watchBridge';
import {
  HudStyle,
  NavigationSession,
  OfflineMapRegion,
  OfflineRoutePack,
  WatchAccentColor,
  WatchEcosystem,
  WatchScreen,
  WatchSettings,
  WatchShape,
} from '../types/navigation';
import {SmartwatchDisplay} from './SmartwatchDisplay';

interface WatchCompanionPanelProps {
  settings: WatchSettings;
  session: NavigationSession | null;
  offlineRegions: OfflineMapRegion[];
  offlineRoutes: OfflineRoutePack[];
  hapticFlash: boolean;
  onUpdateSettings: (patch: Partial<WatchSettings>) => void;
  onTestAlert: () => void;
  onOpenFullscreen: () => void;
  onOpenOfflineMaps: () => void;
  onStartOfflineRoute: (pack: OfflineRoutePack) => void;
  onToast: (message: string) => void;
  onBack: () => void;
}

type CustomizeTab = null | 'mode' | 'color' | 'info' | 'haptic';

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

const ACCENT_COLORS: {hex: WatchAccentColor; label: string}[] = [
  {hex: '#10b981', label: 'Emerald'},
  {hex: '#22d3ee', label: 'Cyan'},
  {hex: '#3b82f6', label: 'Azure'},
  {hex: '#f59e0b', label: 'Amber'},
];

export function WatchCompanionPanel({
  settings,
  session,
  offlineRegions,
  offlineRoutes,
  hapticFlash,
  onUpdateSettings,
  onTestAlert,
  onOpenFullscreen,
  onOpenOfflineMaps,
  onStartOfflineRoute,
  onToast,
  onBack,
}: WatchCompanionPanelProps) {
  const [pairing, setPairing] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<CustomizeTab>(null);

  const totalBytes =
    offlineRegions.reduce((a, b) => a + b.sizeBytes, 0) +
    offlineRoutes.reduce((a, b) => a + b.sizeBytes, 0);

  const handleBluetoothPair = async () => {
    if (!isBluetoothSupported()) {
      onToast(
        'Untuk Huawei Watch GT 4 asli, instal APK + Huawei Wear Engine & HarmonyOS watch app (.hap).',
      );
      return;
    }
    setPairing(true);
    try {
      const device = await requestWatchBluetoothDevice();
      onUpdateSettings({connectedDeviceName: device.name});
      onToast(`Terhubung ke ${device.name}`);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (!msg.toLowerCase().includes('cancel')) {
        onToast('Gagal memindai perangkat Bluetooth.');
      }
    } finally {
      setPairing(false);
    }
  };

  const handleToggleNotifications = async () => {
    if (settings.notificationsEnabled) {
      onUpdateSettings({notificationsEnabled: false});
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      onUpdateSettings({notificationsEnabled: true});
      await sendTurnNotification(
        '→ 150 m · Jl. Sukowati',
        'Mirroring notifikasi belokan ke HUAWEI WATCH GT 4 aktif.',
      );
      onToast('Notifikasi belokan aktif. Pastikan JalanKu diaktifkan di Huawei Health.');
    } else {
      onToast('Izin notifikasi ditolak. Aktifkan di pengaturan HP/browser.');
    }
  };

  const handleTestNotification = async () => {
    const perm = await requestNotificationPermission();
    if (perm !== 'granted') {
      onToast('Izinkan notifikasi terlebih dahulu.');
      return;
    }
    const sent = await sendTurnNotification(
      '→ 150 m · Jl. Sukowati',
      'Belok kanan lalu tetap di jalur kiri.',
    );
    triggerHaptic([120, 60, 120]);
    onTestAlert();
    onToast(
      sent
        ? 'Tes notifikasi dikirim! Cek layar HUAWEI WATCH GT 4.'
        : 'Gagal mengirim notifikasi.',
    );
  };

  return (
    <div className="flex flex-col h-full bg-neutral-950 text-white">
      {/* Header matching screenshots */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-white/8">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-10 h-10 -ml-1 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-white truncate">
            Tampilan di jam tangan
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenFullscreen}
          title="Mode layar penuh jam"
          aria-label="Buka layar penuh jam"
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer shrink-0"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Scroll Area */}
      <div className="flex-1 overflow-y-auto nav-scroll px-4 pb-5 pt-3 space-y-4">
        {/* Watch Preview Studio Card (matching Screenshots 1 & 2) */}
        <div className="rounded-3xl bg-gradient-to-b from-neutral-800/80 via-neutral-900 to-neutral-900 border border-white/10 p-4 flex flex-col items-center">
          <SmartwatchDisplay
            settings={settings}
            session={session}
            offlineRegions={offlineRegions}
            offlineRoutes={offlineRoutes}
            hapticFlash={hapticFlash}
            scale="compact"
            showStylePreviewWhenIdle
            onChangeScreen={(screen) => onUpdateSettings({screen})}
            onStartOfflineRoute={onStartOfflineRoute}
          />

          {/* Primary 3-mode Switcher: Teks | Peta | HUD */}
          <div className="mt-4 w-full grid grid-cols-3 gap-1 p-1 rounded-full bg-black/50 border border-white/10">
            {(
              [
                {id: 'text', label: 'Teks'},
                {id: 'map', label: 'Peta'},
                {id: 'hud', label: 'HUD'},
              ] as {id: WatchScreen; label: string}[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onUpdateSettings({screen: tab.id})}
                className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  settings.screen === tab.id
                    ? 'bg-neutral-600 text-white shadow'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Sub-style picker when HUD is active: Rambu batas | Gaya 2 | Gaya 3 */}
          {settings.screen === 'hud' && (
            <div className="mt-2.5 w-full grid grid-cols-3 gap-1 p-1 rounded-full bg-black/40 border border-white/8">
              {(
                [
                  {id: 'signs', label: 'Rambu batas'},
                  {id: 'style2', label: 'Gaya 2'},
                  {id: 'style3', label: 'Gaya 3'},
                ] as {id: HudStyle; label: string}[]
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onUpdateSettings({hudStyle: st.id})}
                  className={`py-1.5 px-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap truncate ${
                    settings.hudStyle === st.id
                      ? 'bg-neutral-600 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}

          {/* Device Model Dropdown Chip */}
          <div className="relative mt-3">
            <button
              type="button"
              onClick={() => setModelPickerOpen((prev) => !prev)}
              className="px-4 py-2 rounded-full bg-black/55 border border-white/12 text-xs font-bold tracking-wide text-white inline-flex items-center gap-2 hover:bg-black/75 transition-colors cursor-pointer"
            >
              <span className="w-3 h-3 rounded-full border-2 border-white shrink-0" />
              <span>{settings.watchModel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
            </button>

            {modelPickerOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-1.5 w-56 rounded-2xl bg-neutral-900 border border-white/15 shadow-2xl overflow-hidden z-30">
                {WATCH_MODELS.map((m) => (
                  <button
                    key={m.model}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({
                        watchModel: m.model,
                        ecosystem: m.ecosystem,
                        shape: m.shape,
                      });
                      setModelPickerOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                      settings.watchModel === m.model
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-neutral-200 hover:bg-white/10'
                    }`}
                  >
                    {m.model}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* "Peta di jam tangan" Card matching Screenshots */}
        <button
          type="button"
          onClick={onOpenOfflineMaps}
          className="w-full rounded-2xl bg-neutral-900 hover:bg-neutral-800/90 border border-white/10 px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <MapIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">
                Peta di jam tangan
              </div>
              <div className="text-xs text-neutral-400 font-mono tabular-nums mt-0.5">
                {offlineRegions.length} wilayah · {formatBytes(totalBytes)}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
        </button>

        {/* "Sesuaikan" 2x2 Grid matching Screenshots */}
        <div>
          <h3 className="text-sm font-bold text-white mb-2.5 px-0.5">Sesuaikan</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSheet(activeSheet === 'mode' ? null : 'mode')}
              className={`rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                activeSheet === 'mode'
                  ? 'bg-neutral-800 border-blue-500/70'
                  : 'bg-neutral-900 hover:bg-neutral-800/80 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white">
                  <MapIcon className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="mt-2.5 text-xs font-semibold text-white">
                Mode & peta
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet(activeSheet === 'color' ? null : 'color')}
              className={`rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                activeSheet === 'color'
                  ? 'bg-neutral-800 border-amber-500/70'
                  : 'bg-neutral-900 hover:bg-neutral-800/80 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-full bg-amber-500 flex items-center justify-center text-white">
                  <Type className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="mt-2.5 text-xs font-semibold text-white">
                Teks & warna
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet(activeSheet === 'info' ? null : 'info')}
              className={`rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                activeSheet === 'info'
                  ? 'bg-neutral-800 border-teal-500/70'
                  : 'bg-neutral-900 hover:bg-neutral-800/80 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-full bg-teal-600 flex items-center justify-center text-white">
                  <Clock className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="mt-2.5 text-xs font-semibold text-white">
                Info
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet(activeSheet === 'haptic' ? null : 'haptic')}
              className={`rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                activeSheet === 'haptic'
                  ? 'bg-neutral-800 border-rose-500/70'
                  : 'bg-neutral-900 hover:bg-neutral-800/80 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-full bg-rose-600 flex items-center justify-center text-white">
                  <Activity className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="mt-2.5 text-xs font-semibold text-white">
                Getaran
              </div>
            </button>
          </div>
        </div>

        {/* Inline Expanded Customization Sheet */}
        {activeSheet === 'mode' && (
          <div className="rounded-2xl bg-neutral-900 border border-white/10 p-3.5 space-y-3">
            <div className="text-xs font-bold text-white">Bentuk & Layar Jam</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['round', 'square', 'band'] as WatchShape[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdateSettings({shape: s})}
                  className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    settings.shape === s
                      ? 'bg-blue-600 text-white'
                      : 'bg-black/40 text-neutral-400 hover:text-white'
                  }`}
                >
                  {s === 'round' ? 'Bulat' : s === 'square' ? 'Kotak' : 'Band'}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Mode OLED AOD (Redup)</span>
              <input
                type="checkbox"
                checked={settings.aodMode}
                onChange={(e) => onUpdateSettings({aodMode: e.target.checked})}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Tampilkan jam mengambang saat navigasi</span>
              <input
                type="checkbox"
                checked={settings.showFloatingWatch}
                onChange={(e) => onUpdateSettings({showFloatingWatch: e.target.checked})}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
          </div>
        )}

        {activeSheet === 'color' && (
          <div className="rounded-2xl bg-neutral-900 border border-white/10 p-3.5 space-y-3">
            <div className="text-xs font-bold text-white">Warna Aksen Jalur & HUD</div>
            <div className="flex items-center gap-2.5">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onUpdateSettings({accentColor: c.hex})}
                  title={c.label}
                  className={`w-9 h-9 rounded-full cursor-pointer transition-transform ${
                    settings.accentColor === c.hex
                      ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-neutral-900'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{backgroundColor: c.hex}}
                />
              ))}
            </div>
          </div>
        )}

        {activeSheet === 'info' && (
          <div className="rounded-2xl bg-neutral-900 border border-white/10 p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-white mb-1">Elemen Info di Jam</div>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Tampilkan jam digital</span>
              <input
                type="checkbox"
                checked={settings.showClock}
                onChange={(e) => onUpdateSettings({showClock: e.target.checked})}
                className="w-4 h-4 accent-teal-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Tampilkan speedometer (km/j)</span>
              <input
                type="checkbox"
                checked={settings.showSpeed}
                onChange={(e) => onUpdateSettings({showSpeed: e.target.checked})}
                className="w-4 h-4 accent-teal-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Tampilkan rambu batas kecepatan</span>
              <input
                type="checkbox"
                checked={settings.showSpeedLimit}
                onChange={(e) => onUpdateSettings({showSpeedLimit: e.target.checked})}
                className="w-4 h-4 accent-teal-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span>Tampilkan ETA & sisa jarak</span>
              <input
                type="checkbox"
                checked={settings.showEta}
                onChange={(e) => onUpdateSettings({showEta: e.target.checked})}
                className="w-4 h-4 accent-teal-500"
              />
            </label>
            <div className="pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-neutral-300">Batas kecepatan</span>
                <span className="font-mono font-bold text-amber-400 tabular-nums">
                  {settings.speedLimitKmh} km/j
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={120}
                step={10}
                value={settings.speedLimitKmh}
                onChange={(e) => onUpdateSettings({speedLimitKmh: Number(e.target.value)})}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {activeSheet === 'haptic' && (
          <div className="rounded-2xl bg-neutral-900 border border-white/10 p-3.5 space-y-3">
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Vibrate className="w-4 h-4 text-rose-400" />
                <span>Getaran sebelum belok</span>
              </span>
              <input
                type="checkbox"
                checked={settings.hapticEnabled}
                onChange={(e) => onUpdateSettings({hapticEnabled: e.target.checked})}
                className="w-4 h-4 accent-rose-500"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-400">Jarak pemicu</span>
              <div className="flex gap-1">
                {([100, 200, 300] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateSettings({hapticDistanceMeters: m})}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold cursor-pointer tabular-nums ${
                      settings.hapticDistanceMeters === m
                        ? 'bg-rose-600 text-white'
                        : 'bg-black/40 text-neutral-400'
                    }`}
                  >
                    {m} m
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-xs text-neutral-200 cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-400" />
                <span>Mirroring notifikasi belokan</span>
              </span>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={handleToggleNotifications}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic([120, 60, 120]);
                  onTestAlert();
                  onToast('Uji getar dikirim.');
                }}
                className="py-2 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Uji Getar
              </button>
              <button
                type="button"
                onClick={() => void handleTestNotification()}
                className="py-2 px-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                Tes Notif GT 4
              </button>
            </div>
          </div>
        )}

        {/* Pairing Button & Honest GT 4 Hardware Note */}
        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            onClick={handleBluetoothPair}
            disabled={pairing}
            className="w-full py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bluetooth className="w-4 h-4" />
            <span>
              {settings.connectedDeviceName
                ? `Terhubung: ${settings.connectedDeviceName}`
                : pairing
                  ? 'Memindai...'
                  : 'Hubungkan Jam via Bluetooth'}
            </span>
          </button>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-neutral-300 leading-relaxed">
              <strong className="text-white">Tanpa DevEco Studio:</strong> Build APK dari GitHub Actions, lalu aktifkan notifikasi <strong className="text-white">JalanKu</strong> di aplikasi <strong className="text-white">Huawei Health</strong>. Petunjuk belokan (→ 150 m) & getaran otomatis diteruskan ke <strong className="text-white">HUAWEI WATCH GT 4</strong>. (Untuk tampilan peta/HUD penuh di jam tetap butuh Wear Engine & <code className="font-mono text-amber-300">harmonyos-gt4/</code>.)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
