import {useId} from 'react';

interface LiveAreaChartProps {
  data: number[];
  color: 'green' | 'cyan' | 'amber';
  maxValue?: number;
  unit?: string;
  height?: number;
  stutterIndices?: number[];
  label: string;
}

export function LiveAreaChart({
  data,
  color,
  maxValue = 100,
  unit = '%',
  height = 148,
  stutterIndices = [],
  label,
}: LiveAreaChartProps) {
  const gradId = useId();
  const width = 560;
  const plotH = 140;
  const padTop = 10;
  const padBottom = 10;
  const chartH = plotH - padTop - padBottom;

  const palette = {
    green: {stroke: '#39FF88', lightStroke: '#059669', fill: '#39FF88'},
    cyan: {stroke: '#22D3EE', lightStroke: '#0891B2', fill: '#22D3EE'},
    amber: {stroke: '#F59E0B', lightStroke: '#D97706', fill: '#F59E0B'},
  }[color];

  const safeData = data.length >= 2 ? data : [0, ...data];
  const peak = Math.max(maxValue, ...safeData, 1);
  const stepX = width / Math.max(1, safeData.length - 1);

  const points = safeData.map((val, idx) => {
    const xPct = (idx / Math.max(1, safeData.length - 1)) * 100;
    const x = idx * stepX;
    const yNorm = Math.min(peak, Math.max(0, val)) / peak;
    const y = padTop + chartH - yNorm * chartH;
    const yPct = (y / plotH) * 100;
    return {x, y, xPct, yPct, val};
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L 0 ${(padTop + chartH).toFixed(1)} Z`;

  const stutterSet = new Set(stutterIndices);

  return (
    <div
      className="relative w-full select-none pl-11"
      style={{height}}
      role="img"
      aria-label={label}
    >
      {/* Crisp HTML Y-axis labels so text never distorts */}
      {[1, 0.5, 0].map((ratio) => {
        const yPct = ((padTop + chartH - ratio * chartH) / plotH) * 100;
        const tickVal = Math.round(ratio * peak);
        return (
          <span
            key={ratio}
            style={{top: `${yPct}%`}}
            className="absolute left-0 -translate-y-1/2 font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums"
          >
            {tickVal}
            {unit}
          </span>
        );
      })}

      {/* Stretched vector plot surface without distorted text or circles */}
      <div className="relative h-full w-full">
        <svg
          viewBox={`0 0 ${width} ${plotH}`}
          className="h-full w-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.fill} stopOpacity="0.26" />
              <stop offset="100%" stopColor={palette.fill} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + chartH - ratio * chartH;
            return (
              <line
                key={ratio}
                x1="0"
                y1={y}
                x2={width}
                y2={y}
                stroke="currentColor"
                vectorEffect="non-scaling-stroke"
                className="text-slate-200 dark:text-white/10"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            );
          })}

          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={palette.lightStroke}
            vectorEffect="non-scaling-stroke"
            className="dark:hidden"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={linePath}
            fill="none"
            stroke={palette.stroke}
            vectorEffect="non-scaling-stroke"
            className="hidden dark:inline"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>

        {/* Crisp circular HTML stutter markers */}
        {points.map((p, idx) =>
          stutterSet.has(idx) ? (
            <span
              key={idx}
              style={{left: `${p.xPct}%`, top: `${p.yPct}%`}}
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#050708]"
              title={`Stutter spike: ${p.val} ms`}
            />
          ) : null,
        )}
      </div>
    </div>
  );
}
