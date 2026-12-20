import {WifiOff} from 'lucide-react';
import {formatDistance, formatDuration} from '../services/routing';
import {HudStyle, WatchSettings} from '../types/navigation';
import {ManeuverIcon} from './ManeuverIcon';

interface WatchHudViewProps {
  hudStyle: HudStyle;
  settings: WatchSettings;
  clockText: string;
  speedKmh: number;
  distanceToNextTurn: number;
  remainingDistance: number;
  remainingDuration: number;
  progressFraction: number;
  heading: number;
  streetName: string;
  maneuverType: string;
  maneuverModifier?: string;
  isStandalone?: boolean;
  isLarge?: boolean;
}

function getTurnCurvePath(modifier?: string): {
  leftEdge: string;
  rightEdge: string;
  centerLine: string;
  chevrons: {x: number; y: number; rot: number; scale: number}[];
} {
  const mod = modifier?.toLowerCase() ?? '';
  if (mod.includes('left')) {
    return {
      leftEdge: 'M 46 218 Q 52 162, 118 148 L 62 128',
      rightEdge: 'M 176 218 Q 160 156, 128 140 L 72 118',
      centerLine: 'M 110 218 Q 112 162, 108 142 L 68 124',
      chevrons: [
        {x: 110, y: 170, rot: -8, scale: 1},
        {x: 106, y: 151, rot: -32, scale: 0.85},
        {x: 92, y: 136, rot: -62, scale: 0.72},
      ],
    };
  }
  if (mod.includes('right')) {
    return {
      leftEdge: 'M 46 218 Q 62 156, 94 140 L 150 118',
      rightEdge: 'M 176 218 Q 170 162, 104 148 L 160 128',
      centerLine: 'M 112 218 Q 110 162, 114 142 L 154 124',
      chevrons: [
        {x: 112, y: 170, rot: 8, scale: 1},
        {x: 116, y: 151, rot: 32, scale: 0.85},
        {x: 130, y: 136, rot: 62, scale: 0.72},
      ],
    };
  }
  // Straight road perspective
  return {
    leftEdge: 'M 48 218 L 96 122',
    rightEdge: 'M 174 218 L 126 122',
    centerLine: 'M 111 218 L 111 122',
    chevrons: [
      {x: 111, y: 172, rot: 0, scale: 1},
      {x: 111, y: 150, rot: 0, scale: 0.85},
      {x: 111, y: 132, rot: 0, scale: 0.7},
    ],
  };
}

function getCompassLabel(deg: number): string {
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export function WatchHudView({
  hudStyle,
  settings,
  clockText,
  speedKmh,
  distanceToNextTurn,
  remainingDistance,
  remainingDuration,
  progressFraction,
  heading,
  streetName,
  maneuverType,
  maneuverModifier,
  isStandalone = false,
  isLarge = false,
}: WatchHudViewProps) {
  const accent = settings.accentColor || '#10b981';
  const isOverSpeed = speedKmh > settings.speedLimitKmh;
  const road = getTurnCurvePath(maneuverModifier);
  const progressArc = Math.min(1, Math.max(0.05, progressFraction));
  const arcTotal = 160;

  if (hudStyle === 'style2') {
    return (
      <div className="relative h-full w-full bg-black text-white flex flex-col items-center justify-between pt-3 pb-7 px-3 overflow-hidden">
        {settings.showClock && (
          <div className="font-mono text-[10px] text-slate-300 tabular-nums inline-flex items-center gap-1">
            {isStandalone && <WifiOff className="w-2.5 h-2.5 text-amber-400" />}
            <span>{clockText}</span>
          </div>
        )}

        {/* Bold horizon road wedge */}
        <svg viewBox="0 0 220 120" className="absolute inset-x-0 bottom-6 w-full h-[54%] pointer-events-none opacity-80">
          <defs>
            <linearGradient id="hud2Road" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.08" />
              <stop offset="100%" stopColor={accent} stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <polygon points="88,18 132,18 205,120 15,120" fill="url(#hud2Road)" />
          <line x1="88" y1="18" x2="15" y2="120" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <line x1="132" y1="18" x2="205" y2="120" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <line x1="110" y1="22" x2="110" y2="120" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="6 8" opacity="0.5" />
        </svg>

        <div className="relative z-10 flex flex-col items-center text-center mt-1">
          <ManeuverIcon
            type={maneuverType}
            modifier={maneuverModifier}
            className={isLarge ? 'w-12 h-12 text-white' : 'w-9 h-9 text-white'}
          />
          <div
            className={`font-mono font-extrabold tabular-nums leading-none mt-1 ${
              isLarge ? 'text-3xl' : 'text-2xl'
            }`}
            style={{color: '#38bdf8'}}
          >
            {formatDistance(distanceToNextTurn)}
          </div>
          <p className="text-[11px] font-medium text-slate-200 truncate max-w-[155px] mt-1">
            {streetName || 'Lurus terus'}
          </p>
        </div>

        <div className="relative z-10 flex items-end justify-center gap-3 w-full">
          {settings.showSpeedLimit && (
            <div className="w-8 h-8 rounded-full bg-white border-[3px] border-rose-600 flex items-center justify-center shadow">
              <span className="font-mono text-[10px] font-extrabold text-slate-900 tabular-nums">
                {settings.speedLimitKmh}
              </span>
            </div>
          )}
          {settings.showSpeed && (
            <div
              className={`px-3.5 py-1.5 rounded-full font-mono text-lg font-extrabold tabular-nums shadow-lg ${
                isOverSpeed ? 'bg-rose-600 text-white' : 'bg-blue-600 text-white'
              }`}
            >
              {Math.round(speedKmh)}
              <span className="text-[9px] font-medium ml-0.5 opacity-90">km/j</span>
            </div>
          )}
        </div>

        {settings.showEta && (
          <div className="relative z-10 font-mono text-[9.5px] text-slate-300 tabular-nums">
            {formatDuration(remainingDuration)} · {formatDistance(remainingDistance)}
          </div>
        )}
      </div>
    );
  }

  if (hudStyle === 'style3') {
    const headingRounded = Math.round(((heading % 360) + 360) % 360);
    return (
      <div className="relative h-full w-full bg-black text-white flex flex-col items-center justify-between pt-3 pb-7 px-4 overflow-hidden">
        {/* Top Compass Bearing Tape */}
        <div className="flex flex-col items-center">
          <div className="font-mono text-[10px] text-emerald-400 font-bold tracking-wider tabular-nums">
            {getCompassLabel(headingRounded)} {headingRounded}°
          </div>
          <div className="mt-1 flex items-center gap-2 text-[9px] font-mono text-slate-500">
            <span>{getCompassLabel(headingRounded - 45)}</span>
            <span className="w-1 h-2 bg-emerald-400 rounded-full" />
            <span>{getCompassLabel(headingRounded + 45)}</span>
          </div>
        </div>

        {/* Center maneuver & dual lane rails */}
        <div className="relative w-full flex flex-col items-center">
          <svg viewBox="0 0 200 72" className="w-full h-14 pointer-events-none">
            <path d="M 38 70 Q 75 20, 88 4" stroke={accent} strokeWidth="2.5" fill="none" opacity="0.9" />
            <path d="M 162 70 Q 125 20, 112 4" stroke={accent} strokeWidth="2.5" fill="none" opacity="0.9" />
            <path d="M 100 68 L 100 10" stroke={accent} strokeWidth="1.5" strokeDasharray="5 6" fill="none" opacity="0.5" />
          </svg>
          <div className="-mt-12 flex items-center gap-2">
            <ManeuverIcon
              type={maneuverType}
              modifier={maneuverModifier}
              className="w-8 h-8 text-white"
            />
            <div className="text-left">
              <div className="font-mono text-xl font-extrabold tabular-nums leading-none" style={{color: accent}}>
                {formatDistance(distanceToNextTurn)}
              </div>
              <div className="text-[10px] text-slate-300 truncate max-w-[115px] mt-0.5">
                {streetName || 'Lurus terus'}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Telemetry */}
        <div className="flex items-center justify-between w-full px-3">
          {settings.showSpeed ? (
            <div className="text-left">
              <div className={`font-mono text-lg font-extrabold leading-none tabular-nums ${isOverSpeed ? 'text-rose-400' : 'text-white'}`}>
                {Math.round(speedKmh)}
              </div>
              <div className="text-[8px] font-mono text-slate-400">km/j</div>
            </div>
          ) : (
            <span />
          )}

          {settings.showEta && (
            <div className="text-right">
              <div className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                {formatDuration(remainingDuration)}
              </div>
              <div className="text-[9px] font-mono text-slate-400 tabular-nums">
                {formatDistance(remainingDistance)}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Default: 'signs' ("Rambu batas") — matching Screenshot 1 for HUAWEI WATCH GT 4
  return (
    <div className="relative h-full w-full bg-black text-white overflow-hidden select-none">
      {/* Outer OLED Arc Gauges (subtle left emerald & right speed/progress arc) */}
      <svg viewBox="0 0 222 222" className="absolute inset-0 w-full h-full pointer-events-none">
        {/* Left rim progress arc */}
        <path
          d="M 28 164 A 96 96 0 0 1 18 112"
          fill="none"
          stroke={accent}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${progressArc * arcTotal} ${arcTotal}`}
          opacity="0.85"
        />
        {/* Right rim alert arc */}
        <path
          d="M 194 164 A 96 96 0 0 0 204 112"
          fill="none"
          stroke={isOverSpeed ? '#ef4444' : '#f43f5e'}
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity={isOverSpeed ? 1 : 0.7}
        />

        {/* 3D Perspective Glowing Curved Road */}
        <path
          d={road.leftEdge}
          fill="none"
          stroke={accent}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <path
          d={road.rightEdge}
          fill="none"
          stroke={accent}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <path
          d={road.centerLine}
          fill="none"
          stroke={accent}
          strokeWidth="1.5"
          strokeDasharray="4 6"
          opacity="0.45"
        />

        {/* Animated perspective chevrons guiding toward the turn */}
        {road.chevrons.map((c, idx) => (
          <g
            key={idx}
            transform={`translate(${c.x},${c.y}) rotate(${c.rot}) scale(${c.scale})`}
          >
            <path
              d="M -9 4 L 0 -5 L 9 4"
              fill="none"
              stroke="#67e8f9"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.95 - idx * 0.16}
            />
          </g>
        ))}

        {/* Crisp stylized red vehicle icon at bottom center */}
        <g transform="translate(111, 186)">
          <rect x="-11" y="-13" width="22" height="28" rx="6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
          <rect x="-8" y="-8" width="16" height="8" rx="2" fill="#0f172a" />
          <rect x="-7.5" y="4" width="15" height="5" rx="1.5" fill="#1e293b" />
          <rect x="-9" y="12" width="5" height="2.2" rx="1" fill="#fca5a5" />
          <rect x="4" y="12" width="5" height="2.2" rx="1" fill="#fca5a5" />
          <rect x="-9" y="-13.5" width="5" height="2" rx="1" fill="#fef08a" />
          <rect x="4" y="-13.5" width="5" height="2" rx="1" fill="#fef08a" />
        </g>
      </svg>

      {/* Top Header: Clock + Turn Arrow + Cyan Distance + Street Name */}
      <div className="relative z-10 flex flex-col items-center pt-2.5 px-4 text-center">
        {settings.showClock && (
          <div className="font-mono text-[9.5px] text-slate-300 tabular-nums inline-flex items-center gap-1">
            {isStandalone && <WifiOff className="w-2.5 h-2.5 text-amber-400" />}
            <span>{clockText}</span>
          </div>
        )}

        <div className="mt-0.5 flex items-center justify-center gap-1.5">
          <ManeuverIcon
            type={maneuverType}
            modifier={maneuverModifier}
            className={isLarge ? 'w-9 h-9 text-white' : 'w-7 h-7 text-white'}
          />
          <span
            className={`font-mono font-extrabold tabular-nums leading-none ${
              isLarge ? 'text-2xl' : 'text-xl'
            }`}
            style={{color: '#38bdf8'}}
          >
            {formatDistance(distanceToNextTurn)}
          </span>
        </div>

        <p className="text-[11px] font-medium text-white truncate max-w-[148px] mt-0.5 leading-tight">
          {streetName || 'Lurus terus'}
        </p>
      </div>

      {/* Left Sign Cluster: Red-Ring Speed Limit + Blue Speedometer Circle */}
      <div className="absolute left-3.5 bottom-11 z-10 flex flex-col items-center gap-1.5">
        {settings.showSpeedLimit && (
          <div className="w-9 h-9 rounded-full bg-white border-[3px] border-rose-600 flex items-center justify-center shadow-lg">
            <span className="font-mono text-xs font-extrabold text-slate-950 tabular-nums leading-none">
              {settings.speedLimitKmh}
            </span>
          </div>
        )}
        {settings.showSpeed && (
          <div
            className={`w-9 h-9 rounded-full flex flex-col items-center justify-center shadow-lg transition-colors ${
              isOverSpeed ? 'bg-rose-600' : 'bg-blue-600'
            }`}
          >
            <span className="font-mono text-xs font-extrabold text-white tabular-nums leading-none">
              {Math.round(speedKmh)}
            </span>
            <span className="text-[6.5px] font-medium text-blue-100 leading-none mt-0.5">
              km/j
            </span>
          </div>
        )}
      </div>

      {/* Right Upcoming Limit Indicator */}
      {settings.showSpeedLimit && (
        <div className="absolute right-4 bottom-12 z-10 flex flex-col items-center gap-1">
          <div className="w-8 h-8 rounded-full bg-white border-[3px] border-rose-600 flex items-center justify-center shadow-md">
            <span className="font-mono text-[10px] font-extrabold text-slate-950 tabular-nums leading-none">
              {Math.max(30, settings.speedLimitKmh - 10)}
            </span>
          </div>
          <span className="font-mono text-[8px] text-slate-300 tabular-nums bg-black/70 px-1 rounded">
            {formatDistance(Math.min(distanceToNextTurn, 250))}
          </span>
        </div>
      )}

      {/* Bottom ETA & Remaining Distance */}
      {settings.showEta && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 font-mono text-[9.5px] text-white/95 tabular-nums whitespace-nowrap bg-black/55 px-2 py-0.5 rounded-full">
          {formatDuration(remainingDuration)} · {formatDistance(remainingDistance)}
        </div>
      )}
    </div>
  );
}
