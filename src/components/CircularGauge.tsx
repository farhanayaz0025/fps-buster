interface CircularGaugeProps {
  label: string;
  value: number | null;
  unit?: string;
  sublabel?: string;
  accent?: 'emerald' | 'blue' | 'cyan' | 'amber' | 'rose';
  size?: 'sm' | 'md' | 'lg';
}

const STROKE_COLORS: Record<NonNullable<CircularGaugeProps['accent']>, string> = {
  emerald: '#39FF88',
  blue: '#38BDF8',
  cyan: '#22D3EE',
  amber: '#F59E0B',
  rose: '#FB7185',
};

const TEXT_COLORS: Record<NonNullable<CircularGaugeProps['accent']>, string> = {
  emerald: 'text-emerald-700 dark:text-[#39FF88]',
  blue: 'text-sky-700 dark:text-[#38BDF8]',
  cyan: 'text-cyan-700 dark:text-[#22D3EE]',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
};

export function CircularGauge({
  label,
  value,
  unit = '%',
  sublabel,
  accent = 'emerald',
  size = 'md',
}: CircularGaugeProps) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const available = value !== null && Number.isFinite(value);
  const clamped = available ? Math.max(0, Math.min(100, value)) : 0;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const boxClass = size === 'lg' ? 'h-36 w-36' : size === 'sm' ? 'h-24 w-24' : 'h-28 w-28';
  const numClass = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-xl';
  const strokeColor = STROKE_COLORS[accent];

  return (
    <div className="flex flex-col items-center text-center">
      <div className={`relative ${boxClass} flex items-center justify-center`}>
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="9"
            className="text-slate-200 dark:text-white/[0.08]"
          />
          {available && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-2">
          {available ? (
            <span className={`font-display font-bold tabular-nums leading-none ${numClass} ${TEXT_COLORS[accent]}`}>
              {Math.round(clamped)}
              <span className="text-[0.55em] font-medium opacity-80">{unit}</span>
            </span>
          ) : (
            <span className="font-mono text-[9px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 leading-tight uppercase">
              NOT
              <br />
              AVAILABLE
            </span>
          )}
        </div>
      </div>

      <p className="mt-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">{label}</p>
      {sublabel && (
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-tight">
          {sublabel}
        </p>
      )}
    </div>
  );
}
