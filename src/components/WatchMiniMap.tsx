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
  routeColor?: string;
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
  routeColor = '#3b82f6',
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

    // Dark cartographic base matching Screenshot 2
    ctx.fillStyle = aodMode ? '#000000' : '#181d26';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.72; // Rider arrow sits near bottom like real watch navigation
    const metersPerPixel = 2.4;
    const cosLat = Math.cos((currentPosition.lat * Math.PI) / 180);
    const radHeading = (heading * Math.PI) / 180;

    const project = (pt: LatLng): [number, number] => {
      const dxMeters = (pt.lng - currentPosition.lng) * 111320 * cosLat;
      const dyMeters = (pt.lat - currentPosition.lat) * 110540;
      const rx = dxMeters * Math.cos(radHeading) - dyMeters * Math.sin(radHeading);
      const ry = dxMeters * Math.sin(radHeading) + dyMeters * Math.cos(radHeading);
      return [cx + rx / metersPerPixel, cy - ry / metersPerPixel];
    };

    // Subtle dark city block grid rotated with heading for crisp spatial depth
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-radHeading);
    ctx.strokeStyle = aodMode ? 'rgba(255,255,255,0.05)' : 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 4;
    const step = 42;
    for (let x = -width * 1.4; x <= width * 1.4; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -height * 1.4);
      ctx.lineTo(x, height * 1.4);
      ctx.stroke();
    }
    for (let y = -height * 1.4; y <= height * 1.4; y += step) {
      ctx.beginPath();
      ctx.moveTo(-width * 1.4, y);
      ctx.lineTo(width * 1.4, y);
      ctx.stroke();
    }
    // Primary yellow/warm arterial reference road feel
    ctx.strokeStyle = aodMode ? 'rgba(250,204,21,0.06)' : 'rgba(234,179,8,0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-width, -20);
    ctx.lineTo(width, -20);
    ctx.stroke();
    ctx.restore();

    // Subtle North marker
    const northRadius = Math.min(width, height) * 0.43;
    const nx = cx - Math.sin(radHeading) * northRadius;
    const ny = height / 2 - Math.cos(radHeading) * northRadius;
    ctx.fillStyle = aodMode ? 'rgba(248,113,113,0.4)' : '#ef4444';
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', nx, ny);

    // Draw actual OSRM route geometry with bright blue casing + white arrow cue
    if (geometry.length >= 2) {
      ctx.beginPath();
      geometry.forEach((pt, idx) => {
        const [x, y] = project(pt);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = aodMode ? 'rgba(59,130,246,0.25)' : 'rgba(37,99,235,0.45)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = aodMode ? '#60a5fa' : routeColor;
      ctx.lineWidth = 8;
      ctx.stroke();

      // Subtle white center guide arrow line along route ahead
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Highlight next turn point
    if (nextTurnLocation) {
      const [tx, ty] = project(nextTurnLocation);
      ctx.beginPath();
      ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = routeColor;
      ctx.stroke();
    }

    // Bottom blue GPS navigation chevron matching Screenshot 2
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fillStyle = aodMode ? 'rgba(59,130,246,0.35)' : '#3b82f6';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }, [geometry, currentPosition, heading, nextTurnLocation, width, height, aodMode, routeColor]);

  return (
    <canvas
      ref={canvasRef}
      style={{width, height}}
      className={roundClip ? 'rounded-full block' : 'rounded-2xl block'}
      aria-label="Peta mini jam tangan"
    />
  );
}
