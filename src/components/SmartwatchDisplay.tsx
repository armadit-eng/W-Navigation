import {
  Map as MapIcon,
  Maximize2,
  Navigation,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {formatDistance, formatDuration, formatEta} from '../services/routing';
import {
  NavigationSession,
  WatchEcosystem,
  WatchScreen,
  WatchSettings,
} from '../types/navigation';
import {ManeuverIcon} from './ManeuverIcon';
import {WatchMiniMap} from './WatchMiniMap';

interface SmartwatchDisplayProps {
  settings: WatchSettings;
  session: NavigationSession | null;
  hapticFlash: boolean;
  scale?: 'compact' | 'large';
  onChangeScreen: (screen: WatchScreen) => void;
  onToggleVoice?: () => void;
  onTogglePause?: () => void;
  onEndNavigation?: () => void;
  onOpenFullscreen?: () => void;
  onClose?: () => void;
}

const ECOSYSTEM_LABEL: Record<WatchEcosystem, string> = {
  huawei: 'Huawei Watch',
  amazfit: 'Amazfit · Zepp OS',
  xiaomi: 'Xiaomi · Redmi',
  wearos: 'Wear OS',
};

export function SmartwatchDisplay({
  settings,
  session,
  hapticFlash,
  scale = 'compact',
  onChangeScreen,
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

  const activeStep = session
    ? session.route.steps[session.currentStepIndex] ??
      session.route.steps[session.route.steps.length - 1]
    : null;
  const nextStep =
    session && session.currentStepIndex + 1 < session.route.steps.length
      ? session.route.steps[session.currentStepIndex + 1]
      : null;

  const isOverSpeed =
    Boolean(session) &&
    !session!.arrived &&
    session!.currentSpeedKmh > settings.speedLimitKmh;

  // Dimensions tuned per watch form factor & scale
  const dim = isBand
    ? isLarge
      ? {w: 196, h: 360}
      : {w: 146, h: 274}
    : isRound
      ? isLarge
        ? {w: 300, h: 300}
        : {w: 224, h: 224}
      : isLarge
        ? {w: 272, h: 320}
        : {w: 206, h: 242};

  const screenRadius = isRound
    ? 'rounded-full'
    : isBand
      ? 'rounded-[48px]'
      : 'rounded-[40px]';

  const bezelPadding = isLarge ? 'p-3.5' : 'p-2.5';

  const renderScreenContent = () => {
    if (!session || !session.active) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center px-5 text-center bg-black text-white">
          <div className="font-mono text-3xl font-bold tracking-tight tabular-nums text-white/95">
            {clockText}
          </div>
          <div className="mt-3 w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Navigation className="w-5 h-5" />
          </div>
          <div className="mt-2.5 text-xs font-semibold text-white/90">
            Siap Navigasi
          </div>
          <p className="mt-1 text-[10px] text-slate-400 leading-snug max-w-[140px]">
            {ECOSYSTEM_LABEL[settings.ecosystem]}
          </p>
        </div>
      );
    }

    if (session.arrived) {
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

    if (settings.screen === 'minimap') {
      return (
        <div className="relative h-full w-full bg-black overflow-hidden">
          <WatchMiniMap
            geometry={session.route.geometry}
            currentPosition={session.currentPosition}
            heading={session.currentHeading}
            nextTurnLocation={nextStep?.location ?? session.destination}
            width={dim.w}
            height={dim.h}
            aodMode={settings.aodMode}
            roundClip={isRound}
          />
          {/* Top overlay turn chip inside watch */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/80 border border-white/15 backdrop-blur-sm">
            <ManeuverIcon
              type={activeStep?.type ?? 'continue'}
              modifier={activeStep?.modifier}
              className="w-3.5 h-3.5 text-emerald-400 shrink-0"
            />
            <span className="font-mono text-[11px] font-bold text-white tabular-nums whitespace-nowrap">
              {formatDistance(session.distanceToNextTurn)}
            </span>
          </div>

          {/* Bottom overlay ETA */}
          <div className="absolute bottom-7 left-1/2 -translate-x-1/2 text-[10px] font-mono text-emerald-300 bg-black/75 px-2.5 py-0.5 rounded-full tabular-nums whitespace-nowrap">
            {formatDuration(session.remainingDuration)} · {formatEta(session.remainingDuration)}
          </div>
        </div>
      );
    }

    if (settings.screen === 'trip') {
      return (
        <div
          className={`h-full w-full flex flex-col items-center justify-center px-4 text-center ${
            settings.aodMode ? 'bg-black text-white/75' : 'bg-black text-white'
          }`}
        >
          <div className="font-mono text-[10px] text-slate-400 tabular-nums">
            {clockText}
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400 tabular-nums leading-none">
            {formatDuration(session.remainingDuration)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
            {formatDistance(session.remainingDistance)} · Tiba{' '}
            {formatEta(session.remainingDuration)}
          </div>
          <div className="mt-2.5 w-28 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{width: `${Math.min(100, session.progressFraction * 100)}%`}}
            />
          </div>

          {/* Wrist Quick Controls */}
          <div className="mt-3.5 flex items-center gap-2.5">
            {onToggleVoice && (
              <button
                type="button"
                onClick={onToggleVoice}
                aria-label="Suara jam"
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                {session.voiceEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
            )}
            {session.trackingMode === 'simulation' && onTogglePause && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label="Jeda atau lanjut"
                className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                {session.paused ? (
                  <Play className="w-4 h-4 fill-current text-emerald-400" />
                ) : (
                  <Pause className="w-4 h-4 fill-current" />
                )}
              </button>
            )}
            {onEndNavigation && (
              <button
                type="button"
                onClick={onEndNavigation}
                aria-label="Akhiri navigasi"
                className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      );
    }

    // Default: Maneuver Arrow View (classic G Navigation watch screen)
    return (
      <div
        className={`h-full w-full flex flex-col items-center justify-between py-4 px-4 text-center bg-black transition-opacity ${
          settings.aodMode ? 'text-white/75' : 'text-white'
        }`}
      >
        <div className="flex items-center justify-center gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
          <span>{clockText}</span>
          <span aria-hidden="true">·</span>
          <span className={isOverSpeed ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
            {Math.round(session.currentSpeedKmh)} km/j
          </span>
        </div>

        <div className="flex flex-col items-center min-w-0 w-full">
          <div
            className={`${
              isLarge ? 'w-16 h-16' : 'w-12 h-12'
            } rounded-2xl flex items-center justify-center ${
              settings.aodMode
                ? 'bg-emerald-500/10 text-emerald-300'
                : 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30'
            }`}
          >
            <ManeuverIcon
              type={activeStep?.type ?? 'continue'}
              modifier={activeStep?.modifier}
              className={isLarge ? 'w-10 h-10' : 'w-8 h-8'}
            />
          </div>

          <div
            className={`mt-2 font-mono font-extrabold tabular-nums leading-none ${
              isLarge ? 'text-3xl' : 'text-2xl'
            } ${hapticFlash ? 'text-amber-300' : 'text-white'}`}
          >
            {formatDistance(session.distanceToNextTurn)}
          </div>

          <p
            className={`mt-1 font-medium leading-tight line-clamp-2 max-w-[92%] ${
              isLarge ? 'text-xs' : 'text-[11px]'
            } ${settings.aodMode ? 'text-slate-400' : 'text-slate-200'}`}
          >
            {activeStep?.streetName || activeStep?.instruction || 'Lurus terus'}
          </p>
        </div>

        <div className="mb-4 flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
          <span className="text-emerald-400 font-semibold">
            {formatDuration(session.remainingDuration)}
          </span>
          <span className="text-slate-500">·</span>
          <span className="text-slate-300">
            Tiba {formatEta(session.remainingDuration)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center select-none">
      {/* Compact Header Controls when Floating */}
      {(onOpenFullscreen || onClose) && (
        <div className="mb-1.5 w-full flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
            {settings.connectedDeviceName || ECOSYSTEM_LABEL[settings.ecosystem]}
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

      {/* Watch Hardware Frame */}
      <div className="relative flex items-center">
        {/* Haptic vibration visual ring */}
        {hapticFlash && (
          <div
            className={`absolute -inset-2 ${screenRadius} border-2 border-amber-400 animate-ping pointer-events-none opacity-75`}
          />
        )}

        {/* Outer metallic case */}
        <div
          className={`relative bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 shadow-2xl shadow-black/50 ring-1 ring-white/15 ${bezelPadding} ${screenRadius}`}
        >
          {/* Inner OLED display */}
          <div
            style={{width: dim.w, height: dim.h}}
            className={`relative overflow-hidden bg-black ${screenRadius} ring-1 ${
              isOverSpeed ? 'ring-rose-500' : 'ring-white/10'
            }`}
          >
            {renderScreenContent()}

            {/* Over-speed warning badge inside watch */}
            {isOverSpeed && (
              <div className="absolute top-3 right-5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-mono text-[9px] font-bold tabular-nums animate-pulse">
                MAX {settings.speedLimitKmh}
              </div>
            )}

            {/* Watch screen switcher dots/tabs */}
            {session?.active && !session.arrived && (
              <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded-full border border-white/10">
                {(
                  [
                    {id: 'maneuver', label: 'Arah', Icon: Navigation},
                    {id: 'minimap', label: 'Peta', Icon: MapIcon},
                    {id: 'trip', label: 'Info', Icon: SlidersHorizontal},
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
                        ? 'bg-emerald-500 text-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-2.5 h-2.5" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Physical Crown Button */}
        <div
          aria-hidden="true"
          className="w-1.5 h-8 bg-gradient-to-b from-slate-500 via-slate-600 to-slate-800 rounded-r-sm -ml-px shadow"
        />
      </div>
    </div>
  );
}
