// Starter HarmonyOS Lite Wearable JS logic for HUAWEI WATCH GT 4.
// Pair with Android companion app using Huawei Wear Engine SDK (com.huawei.hms:wearengine)
// to send JSON turn-by-turn payloads and offline route packs (exported from JalanKu .json).

import vibrator from '@system.vibrator';
import storage from '@system.storage';
// import interconnect from '@system.interconnect'; // Uncomment inside DevEco Studio

const ARROW_MAP = {
  straight: '↑',
  left: '←',
  right: '→',
  'sharp left': '↙',
  'sharp right': '↘',
  'slight left': '↖',
  'slight right': '↗',
  uturn: '↺',
  arrive: '★',
};

export default {
  data: {
    clock: '12:00',
    modeLabel: 'Siap',
    arrowGlyph: '↑',
    distanceText: '-- m',
    streetName: 'Menunggu HP...',
    speedLimit: '50',
    speedKmh: '0',
    etaText: 'JalanKu GT 4',
    offlineMenu: false,
    offlineCount: 0,
    offlineRouteName: '',
    toggleLabel: 'Menu Luring',
  },

  onInit() {
    this.updateClock();
    this.loadOfflineMeta();
    this.initInterconnect();
  },

  updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.clock = `${hh}:${mm}`;
  },

  loadOfflineMeta() {
    storage.get({
      key: 'jalanku_offline_route',
      success: (raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          this.offlineCount = parsed.routes ? parsed.routes.length : 0;
          if (this.offlineCount > 0) {
            this.offlineRouteName = parsed.routes[0].name || 'Rute Tersimpan';
          }
        } catch (e) {
          this.offlineCount = 0;
        }
      },
    });
  },

  initInterconnect() {
    // Inside Huawei DevEco Studio, uncomment @system.interconnect to receive
    // P2P JSON packets from the Android Wear Engine companion app:
    //
    // this.conn = interconnect.instance();
    // this.conn.onmessage = (res) => {
    //   const payload = JSON.parse(res.data);
    //   if (payload.type === 'nav_update') {
    //     this.handleNavUpdate(payload);
    //   } else if (payload.type === 'offline_pack') {
    //     storage.set({ key: 'jalanku_offline_route', value: JSON.stringify(payload) });
    //     this.loadOfflineMeta();
    //   }
    // };
  },

  handleNavUpdate(payload) {
    this.updateClock();
    this.modeLabel = payload.offline ? 'Luring' : 'Live';
    this.arrowGlyph = ARROW_MAP[payload.maneuver] || '↑';
    this.distanceText = payload.distanceText || '-- m';
    this.streetName = payload.street || '';
    this.speedLimit = String(payload.speedLimit || 50);
    this.speedKmh = String(Math.round(payload.speedKmh || 0));
    this.etaText = payload.etaText || '';

    if (payload.vibrate) {
      vibrator.vibrate({ mode: 'short' });
    }
  },

  toggleOfflineMenu() {
    this.offlineMenu = !this.offlineMenu;
    this.toggleLabel = this.offlineMenu ? 'Tampilan HUD' : 'Menu Luring';
  },
};
