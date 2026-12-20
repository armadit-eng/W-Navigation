import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  GitBranch,
  Merge,
  Navigation,
  RotateCcw,
  Undo2,
} from 'lucide-react';

interface ManeuverIconProps {
  type: string;
  modifier?: string;
  className?: string;
}

export function ManeuverIcon({
  type,
  modifier,
  className = 'w-6 h-6',
}: ManeuverIconProps) {
  const mod = modifier?.toLowerCase() ?? '';

  if (type === 'arrive') {
    return <Flag className={className} />;
  }
  if (type === 'depart') {
    return <Navigation className={className} />;
  }
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout' || type === 'exit rotary') {
    return <RotateCcw className={className} />;
  }
  if (type === 'merge') {
    return <Merge className={className} />;
  }
  if (type === 'fork') {
    return <GitBranch className={className} />;
  }
  if (mod === 'uturn') {
    return <Undo2 className={className} />;
  }
  if (mod === 'sharp left' || mod === 'left') {
    return <CornerUpLeft className={className} />;
  }
  if (mod === 'slight left') {
    return <ArrowUpLeft className={className} />;
  }
  if (mod === 'sharp right' || mod === 'right') {
    return <CornerUpRight className={className} />;
  }
  if (mod === 'slight right') {
    return <ArrowUpRight className={className} />;
  }
  return <ArrowUp className={className} />;
}
