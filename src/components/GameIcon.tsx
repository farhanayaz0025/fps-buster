import {useState} from 'react';
import {Gamepad2} from 'lucide-react';
import freeFireIcon from '../assets/images/game_icon_freefire_1798559728163.jpg';
import freeFireMaxIcon from '../assets/images/game_icon_freefire_max_1798559725835.jpg';
import customGameIcon from '../assets/images/game_icon_custom_game_1798559728604.jpg';
import type {GameIconType} from '../types';

const ICON_MAP: Record<GameIconType, string> = {
  freefire: freeFireIcon,
  freefire_max: freeFireMaxIcon,
  custom: customGameIcon,
};

interface GameIconProps {
  iconType: GameIconType;
  alt: string;
  sizeClass?: string;
}

export function GameIcon({iconType, alt, sizeClass = 'h-14 w-14'}: GameIconProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl bg-slate-800 border border-white/10 flex items-center justify-center text-[#39FF88] shrink-0`}
        aria-label={alt}
      >
        <Gamepad2 className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={ICON_MAP[iconType] || customGameIcon}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-2xl object-cover border border-slate-200 dark:border-white/10 shadow-sm shrink-0 bg-slate-900`}
    />
  );
}
