import {
  ArrowLeft,
  ArrowUpDown,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  Download,
  Footprints,
  Loader2,
  Navigation,
  Plus,
  Trash2,
} from 'lucide-react';
import {useState} from 'react';
import {formatDistance, formatDuration, formatEta} from '../services/routing';
import {
  LatLng,
  PlaceResult,
  RouteInfo,
  TravelMode,
  WaypointInput,
} from '../types/navigation';
import {ManeuverIcon} from './ManeuverIcon';
import {PlaceAutocomplete} from './PlaceAutocomplete';

interface RoutePlannerPanelProps {
  mode: TravelMode;
  onModeChange: (mode: TravelMode) => void;
  avoidTolls: boolean;
  onToggleAvoidTolls: () => void;
  waypointInputs: WaypointInput[];
  onUpdateInputText: (id: string, text: string) => void;
  onSelectInputPlace: (id: string, place: PlaceResult) => void;
  onClearInput: (id: string) => void;
  onUseCurrentLocation: (id: string) => void;
  onAddStop: () => void;
  onRemoveStop: (id: string) => void;
  onSwapEndpoints: () => void;
  routes: RouteInfo[];
  selectedRouteIndex: number;
  onSelectRoute: (index: number) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onStartNavigation: (trackingMode: 'simulation' | 'gps') => void;
  onSaveRouteOffline: (route: RouteInfo) => void;
  onFocusStep: (location: LatLng) => void;
  onBack: () => void;
  biasCenter: LatLng;
  recentPlaces: PlaceResult[];
}

function MotorbikeIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="5.5" cy="17.5" r="3.5" />
      <circle cx="18.5" cy="17.5" r="3.5" />
      <path d="M15 6h2l1.5 5.5" />
      <path d="M5.5 17.5 9 11h5l2 3.5h-6.5" />
      <path d="M9 11 7.5 8.5H6" />
    </svg>
  );
}

const MODE_OPTIONS: {
  id: TravelMode;
  label: string;
  renderIcon: (cls?: string) => React.ReactNode;
}[] = [
  {id: 'motorcycle', label: 'Motor', renderIcon: (cls) => <MotorbikeIcon className={cls} />},
  {id: 'driving', label: 'Mobil', renderIcon: (cls) => <Car className={cls} />},
  {id: 'cycling', label: 'Sepeda', renderIcon: (cls) => <Bike className={cls} />},
  {id: 'foot', label: 'Jalan', renderIcon: (cls) => <Footprints className={cls} />},
];

export function RoutePlannerPanel({
  mode,
  onModeChange,
  avoidTolls,
  onToggleAvoidTolls,
  waypointInputs,
  onUpdateInputText,
  onSelectInputPlace,
  onClearInput,
  onUseCurrentLocation,
  onAddStop,
  onRemoveStop,
  onSwapEndpoints,
  routes,
  selectedRouteIndex,
  onSelectRoute,
  loading,
  error,
  onRetry,
  onStartNavigation,
  onSaveRouteOffline,
  onFocusStep,
  onBack,
  biasCenter,
  recentPlaces,
}: RoutePlannerPanelProps) {
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const selectedRoute = routes[selectedRouteIndex] ?? null;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900">
      {/* Header & Travel Mode Tabs */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke pencarian"
            className="min-w-[38px] min-h-[38px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-0.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex-1">
            {MODE_OPTIONS.map(({id, label, renderIcon}) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onModeChange(id)}
                  className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {renderIcon('w-3.5 h-3.5 shrink-0')}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Waypoint Inputs */}
        <div className="flex items-stretch gap-2">
          <div className="flex flex-col items-center py-3.5 w-5 shrink-0">
            {waypointInputs.map((wp, idx) => (
              <div key={wp.id} className="flex flex-col items-center flex-1 last:flex-none">
                {idx === 0 ? (
                  <span className="w-3 h-3 rounded-full border-[2.5px] border-blue-600 bg-white dark:bg-slate-900 shrink-0" />
                ) : idx === waypointInputs.length - 1 ? (
                  <span className="w-3 h-3 rounded-full bg-red-600 shrink-0" />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0" />
                )}
                {idx < waypointInputs.length - 1 && (
                  <span className="w-px flex-1 my-1 border-l border-dashed border-slate-300 dark:border-slate-600 min-h-[16px]" />
                )}
              </div>
            ))}
          </div>

          <div className="flex-1 flex flex-col gap-2 min-w-0">
            {waypointInputs.map((wp, idx) => {
              const isOrigin = idx === 0;
              const isDest = idx === waypointInputs.length - 1;
              const placeholder = isOrigin
                ? 'Pilih titik awal'
                : isDest
                  ? 'Pilih tujuan'
                  : `Pemberhentian ${idx}`;
              return (
                <div key={wp.id} className="flex items-center gap-1.5">
                  <div className="flex-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-slate-900 transition-colors">
                    <PlaceAutocomplete
                      value={wp.query}
                      placeholder={placeholder}
                      biasCenter={biasCenter}
                      onChangeText={(text) => onUpdateInputText(wp.id, text)}
                      onSelectPlace={(place) => onSelectInputPlace(wp.id, place)}
                      onClear={() => onClearInput(wp.id)}
                      onUseCurrentLocation={
                        isOrigin ? () => onUseCurrentLocation(wp.id) : undefined
                      }
                      recentSuggestions={recentPlaces}
                    />
                  </div>
                  {!isOrigin && !isDest && (
                    <button
                      type="button"
                      onClick={() => onRemoveStop(wp.id)}
                      aria-label="Hapus pemberhentian"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {waypointInputs.length === 2 && (
            <button
              type="button"
              onClick={onSwapEndpoints}
              aria-label="Tukar titik awal dan tujuan"
              title="Tukar titik awal dan tujuan"
              className="self-center min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Options Row: Add Stop & Avoid Tolls */}
        <div className="mt-2.5 ml-7 flex items-center justify-between gap-2 flex-wrap">
          {waypointInputs.length < 5 ? (
            <button
              type="button"
              onClick={onAddStop}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah pemberhentian</span>
            </button>
          ) : (
            <span />
          )}

          {mode === 'driving' && (
            <button
              type="button"
              onClick={onToggleAvoidTolls}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                avoidTolls
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Hindari tol
            </button>
          )}

          {mode === 'motorcycle' && (
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Otomatis hindari tol
            </span>
          )}
        </div>
      </div>

      {/* Results & Turn-by-Turn Steps */}
      <div className="flex-1 overflow-y-auto nav-scroll">
        {loading && (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Menghitung rute terbaik...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="m-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 text-center">
            <p className="text-sm text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {!loading && !error && routes.length === 0 && (
          <div className="py-12 px-6 text-center">
            <Navigation className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Tentukan titik awal dan tujuan
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Pilih lokasi dari pencarian di atas atau ketuk langsung pada peta. Rute akan otomatis disinkronkan ke layar smartwatch.
            </p>
          </div>
        )}

        {!loading && !error && routes.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Route Options */}
            <div className="p-3 space-y-2">
              {routes.map((route, idx) => {
                const isSelected = idx === selectedRouteIndex;
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => onSelectRoute(idx)}
                    className={`w-full text-left p-3.5 rounded-2xl transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800'
                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span
                        className={`text-lg font-bold tabular-nums ${
                          isSelected
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatDuration(route.duration)}
                      </span>
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                        {formatDistance(route.distance)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span className="truncate">Lewat {route.summary}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums whitespace-nowrap shrink-0">
                        Tiba {formatEta(route.duration)}
                      </span>
                    </div>
                    {idx === 0 && (
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                        Rute tercepat
                      </div>
                    )}
                  </button>
                );
              })}

              {/* Primary Navigation CTAs */}
              {selectedRoute && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartNavigation('simulation')}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Navigation className="w-4 h-4 fill-current" />
                      <span>Mulai + Sinkron Jam</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartNavigation('gps')}
                      title="Gunakan pelacakan GPS perangkat secara langsung"
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      GPS Live
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSaveRouteOffline(selectedRoute)}
                    className="w-full min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/55 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan rute ke jam untuk navigasi luring</span>
                  </button>
                </div>
              )}
            </div>

            {/* Turn-by-Turn Steps Breakdown */}
            {selectedRoute && (
              <div>
                <button
                  type="button"
                  onClick={() => setStepsExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Langkah belokan ({selectedRoute.steps.length})
                  </span>
                  {stepsExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {stepsExpanded && (
                  <div className="divide-y divide-slate-100/80 dark:divide-slate-800/70 pb-4">
                    {selectedRoute.steps.map((step) => (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => onFocusStep(step.location)}
                        className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                          <ManeuverIcon
                            type={step.type}
                            modifier={step.modifier}
                            className="w-4 h-4"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                            {step.instruction}
                          </p>
                          {step.distance > 0 && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                              {formatDistance(step.distance)} · {formatDuration(step.duration)}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
