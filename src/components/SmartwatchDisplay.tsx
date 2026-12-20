import {
  Activity,
  Map as MapIcon,
  Maximize2,
  Navigation,
  Pause,
  Play,
  Smartphone,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {formatBytes} from '../services/offlineMaps';
import {formatDistance, formatDuration, formatEta} from '../services/routing';
import {
  NavigationSession,
  OfflineMapRegion,
  OfflineRoutePack,
  WatchScreen,
  WatchSettings,
} from '../types/navigation';
import {ManeuverIcon} from './ManeuverIcon';
import {WatchHudView} from './WatchHudView';
import {WatchMiniMap} from './WatchMiniMap';

interface SmartwatchDisplayProps {
  settings: WatchSettings;
  session: NavigationSession | null;
  offlineRegions?: OfflineMapRegion[];
  offlineRoutes?: OfflineRoutePack[];
  hapticFlash: boolean;
  scale?: 'compact' | 'large';
  showStylePreviewWhenIdle?: boolean;
  onChangeScreen: (screen: WatchScreen) => void;
  onStartOfflineRoute?: (pack: OfflineRoutePack) => void;
  onStartOfflineRegionPreview?: (region: OfflineMapRegion) => void;
  onTogglePhoneDisconnect?: () => void;
  onToggleVoice?: () => void;
  onTogglePause?: () => void;
  onEndNavigation?: () => void;
  onOpenFullscreen?: () => void;
  onClose?: () => void;
}

const PREVIEW_GEOMETRY = [
  {lat: -6.2088, lng: 106.8456},
  {lat: -6.2072, lng: 106.8456},
  {lat: -6.2072, lng: 106.8474},
  {lat: -6.2054, lng: 106.8474},
];

export function SmartwatchDisplay({
  settings,
  session,
  offlineRegions = [],
  offlineRoutes = [],
  hapticFlash,
  scale = 'compact',
  showStylePreviewWhenIdle = false,
  onChangeScreen,
  onStartOfflineRoute,
  onStartOfflineRegionPreview,
  onTogglePhoneDisconnect,
  onToggleVoice,
  onTogglePause,
  onEndNavigation,
  onOpenFullscreen,
  onClose,
}: SmartwatchDisplayProps) {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const isLarge = scale === 'large';
  const isRound = settings.shape === 'round';
  const isBand = settings.shape === 'band';

  const hasActiveSession = Boolean(session?.active);
  const activeStep = hasActiveSession && session
    ? session.route.steps[session.currentStepIndex] ??
      session.route.steps[session.route.steps.length - 1]
    : null;
  const nextStep =
    hasActiveSession && session && session.currentStepIndex + 1 < session.route.steps.length
      ? session.route.steps[session.currentStepIndex + 1]
      : null;

  const isStandalone = Boolean(session?.isOfflineStandalone || session?.phoneDisconnected);

  // Unified data source: real active session OR idle style preview inside Watch Studio
  const usePreview = !hasActiveSession && showStylePreviewWhenIdle;
  const speedKmh = hasActiveSession && session ? session.currentSpeedKmh : 47;
  const distToTurn = hasActiveSession && session ? session.distanceToNextTurn : 150;
  const remDist = hasActiveSession && session ? session.remainingDistance : 3400;
  const remDur = hasActiveSession && session ? session.remainingDuration : 420;
  const progressFrac = hasActiveSession && session ? session.progressFraction : 0.42;
  const heading = hasActiveSession && session ? session.currentHeading : 0;
  const streetName =
    hasActiveSession && activeStep
      ? activeStep.streetName || activeStep.instruction
      : 'Pratinjau HUD';
  const maneuverType = hasActiveSession && activeStep ? activeStep.type : 'turn';
  const maneuverModifier = hasActiveSession && activeStep ? activeStep.modifier : 'right';
  const isOverSpeed = (hasActiveSession || usePreview) && speedKmh > settings.speedLimitKmh;

  const dim = isBand
    ? isLarge
      ? {w: 196, h: 368}
      : {w: 150, h: 282}
    : isRound
      ? isLarge
        ? {w: 308, h: 308}
        : {w: 222, h: 222}
      : isLarge
        ? {w: 280, h: 326}
        : {w: 210, h: 244};

  const screenRadius = isRound
    ? 'rounded-full'
    : isBand
      ? 'rounded-[48px]'
      : 'rounded-[40px]';

  const bezelPadding = isLarge ? 'p-3.5' : 'p-2';

  const renderOfflineMenu = () => (
    <div className="h-full w-full flex flex-col bg-black text-white px-4 pt-5 pb-9 overflow-hidden">
      <div className="text-center shrink-0">
        <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-amber-400">
          <WifiOff className="w-3 h-3" />
          <span>Menu Luring</span>
        </div>
        <div className="text-[10px] text-slate-300 font-medium mt-0.5 tabular-nums">
          {offlineRegions.length} peta · {offlineRoutes.length} rute
        </div>
      </div>

      <div className="mt-2 flex-1 overflow-y-auto no-scrollbar space-y-1.5 w-full max-w-[96%] mx-auto">
        {offlineRoutes.map((pack) => (
          <button
            key={pack.id}
            type="button"
            onClick={() => onStartOfflineRoute?.(pack)}
            className="w-full px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-left transition-colors cursor-pointer"
          >
            <div className="text-[10px] font-bold text-emerald-300 truncate">
              {pack.destination.name}
            </div>
            <div className="text-[9px] font-mono text-slate-300 mt-0.5 tabular-nums">
              {formatDistance(pack.route.distance)} · Mandiri tanpa HP
            </div>
          </button>
        ))}

        {offlineRegions.map((region) => (
          <button
            key={region.id}
            type="button"
            onClick={() => onStartOfflineRegionPreview?.(region)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-left transition-colors cursor-pointer"
          >
            <div className="text-[10px] font-semibold text-white truncate">
              {region.name}
            </div>
            <div className="text-[9px] font-mono text-slate-400 tabular-nums">
              {formatBytes(region.sizeBytes)} · Terpasang
            </div>
          </button>
        ))}

        {offlineRegions.length === 0 && offlineRoutes.length === 0 && (
          <div className="py-5 px-2 text-center">
            <p className="text-[10px] text-slate-400 leading-snug">
              Unduh area peta (Sragen, Ngawi, dll.) agar muncul di menu luring jam.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderScreenContent = () => {
    if (settings.screen === 'offline') {
      return renderOfflineMenu();
    }

    if (!hasActiveSession && !usePreview) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center px-5 pb-5 text-center bg-black text-white">
          <div className="font-mono text-3xl font-bold tracking-tight tabular-nums text-white/95">
            {clockText}
          </div>
          <div className="mt-2 w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Navigation className="w-5 h-5" />
          </div>
          <div className="mt-2 text-xs font-semibold text-white/90">
            Siap Navigasi
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 leading-snug max-w-[140px]">
            {offlineRegions.length > 0
              ? `${offlineRegions.length} peta luring terpasang`
              : settings.watchModel}
          </p>
        </div>
      );
    }

    if (hasActiveSession && session?.arrived) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center px-4 text-center bg-black text-white">
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <ManeuverIcon type="arrive" className="w-6 h-6" />
          </div>
          <div className="mt-2 text-sm font-bold text-emerald-400">Tiba</div>
          <p className="mt-1 text-[11px] text-slate-200 line-clamp-2 max-w-[150px]">
            {session.destination.name}
          </p>
          {onEndNavigation && (
            <button
              type="button"
              onClick={onEndNavigation}
              className="mt-3 px-4 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-500 cursor-pointer"
            >
              Selesai
            </button>
          )}
        </div>
      );
    }

    // Mode: HUD (matching Screenshot 1 for HUAWEI WATCH GT 4)
    if (settings.screen === 'hud') {
      return (
        <WatchHudView
          hudStyle={settings.hudStyle}
          settings={settings}
          clockText={clockText}
          speedKmh={speedKmh}
          distanceToNextTurn={distToTurn}
          remainingDistance={remDist}
          remainingDuration={remDur}
          progressFraction={progressFrac}
          heading={heading}
          streetName={streetName}
          maneuverType={maneuverType}
          maneuverModifier={maneuverModifier}
          isStandalone={isStandalone}
          isLarge={isLarge}
        />
      );
    }

    // Mode: Peta (matching Screenshot 2 for HUAWEI WATCH GT 4)
    if (settings.screen === 'map') {
      const geo = hasActiveSession && session ? session.route.geometry : PREVIEW_GEOMETRY;
      const curPos = hasActiveSession && session ? session.currentPosition : PREVIEW_GEOMETRY[1];
      const nextLoc = hasActiveSession && session ? (nextStep?.location ?? session.destination) : PREVIEW_GEOMETRY[2];

      return (
        <div className="relative h-full w-full bg-black overflow-hidden">
          <WatchMiniMap
            geometry={geo}
            currentPosition={curPos}
            heading={heading}
            nextTurnLocation={nextLoc}
            width={dim.w}
            height={dim.h}
            aodMode={settings.aodMode}
            roundClip={isRound}
            routeColor={settings.accentColor === '#10b981' ? '#3b82f6' : settings.accentColor}
          />

          {/* Left Speed Limit + Speedometer badges matching Screenshot 2 */}
          <div className="absolute left-3 bottom-10 z-10 flex flex-col items-center gap-1">
            {settings.showSpeedLimit && (
              <div className="w-8 h-8 rounded-full bg-white border-[3px] border-rose-600 flex items-center justify-center shadow">
                <span className="font-mono text-[10px] font-extrabold text-slate-950 tabular-nums leading-none">
                  {settings.speedLimitKmh}
                </span>
              </div>
            )}
            {settings.showSpeed && (
              <div
                className={`w-8 h-8 rounded-full flex flex-col items-center justify-center shadow ${
                  isOverSpeed ? 'bg-rose-600' : 'bg-blue-600'
                }`}
              >
                <span className="font-mono text-[10px] font-extrabold text-white tabular-nums leading-none">
                  {Math.round(speedKmh)}
                </span>
                <span className="text-[6px] text-blue-100 leading-none">km/j</span>
              </div>
            )}
          </div>

          {/* Top turn distance overlay */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/80 border border-white/15 backdrop-blur-sm">
            {isStandalone && <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />}
            <ManeuverIcon
              type={maneuverType}
              modifier={maneuverModifier}
              className="w-3.5 h-3.5 text-white shrink-0"
            />
            <span className="font-mono text-[10.5px] font-bold text-white tabular-nums whitespace-nowrap">
              {formatDistance(distToTurn)}
            </span>
          </div>

          {settings.showEta && (
            <div className="absolute bottom-7 left-1/2 -translate-x-1/2 text-[9px] font-mono text-white/90 bg-black/75 px-2 py-0.5 rounded-full tabular-nums whitespace-nowrap">
              {formatDuration(remDur)} · {formatEta(remDur)}
            </div>
          )}
        </div>
      );
    }

    // Mode: Teks (clean high-contrast Google Maps-like turn-by-turn text card + wrist actions)
    return (
      <div
        className={`h-full w-full flex flex-col items-center justify-between py-4 px-4 pb-8 text-center bg-black transition-opacity ${
          settings.aodMode ? 'text-white/75' : 'text-white'
        }`}
      >
        <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
          {isStandalone ? (
            <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
              <WifiOff className="w-2.5 h-2.5" />
              <span>LURING</span>
            </span>
          ) : settings.showClock ? (
            <span>{clockText}</span>
          ) : null}
          {settings.showSpeed && (
            <>
              <span aria-hidden="true">·</span>
              <span className={isOverSpeed ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                {Math.round(speedKmh)} km/j
              </span>
            </>
          )}
        </div>

        <div className="flex flex-col items-center min-w-0 w-full">
          <div
            className={`${
              isLarge ? 'w-14 h-14' : 'w-11 h-11'
            } rounded-2xl flex items-center justify-center`}
            style={{
              backgroundColor: settings.aodMode ? 'rgba(255,255,255,0.1)' : settings.accentColor,
              color: settings.aodMode ? '#fff' : '#000',
            }}
          >
            <ManeuverIcon
              type={maneuverType}
              modifier={maneuverModifier}
              className={isLarge ? 'w-9 h-9' : 'w-7 h-7'}
            />
          </div>

          <div
            className={`mt-1.5 font-mono font-extrabold tabular-nums leading-none ${
              isLarge ? 'text-3xl' : 'text-2xl'
            } ${hapticFlash ? 'text-amber-300' : 'text-white'}`}
          >
            {formatDistance(distToTurn)}
          </div>

          <p
            className={`mt-1 font-medium leading-tight line-clamp-2 max-w-[90%] ${
              isLarge ? 'text-xs' : 'text-[10.5px]'
            } ${settings.aodMode ? 'text-slate-400' : 'text-slate-200'}`}
          >
            {streetName}
          </p>

          {hasActiveSession && (
            <div className="mt-2 flex items-center gap-1.5">
              {onTogglePhoneDisconnect && (
                <button
                  type="button"
                  onClick={onTogglePhoneDisconnect}
                  title={isStandalone ? 'Sambungkan HP' : 'Putus HP (Mandiri)'}
                  className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                    isStandalone ? 'bg-amber-400 text-black' : 'bg-white/15 text-white'
                  }`}
                >
                  {isStandalone ? <WifiOff className="w-3 h-3" /> : <Smartphone className="w-3 h-3" />}
                </button>
              )}
              {onToggleVoice && (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label="Suara"
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  {session?.voiceEnabled ? <Volume2 className="w-3 h-3 text-emerald-400" /> : <VolumeX className="w-3 h-3 text-slate-400" />}
                </button>
              )}
              {session?.trackingMode === 'simulation' && onTogglePause && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label="Jeda"
                  className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  {session.paused ? <Play className="w-3 h-3 fill-current" /> : <Pause className="w-3 h-3 fill-current" />}
                </button>
              )}
              {onEndNavigation && (
                <button
                  type="button"
                  onClick={onEndNavigation}
                  aria-label="Akhiri"
                  className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {settings.showEta && (
          <div className="flex items-center gap-1.5 font-mono text-[9.5px] tabular-nums">
            <span className="text-emerald-400 font-semibold">
              {formatDuration(remDur)}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300">{formatDistance(remDist)}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center select-none">
      {(onOpenFullscreen || onClose) && (
        <div className="mb-1.5 w-full flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate inline-flex items-center gap-1">
            {isStandalone && <WifiOff className="w-3 h-3 text-amber-500 shrink-0" />}
            <span>
              {isStandalone
                ? 'Jam Mandiri (Tanpa HP)'
                : settings.connectedDeviceName || settings.watchModel}
            </span>
          </span>
          <div className="flex items-center gap-1">
            {onOpenFullscreen && (
              <button
                type="button"
                onClick={onOpenFullscreen}
                title="Mode layar penuh jam"
                aria-label="Buka layar penuh jam"
                className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Sembunyikan pratinjau jam"
                aria-label="Tutup jam"
                className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="relative flex items-center">
        {hapticFlash && (
          <div
            className={`absolute -inset-2 ${screenRadius} border-2 border-amber-400 animate-ping pointer-events-none opacity-75`}
          />
        )}

        <div
          className={`relative bg-gradient-to-b from-slate-700 via-slate-800 to-black shadow-2xl shadow-black/60 ring-1 ring-white/15 ${bezelPadding} ${screenRadius}`}
        >
          <div
            style={{width: dim.w, height: dim.h}}
            className={`relative overflow-hidden bg-black ${screenRadius} ring-1 ${
              isOverSpeed ? 'ring-rose-500' : isStandalone ? 'ring-amber-500/60' : 'ring-white/10'
            }`}
          >
            {renderScreenContent()}

            {/* Watch bottom 4-tab switcher: Teks, Peta, HUD, Luring */}
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 bg-black/75 backdrop-blur-sm px-1.5 py-0.5 rounded-full border border-white/10">
              {(
                [
                  {id: 'text', label: 'Teks', Icon: Navigation},
                  {id: 'map', label: 'Peta', Icon: MapIcon},
                  {id: 'hud', label: 'HUD', Icon: Activity},
                  {id: 'offline', label: 'Luring', Icon: WifiOff},
                ] as {id: WatchScreen; label: string; Icon: typeof Navigation}[]
              ).map(({id, label, Icon}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeScreen(id)}
                  aria-label={`Layar jam ${label}`}
                  title={label}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    settings.screen === id
                      ? id === 'offline'
                        ? 'bg-amber-400 text-black'
                        : 'bg-emerald-500 text-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-2.5 h-2.5" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* GT 4 Crown + Side Button */}
        <div className="flex flex-col gap-3 -ml-px" aria-hidden="true">
          <div className="w-1.5 h-7 bg-gradient-to-b from-slate-400 via-slate-600 to-slate-800 rounded-r-sm shadow" />
          <div className="w-1 h-4 bg-gradient-to-b from-slate-500 to-slate-800 rounded-r-sm shadow" />
        </div>
      </div>
    </div>
  );
}
