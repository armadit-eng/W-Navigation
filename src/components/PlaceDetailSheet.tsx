import {
  Bookmark,
  Briefcase,
  Check,
  Copy,
  CornerUpRight,
  Home,
  Navigation,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {PlaceResult, SavedPlace} from '../types/navigation';

interface PlaceDetailSheetProps {
  place: PlaceResult;
  isSaved: boolean;
  savedLabel?: SavedPlace['label'];
  onClose: () => void;
  onDirectionsTo: (place: PlaceResult) => void;
  onSetAsOrigin: (place: PlaceResult) => void;
  onSavePlace: (place: PlaceResult, label: 'home' | 'work' | 'favorite') => void;
  onRemoveSaved: (placeId: string) => void;
}

export function PlaceDetailSheet({
  place,
  isSaved,
  savedLabel,
  onClose,
  onDirectionsTo,
  onSetAsOrigin,
  onSavePlace,
  onRemoveSaved,
}: PlaceDetailSheetProps) {
  const [copied, setCopied] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);

  const handleCopyCoords = async () => {
    const text = `${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-slate-900/12 dark:shadow-black/40 border border-slate-200/80 dark:border-slate-700/80 overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {place.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {place.category ? (
                <>
                  <span>{place.category}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                </>
              ) : null}
              <span>{place.address}</span>
            </p>
            <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 tabular-nums">
              {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail lokasi"
            className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Row */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDirectionsTo(place)}
            className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CornerUpRight className="w-4 h-4" />
            <span>Rute</span>
          </button>

          <button
            type="button"
            onClick={() => onSetAsOrigin(place)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Asal</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isSaved) {
                onRemoveSaved(place.id);
              } else {
                setShowSaveMenu((prev) => !prev);
              }
            }}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSaved
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>
              {isSaved
                ? savedLabel === 'home'
                  ? 'Rumah'
                  : savedLabel === 'work'
                    ? 'Kantor'
                    : 'Tersimpan'
                : 'Simpan'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyCoords}
            title="Salin koordinat"
            aria-label="Salin koordinat"
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        {/* Save Label Picker */}
        {showSaveMenu && !isSaved && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Simpan sebagai:</span>
            <button
              type="button"
              onClick={() => {
                onSavePlace(place, 'home');
                setShowSaveMenu(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Rumah</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSavePlace(place, 'work');
                setShowSaveMenu(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Kantor</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSavePlace(place, 'favorite');
                setShowSaveMenu(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Favorit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
