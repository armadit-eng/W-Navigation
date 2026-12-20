import {useEffect, useRef} from 'react';
import {LatLng} from '../types/navigation';

interface WatchMiniMapProps {
  geometry: LatLng[];
  currentPosition: LatLng;
  heading: number; // degrees 0-360
  nextTurnLocation?: LatLng;
  width: number;
  height: number;
  aodMode?: boolean;
  roundClip?: boolean;
}

export function WatchMiniMap({
  geometry,
  currentPosition,
  heading,
  nextTurnLocation,
  width,
  height,
  aodMode = false,
  roundClip = false,
}: WatchMiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // OLED deep background
    ctx.fillStyle = aodMode ? '#000000' : '#060c14';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.58; // Slight downward offset so more route ahead is visible
    const metersPerPixel = 2.6;
    const cosLat = Math.cos((currentPosition.lat * Math.PI) / 180);
    const radHeading = (heading * Math.PI) / 180;

    // Project geographic lat/lng to heading-up canvas coordinates
    const project = (pt: LatLng): [number, number] => {
      const dxMeters = (pt.lng - currentPosition.lng) * 111320 * cosLat;
      const dyMeters = (pt.lat - currentPosition.lat) * 110540;
      // Rotate world opposite to vehicle heading so heading points UP
      const rx = dxMeters * Math.cos(radHeading) - dyMeters * Math.sin(radHeading);
      const ry = dxMeters * Math.sin(radHeading) + dyMeters * Math.cos(radHeading);
      return [cx + rx / metersPerPixel, cy - ry / metersPerPixel];
    };

    // Draw subtle radar distance rings for crisp watch spatial awareness
    ctx.strokeStyle = aodMode ? 'rgba(255,255,255,0.06)' : 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    for (const r of [42, 84]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle North indicator rotated relative to heading
    const northRadius = Math.min(width, height) * 0.43;
    const nx = cx - Math.sin(radHeading) * northRadius;
    const ny = height / 2 - Math.cos(radHeading) * northRadius;
    ctx.fillStyle = aodMode ? 'rgba(248,113,113,0.4)' : '#ef4444';
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', nx, ny);

    // Draw actual OSRM route geometry
    if (geometry.length >= 2) {
      // Casing
      ctx.beginPath();
      geometry.forEach((pt, idx) => {
        const [x, y] = project(pt);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = aodMode ? 'rgba(16,185,129,0.22)' : 'rgba(16,185,129,0.28)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Core vivid emerald navigation line
      ctx.strokeStyle = aodMode ? '#34d399' : '#10b981';
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Highlight next turn point
    if (nextTurnLocation) {
      const [tx, ty] = project(nextTurnLocation);
      ctx.beginPath();
      ctx.arc(tx, ty, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#060c14';
      ctx.stroke();
    }

    // Centered rider/vehicle arrow puck pointing UP
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = aodMode ? 'rgba(59,130,246,0.18)' : 'rgba(59,130,246,0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fillStyle = aodMode ? '#93c5fd' : '#3b82f6';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();
  }, [geometry, currentPosition, heading, nextTurnLocation, width, height, aodMode]);

  return (
    <canvas
      ref={canvasRef}
      style={{width, height}}
      className={roundClip ? 'rounded-full block' : 'rounded-2xl block'}
      aria-label="Peta mini jam tangan"
    />
  );
}
