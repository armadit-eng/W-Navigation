import {LocateFixed, Loader2, MapPin, Search, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {searchPlaces} from '../services/geocoding';
import {LatLng, PlaceResult} from '../types/navigation';

interface PlaceAutocompleteProps {
  value: string;
  placeholder: string;
  biasCenter: LatLng;
  onChangeText: (text: string) => void;
  onSelectPlace: (place: PlaceResult) => void;
  onClear?: () => void;
  onUseCurrentLocation?: () => void;
  showLeadingSearchIcon?: boolean;
  inputClassName?: string;
  autoFocus?: boolean;
  recentSuggestions?: PlaceResult[];
}

export function PlaceAutocomplete({
  value,
  placeholder,
  biasCenter,
  onChangeText,
  onSelectPlace,
  onClear,
  onUseCurrentLocation,
  showLeadingSearchIcon = false,
  inputClassName = '',
  autoFocus = false,
  recentSuggestions = [],
}: PlaceAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const justSelectedRef = useRef(false);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced live autocomplete search
  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const items = await searchPlaces(trimmed, biasCenter, controller.signal);
        setResults(items);
        setHighlighted(-1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Gagal mencari lokasi. Coba lagi.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, biasCenter.lat, biasCenter.lng]);

  const handleSelect = (place: PlaceResult) => {
    justSelectedRef.current = true;
    setOpen(false);
    setResults([]);
    onChangeText(place.name);
    onSelectPlace(place);
  };

  const displayedList =
    value.trim().length >= 2 ? results : recentSuggestions.slice(0, 5);

  const showDropdown =
    open &&
    (loading ||
      Boolean(error) ||
      Boolean(onUseCurrentLocation) ||
      displayedList.length > 0);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        {showLeadingSearchIcon && (
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none" />
        )}
        <input
          type="text"
          value={value}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChangeText(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!showDropdown) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlighted((prev) =>
                prev < displayedList.length - 1 ? prev + 1 : 0,
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlighted((prev) =>
                prev > 0 ? prev - 1 : displayedList.length - 1,
              );
            } else if (e.key === 'Enter' && highlighted >= 0 && displayedList[highlighted]) {
              e.preventDefault();
              handleSelect(displayedList[highlighted]);
            } else if (e.key === 'Enter' && displayedList.length > 0) {
              e.preventDefault();
              handleSelect(displayedList[0]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className={`w-full text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none ${
            showLeadingSearchIcon ? 'pl-10' : 'pl-3'
          } pr-9 py-2.5 bg-transparent ${inputClassName}`}
        />
        <div className="absolute right-2 flex items-center">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400 mr-1" />
          ) : value ? (
            <button
              type="button"
              onClick={() => {
                onChangeText('');
                setResults([]);
                onClear?.();
              }}
              aria-label="Hapus teks"
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-xl shadow-slate-900/12 dark:shadow-black/40 overflow-hidden max-h-72 overflow-y-auto nav-scroll">
          {onUseCurrentLocation && value.trim().length < 2 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onUseCurrentLocation();
              }}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 transition-colors border-b border-slate-100 dark:border-slate-800 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 shrink-0" />
              <span>Gunakan lokasi saya saat ini</span>
            </button>
          )}

          {error && (
            <div className="px-4 py-3 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {!loading && value.trim().length >= 2 && displayedList.length === 0 && !error && (
            <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
              Lokasi tidak ditemukan untuk &ldquo;{value.trim()}&rdquo;
            </div>
          )}

          {displayedList.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item)}
              className={`w-full flex items-start gap-3 px-4 py-2.5 text-left transition-colors border-b last:border-b-0 border-slate-100/80 dark:border-slate-800/80 cursor-pointer ${
                idx === highlighted
                  ? 'bg-blue-50 dark:bg-slate-800'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <MapPin className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {item.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {item.address}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
