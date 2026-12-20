import {
  CheckCircle2,
  Compass,
  FastForward,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Watch,
  X,
} from 'lucide-react';
import {formatDistance, formatDuration, formatEta} from '../services/routing';
import {NavigationSession} from '../types/navigation';
import {ManeuverIcon} from './ManeuverIcon';

interface NavigationHudProps {
  session: NavigationSession;
  speedLimitKmh: number;
  showFloatingWatch: boolean;
  onToggleFloatingWatch: () => void;
  onOpenWatchFullscreen: () => void;
  onToggleVoice: () => void;
  onTogglePause: () => void;
  onCycleSimSpeed: () => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onRecenter: () => void;
  onOverviewRoute: () => void;
  onEndNavigation: () => void;
}

export function NavigationHud({
  session,
  speedLimitKmh,
  showFloatingWatch,
  onToggleFloatingWatch,
  onOpenWatchFullscreen,
  onToggleVoice,
  onTogglePause,
  onCycleSimSpeed,
  onPrevStep,
  onNextStep,
  onRecenter,
  onOverviewRoute,
  onEndNavigation,
}: NavigationHudProps) {
  const steps = session.route.steps;
  const activeStep = steps[session.currentStepIndex] ?? steps[steps.length - 1];
  const nextStep =
    session.currentStepIndex + 1 < steps.length
      ? steps[session.currentStepIndex + 1]
      : null;

  const isOverSpeed = !session.arrived && session.currentSpeedKmh > speedLimitKmh;

  return (
    <>
      {/* Top Green Turn-by-Turn Guidance Banner */}
      <div className="fixed top-3 left-3 right-3 sm:left-4 sm:right-auto sm:w-[420px] z-30 pointer-events-auto">
        {session.arrived ? (
          <div className="rounded-2xl bg-emerald-700 text-white shadow-2xl shadow-emerald-950/35 p-4 flex items-center gap-3.5">
            <CheckCircle2 className="w-10 h-10 shrink-0 text-emerald-200" />
            <div className="min-w-0 flex-1">
              <div className="text-lg font-bold leading-tight">
                Anda telah tiba di tujuan
              </div>
              <div className="text-sm text-emerald-100 truncate mt-0.5">
                {session.destination.name}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden shadow-2xl shadow-emerald-950/30">
            <div className="bg-emerald-700 text-white px-4 py-3.5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-emerald-800/70 flex items-center justify-center shrink-0">
                <ManeuverIcon
                  type={activeStep?.type ?? 'continue'}
                  modifier={activeStep?.modifier}
                  className="w-9 h-9 text-white"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-2xl font-extrabold tabular-nums leading-none">
                  {formatDistance(session.distanceToNextTurn)}
                </div>
                <p className="text-sm sm:text-base font-medium text-emerald-50 mt-1.5 leading-snug line-clamp-2">
                  {activeStep?.instruction ?? 'Ikuti jalur rute'}
                </p>
              </div>
            </div>
            {nextStep && (
              <div className="bg-emerald-800 text-emerald-50 px-4 py-2 flex items-center gap-2 text-xs font-medium">
                <span className="text-emerald-200">Lalu</span>
                <ManeuverIcon
                  type={nextStep.type}
                  modifier={nextStep.modifier}
                  className="w-4 h-4 shrink-0"
                />
                <span className="truncate">{nextStep.streetName || nextStep.instruction}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top-Right Compact Utility Controls */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 z-30 hidden sm:flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleFloatingWatch}
          aria-label="Tampilkan atau sembunyikan layar jam"
          title={showFloatingWatch ? 'Sembunyikan layar jam' : 'Tampilkan layar jam'}
          className={`w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-colors cursor-pointer ${
            showFloatingWatch
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Watch className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-label={session.voiceEnabled ? 'Matikan panduan suara' : 'Aktifkan panduan suara'}
          title={session.voiceEnabled ? 'Matikan suara' : 'Aktifkan suara'}
          className="w-11 h-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {session.voiceEnabled ? (
            <Volume2 className="w-5 h-5" />
          ) : (
            <VolumeX className="w-5 h-5 text-slate-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOverviewRoute}
          aria-label="Lihat ringkasan rute"
          title="Lihat seluruh rute"
          className="w-11 h-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Maximize2 className="w-5 h-5" />
        </button>
      </div>

      {/* Floating Speedometer, Speed Limit Sign & Recenter */}
      <div className="fixed bottom-28 sm:bottom-24 left-3 right-3 sm:left-4 sm:right-auto z-30 flex items-end justify-between sm:justify-start gap-2.5 pointer-events-none">
        <div
          className={`w-16 h-16 rounded-2xl backdrop-blur-md border shadow-lg flex flex-col items-center justify-center pointer-events-auto transition-colors ${
            isOverSpeed
              ? 'bg-rose-600 border-rose-500 text-white'
              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200/80 dark:border-slate-700/80 text-slate-900 dark:text-slate-100'
          }`}
        >
          <span className="text-xl font-extrabold tabular-nums leading-none">
            {Math.round(session.currentSpeedKmh)}
          </span>
          <span
            className={`text-[10px] font-medium mt-1 ${
              isOverSpeed ? 'text-rose-100' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            km/j
          </span>
        </div>

        {/* Classic circular road speed limit sign */}
        <div className="w-12 h-12 rounded-full bg-white border-[4px] border-rose-600 shadow-lg flex flex-col items-center justify-center pointer-events-auto">
          <span className="text-xs font-extrabold text-slate-900 tabular-nums leading-none">
            {speedLimitKmh}
          </span>
        </div>

        <div className="flex flex-col items-end gap-2 pointer-events-auto sm:ml-2">
          {/* Mobile quick buttons: Watch fullscreen & Voice */}
          <div className="sm:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWatchFullscreen}
              aria-label="Mode layar jam tangan"
              className="w-11 h-11 rounded-full bg-emerald-600 text-white shadow-lg flex items-center justify-center cursor-pointer"
            >
              <Watch className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={session.voiceEnabled ? 'Matikan suara' : 'Aktifkan suara'}
              className="w-11 h-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {session.voiceEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400" />
              )}
            </button>
          </div>

          {!session.followUser && (
            <button
              type="button"
              onClick={onRecenter}
              className="px-4 py-2.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-lg inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              <span>Pusatkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Arrival Card & Simulation Controls */}
      <div className="fixed bottom-3 left-3 right-3 sm:left-4 sm:right-auto sm:w-[420px] z-30">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-2xl shadow-slate-900/18 dark:shadow-black/50 overflow-hidden">
          <div className="h-1 bg-slate-100 dark:bg-slate-800 w-full">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{width: `${Math.min(100, Math.max(0, session.progressFraction * 100))}%`}}
            />
          </div>

          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight">
                {session.arrived ? 'Tiba' : formatDuration(session.remainingDuration)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums flex items-center gap-1.5">
                <span>{formatDistance(session.remainingDistance)}</span>
                <span aria-hidden="true">·</span>
                <span>Tiba {formatEta(session.remainingDuration)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {session.trackingMode === 'simulation' && !session.arrived && (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={onPrevStep}
                    aria-label="Langkah sebelumnya"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    aria-label={session.paused ? 'Lanjutkan simulasi' : 'Jeda simulasi'}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm cursor-pointer"
                  >
                    {session.paused ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onNextStep}
                    aria-label="Langkah berikutnya"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onCycleSimSpeed}
                    title="Ubah kecepatan simulasi"
                    className="px-2 h-8 rounded-lg flex items-center gap-1 text-[11px] font-bold font-mono text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer tabular-nums"
                  >
                    <FastForward className="w-3 h-3" />
                    <span>{session.simSpeedMultiplier}x</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onEndNavigation}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  session.arrived
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                {session.arrived ? (
                  <span>Selesai</span>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    <span>Akhiri</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
