import {
  ArrowLeft,
  Bell,
  Bluetooth,
  Gauge,
  Maximize2,
  Moon,
  Smartphone,
  Vibrate,
  Watch,
} from 'lucide-react';
import {useState} from 'react';
import {
  isBluetoothSupported,
  requestNotificationPermission,
  requestWatchBluetoothDevice,
  sendTurnNotification,
  triggerHaptic,
} from '../services/watchBridge';
import {
  NavigationSession,
  WatchEcosystem,
  WatchSettings,
  WatchShape,
} from '../types/navigation';
import {SmartwatchDisplay} from './SmartwatchDisplay';

interface WatchCompanionPanelProps {
  settings: WatchSettings;
  session: NavigationSession | null;
  hapticFlash: boolean;
  onUpdateSettings: (patch: Partial<WatchSettings>) => void;
  onTestAlert: () => void;
  onOpenFullscreen: () => void;
  onToast: (message: string) => void;
  onBack: () => void;
}

const ECOSYSTEMS: {id: WatchEcosystem; label: string; sub: string}[] = [
  {id: 'huawei', label: 'Huawei Watch', sub: 'HarmonyOS / Health'},
  {id: 'amazfit', label: 'Amazfit', sub: 'Zepp OS'},
  {id: 'xiaomi', label: 'Xiaomi / Redmi', sub: 'Vela / Mi Fitness'},
  {id: 'wearos', label: 'Wear OS', sub: 'Pixel / Galaxy Watch'},
];

const SHAPES: {id: WatchShape; label: string}[] = [
  {id: 'round', label: 'Bulat'},
  {id: 'square', label: 'Kotak'},
  {id: 'band', label: 'Band'},
];

export function WatchCompanionPanel({
  settings,
  session,
  hapticFlash,
  onUpdateSettings,
  onTestAlert,
  onOpenFullscreen,
  onToast,
  onBack,
}: WatchCompanionPanelProps) {
  const [pairing, setPairing] = useState(false);

  const handleBluetoothPair = async () => {
    if (!isBluetoothSupported()) {
      onToast('Web Bluetooth tidak tersedia di browser ini. Gunakan mode pratinjau jam.');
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
        onToast('Gagal menghubungkan perangkat Bluetooth.');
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
      sendTurnNotification('JalanKu Jam Tangan', 'Mirroring notifikasi belokan aktif.');
      onToast('Notifikasi belokan diaktifkan.');
    } else {
      onToast('Izin notifikasi ditolak oleh browser.');
    }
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
            Pendamping Jam Tangan
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenFullscreen}
          title="Tampilkan jam layar penuh"
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Fullscreen</span>
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto nav-scroll p-4 space-y-5">
        {/* Live Interactive Watch Preview */}
        <div className="rounded-2xl bg-slate-100/90 dark:bg-slate-950/70 py-5 px-3 flex flex-col items-center border border-slate-200/70 dark:border-slate-800">
          <SmartwatchDisplay
            settings={settings}
            session={session}
            hapticFlash={hapticFlash}
            scale="compact"
            onChangeScreen={(screen) => onUpdateSettings({screen})}
          />
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleBluetoothPair}
              disabled={pairing}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>
                {settings.connectedDeviceName
                  ? settings.connectedDeviceName
                  : pairing
                    ? 'Memindai...'
                    : 'Hubungkan Bluetooth'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic([120, 60, 120]);
                if (settings.notificationsEnabled) {
                  sendTurnNotification('200 m · Belok kanan', 'Jl. M.H. Thamrin');
                }
                onTestAlert();
                onToast('Sinyal getar uji coba dikirim ke jam.');
              }}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              Uji Getar
            </button>
          </div>
        </div>

        {/* Shape Picker */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Bentuk layar jam
          </h3>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onUpdateSettings({shape: s.id})}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  settings.shape === s.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ecosystem Selector */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Ekosistem smartwatch
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {ECOSYSTEMS.map((eco) => {
              const active = settings.ecosystem === eco.id;
              return (
                <button
                  key={eco.id}
                  type="button"
                  onClick={() => onUpdateSettings({ecosystem: eco.id})}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/35 border-blue-300 dark:border-blue-800'
                      : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {eco.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {eco.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Guidance & Sync Toggles */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <Watch className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Jam mengambang saat navigasi
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tampilkan layar jam live di atas peta
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showFloatingWatch}
              onChange={(e) => onUpdateSettings({showFloatingWatch: e.target.checked})}
              className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <Vibrate className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Getaran sebelum belok
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Getar pada jarak {settings.hapticDistanceMeters} m sebelum belokan
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.hapticEnabled}
              onChange={(e) => onUpdateSettings({hapticEnabled: e.target.checked})}
              className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
            />
          </label>

          {settings.hapticEnabled && (
            <div className="px-3.5 py-2.5 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Jarak pemicu getar
              </span>
              <div className="flex items-center gap-1">
                {([100, 200, 300] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateSettings({hapticDistanceMeters: m})}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold cursor-pointer tabular-nums ${
                      settings.hapticDistanceMeters === m
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m} m
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="px-3.5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Gauge className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Peringatan batas kecepatan
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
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
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <Moon className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Mode OLED AOD (Redup)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Hemat daya baterai layar saat berkendara
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.aodMode}
              onChange={(e) => onUpdateSettings({aodMode: e.target.checked})}
              className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Layar tetap menyala (Wake Lock)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cegah layar tidur selama navigasi aktif
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.keepScreenAwake}
              onChange={(e) => onUpdateSettings({keepScreenAwake: e.target.checked})}
              className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Mirroring notifikasi belokan
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Kirim notifikasi browser untuk tiap belokan
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={handleToggleNotifications}
              className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
