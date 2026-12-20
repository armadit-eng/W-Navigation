interface CapacitorLocalNotificationsPlugin {
  requestPermissions: () => Promise<{display: 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied'}>;
  checkPermissions: () => Promise<{display: 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied'}>;
  createChannel: (channel: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    visibility?: number;
    vibration?: boolean;
    lights?: boolean;
  }) => Promise<void>;
  schedule: (options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId?: string;
      smallIcon?: string;
      ongoing?: boolean;
      autoCancel?: boolean;
      group?: string;
    }>;
  }) => Promise<void>;
  cancel: (options: {notifications: Array<{id: number}>}) => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    LocalNotifications?: CapacitorLocalNotificationsPlugin;
  };
}

const NAV_CHANNEL_ID = 'jalanku-nav';
const TURN_NOTIFICATION_ID = 9001;
let channelReady = false;

function getNativeLocalNotifications(): CapacitorLocalNotificationsPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as Window & {Capacitor?: CapacitorGlobal}).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.LocalNotifications ?? null;
}

export function isNativeAndroidApk(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as Window & {Capacitor?: CapacitorGlobal}).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap.getPlatform?.() === 'android');
}

export function getManeuverArrowGlyph(type: string, modifier?: string): string {
  const mod = (modifier ?? '').toLowerCase();
  if (type === 'arrive') return '⚑';
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout' || type === 'exit rotary') {
    return '↻';
  }
  if (mod === 'uturn') return '↺';
  if (mod === 'sharp left' || mod === 'left') return '←';
  if (mod === 'slight left') return '↖';
  if (mod === 'sharp right' || mod === 'right') return '→';
  if (mod === 'slight right') return '↗';
  return '↑';
}

export function triggerHaptic(pattern: number | number[] = [120, 60, 120]): boolean {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export function isBluetoothSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'bluetooth' in navigator &&
    typeof (navigator as Navigator & {bluetooth?: {requestDevice?: unknown}}).bluetooth
      ?.requestDevice === 'function'
  );
}

export async function requestWatchBluetoothDevice(): Promise<{
  name: string;
  id: string;
}> {
  if (!isBluetoothSupported()) {
    throw new Error(
      'Web Bluetooth tidak didukung di browser ini. Gunakan mode mirroring notifikasi via Huawei Health.',
    );
  }
  const nav = navigator as Navigator & {
    bluetooth: {
      requestDevice: (opts: {
        acceptAllDevices: boolean;
        optionalServices?: string[];
      }) => Promise<{name?: string; id: string}>;
    };
  };
  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: ['battery_service', 'device_information'],
  });
  return {
    name: device.name || 'Smartwatch Bluetooth',
    id: device.id,
  };
}

async function ensureTurnNotificationChannel(): Promise<void> {
  if (channelReady) return;
  const plugin = getNativeLocalNotifications();
  if (!plugin) return;
  try {
    await plugin.createChannel({
      id: NAV_CHANNEL_ID,
      name: 'Navigasi Belokan JalanKu',
      description: 'Notifikasi petunjuk belokan untuk diteruskan ke Huawei Watch GT 4 lewat Huawei Health',
      importance: 4, // High: head-up & immediate smartwatch mirroring
      visibility: 1, // Public: visible on lockscreen so watch mirrors immediately
      vibration: true,
      lights: true,
    });
    channelReady = true;
  } catch {
    // Channel may already exist or not supported on older Android
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  const nativePlugin = getNativeLocalNotifications();
  if (nativePlugin) {
    try {
      const current = await nativePlugin.checkPermissions();
      if (current.display === 'granted') {
        await ensureTurnNotificationChannel();
        return 'granted';
      }
      const res = await nativePlugin.requestPermissions();
      if (res.display === 'granted') {
        await ensureTurnNotificationChannel();
        return 'granted';
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export async function sendTurnNotification(title: string, body: string): Promise<boolean> {
  const nativePlugin = getNativeLocalNotifications();
  if (nativePlugin) {
    try {
      await ensureTurnNotificationChannel();
      await nativePlugin.schedule({
        notifications: [
          {
            id: TURN_NOTIFICATION_ID,
            title,
            body,
            channelId: NAV_CHANNEL_ID,
            autoCancel: true,
            group: 'jalanku-navigation',
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      tag: 'jalanku-turn-alert',
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

export async function clearTurnNotification(): Promise<void> {
  const nativePlugin = getNativeLocalNotifications();
  if (!nativePlugin) return;
  try {
    await nativePlugin.cancel({notifications: [{id: TURN_NOTIFICATION_ID}]});
  } catch {
    // Ignore
  }
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

let activeWakeLock: WakeLockSentinelLike | null = null;

export async function acquireWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
  try {
    const wl = (
      navigator as Navigator & {
        wakeLock: {request: (type: 'screen') => Promise<WakeLockSentinelLike>};
      }
    ).wakeLock;
    activeWakeLock = await wl.request('screen');
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  try {
    await activeWakeLock?.release();
  } catch {
    // Ignore
  } finally {
    activeWakeLock = null;
  }
}
