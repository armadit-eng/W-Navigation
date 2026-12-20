import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Clock,
  CornerUpRight,
  Home,
  MapPin,
  Trash2,
} from 'lucide-react';
import {formatDistance, formatDuration} from '../services/routing';
import {PlaceResult, RecentRoute, SavedPlace} from '../types/navigation';

interface SavedPanelProps {
  savedPlaces: SavedPlace[];
  recentPlaces: PlaceResult[];
  recentRoutes: RecentRoute[];
  onSelectPlace: (place: PlaceResult) => void;
  onDirectionsTo: (place: PlaceResult) => void;
  onRemoveSaved: (id: string) => void;
  onRestoreRoute: (route: RecentRoute) => void;
  onClearHistory: () => void;
  onBack: () => void;
}

export function SavedPanel({
  savedPlaces,
  recentPlaces,
  recentRoutes,
  onSelectPlace,
  onDirectionsTo,
  onRemoveSaved,
  onRestoreRoute,
  onClearHistory,
  onBack,
}: SavedPanelProps) {
  const home = savedPlaces.find((p) => p.label === 'home');
  const work = savedPlaces.find((p) => p.label === 'work');
  const favorites = savedPlaces.filter((p) => p.label !== 'home' && p.label !== 'work');

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900">
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Lokasi Tersimpan
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto nav-scroll divide-y divide-slate-100 dark:divide-slate-800">
        {/* Rumah & Kantor */}
        <div className="p-3 space-y-1">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
            <button
              type="button"
              disabled={!home}
              onClick={() => home && onSelectPlace(home)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer disabled:cursor-default"
            >
              <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Home className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Rumah
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {home ? home.name : 'Belum diatur — simpan pin dari peta'}
                </div>
              </div>
            </button>
            {home && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onDirectionsTo(home)}
                  aria-label="Rute ke Rumah"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  <CornerUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSaved(home.id)}
                  aria-label="Hapus Rumah"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
            <button
              type="button"
              disabled={!work}
              onClick={() => work && onSelectPlace(work)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer disabled:cursor-default"
            >
              <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Kantor
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {work ? work.name : 'Belum diatur — simpan pin dari peta'}
                </div>
              </div>
            </button>
            {work && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onDirectionsTo(work)}
                  aria-label="Rute ke Kantor"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  <CornerUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSaved(work.id)}
                  aria-label="Hapus Kantor"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Favorites */}
        <div className="p-3">
          <h3 className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Favorit ({favorites.length})
          </h3>
          {favorites.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-400 dark:text-slate-500">
              Ketuk lokasi mana pun di peta dan tekan Simpan untuk menambahkannya ke sini.
            </p>
          ) : (
            <div className="space-y-0.5 mt-1">
              {favorites.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlace(item)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.address}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDirectionsTo(item)}
                    aria-label="Rute"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0 cursor-pointer"
                  >
                    <CornerUpRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSaved(item.id)}
                    aria-label="Hapus favorit"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Routes */}
        {recentRoutes.length > 0 && (
          <div className="p-3">
            <h3 className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Rute terakhir
            </h3>
            <div className="space-y-1 mt-1">
              {recentRoutes.map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onRestoreRoute(rt)}
                  className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors cursor-pointer"
                >
                  <CornerUpRight className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {rt.origin.name} → {rt.destination.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {formatDistance(rt.distance)} · {formatDuration(rt.duration)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Recent Places */}
        {recentPlaces.length > 0 && (
          <div className="p-3">
            <div className="flex items-center justify-between px-3 py-1.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Pencarian terbaru
              </h3>
              <button
                type="button"
                onClick={onClearHistory}
                className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
              >
                Bersihkan
              </button>
            </div>
            <div className="space-y-0.5 mt-1">
              {recentPlaces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlace(p)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {p.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {p.address}
                    </div>
                  </div>
                  <MapPin className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
