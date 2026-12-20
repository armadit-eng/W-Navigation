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
      'Web Bluetooth tidak didukung di browser ini. Gunakan Chrome/Edge atau jalankan pratinjau langsung.',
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

export async function requestNotificationPermission(): Promise<NotificationPermission> {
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

export function sendTurnNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      tag: 'jalanku-turn-alert',
      silent: true,
    });
    return true;
  } catch {
    return false;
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
