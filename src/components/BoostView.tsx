import {useState} from 'react';
import {Lock, RefreshCw, RotateCcw, Search, ShieldCheck, Zap} from 'lucide-react';
import {CircularGauge} from './CircularGauge';
import type {
  GamingSessionLog,
  OptimizationMode,
  ProcessEntry,
  SystemMetrics,
} from '../types';
import {compareSnapshots, type MeasurementSnapshot} from '../utils/benchmark';
import {MODE_METADATA} from '../utils/recommendations';

interface BoostViewProps {
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  gamingModeActive: boolean;
  scanningBoost: boolean;
  onRunBoost: () => Promise<SystemMetrics | null>;
  onRestore: () => void;
  metrics: SystemMetrics | null;
  processes: ProcessEntry[];
  processHostNote: string;
  processesLoading: boolean;
  onRefreshProcesses: () => void;
  sessionLogs: GamingSessionLog[];
}

export function BoostView({
  mode,
  onModeChange,
  gamingModeActive,
  scanningBoost,
  onRunBoost,
  onRestore,
  metrics,
  processes,
  processHostNote,
  processesLoading,
  onRefreshProcesses,
  sessionLogs,
}: BoostViewProps) {
  const [query, setQuery] = useState('');
  const [beforeSnap, setBeforeSnap] = useState<MeasurementSnapshot | null>(null);
  const [afterSnap, setAfterSnap] = useState<MeasurementSnapshot | null>(null);

  const captureSnapshot = (label: string, source: SystemMetrics | null = metrics): MeasurementSnapshot | null => {
    if (!source) return null;
    return {
      label,
      capturedAt: new Date().toLocaleTimeString(),
      cpuPct: source.cpuPct,
      ramPct: source.ramPct,
      ramUsedMb: Number((source.ramUsedGb * 1024).toFixed(1)),
      gpuPct: source.gpu.utilizationPct,
      fpsAvg: source.fps.available ? source.fps.current : null,
    };
  };

  const handleBoostClick = async () => {
    const pre = captureSnapshot('Before Boost', metrics);
    if (pre) setBeforeSnap(pre);
    const fresh = await onRunBoost();
    const post = captureSnapshot('After Boost', fresh ?? metrics);
    if (post) setAfterSnap(post);
  };

  const comparison = beforeSnap && afterSnap ? compareSnapshots(beforeSnap, afterSnap) : null;

  const filteredProcesses = processes.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()) || String(p.pid).includes(query.trim()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Boost &amp; System Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real host process scan and before/after snapshot comparison. No fake percentages or placebo RAM flushing.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0A0F18] p-1 border border-slate-200 dark:border-white/[0.08] self-start sm:self-auto">
          {(['low_end', 'balanced', 'max_performance'] as OptimizationMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mode === m
                  ? 'bg-white dark:bg-[#132032] text-emerald-700 dark:text-[#39FF88] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m === 'low_end' ? 'Low-End' : m === 'balanced' ? 'Balanced' : 'Max'}
            </button>
          ))}
        </div>
      </div>

      {/* Central Animated Boost Stage + Resource Gauges */}
      <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          <div className="flex justify-center">
            <CircularGauge
              label="CPU Analysis"
              value={metrics ? metrics.cpuPct : null}
              accent="emerald"
              size="lg"
              sublabel={metrics ? `1m load: ${metrics.loadAvg1m}` : 'Waiting for sample'}
            />
          </div>

          <div className="flex flex-col items-center gap-4">
            <div className="relative flex items-center justify-center">
              {scanningBoost && (
                <span
                  aria-hidden="true"
                  className="absolute h-48 w-48 rounded-full border-2 border-[#39FF88]/60 animate-ping"
                />
              )}
              <button
                type="button"
                disabled={scanningBoost}
                onClick={gamingModeActive ? onRestore : handleBoostClick}
                className={`relative h-40 w-40 rounded-full flex flex-col items-center justify-center transition-transform duration-200 active:scale-95 cursor-pointer disabled:opacity-80 ${
                  gamingModeActive
                    ? 'bg-[#0D1A26] border-2 border-[#38BDF8] text-[#38BDF8] shadow-[0_0_36px_rgba(56,189,248,0.28)]'
                    : 'bg-[#39FF88] border-4 border-[#39FF88]/30 text-[#04120A] shadow-[0_0_40px_rgba(57,255,136,0.32)] hover:bg-[#52FF99]'
                }`}
              >
                {gamingModeActive ? (
                  <>
                    <RotateCcw className="h-8 w-8 mb-1" aria-hidden="true" />
                    <span className="font-display text-lg font-extrabold tracking-wider">RESTORE</span>
                  </>
                ) : (
                  <>
                    <Zap className="h-9 w-9 mb-1" aria-hidden="true" />
                    <span className="font-display text-xl font-extrabold tracking-wider">
                      {scanningBoost ? 'SCANNING' : 'BOOST'}
                    </span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-center text-slate-600 dark:text-slate-400 max-w-xs">
              {scanningBoost
                ? 'Reading live host /proc snapshot and current CPU/RAM utilization...'
                : `${MODE_METADATA[mode].label}: Target priority ${MODE_METADATA[mode].priorityLabel} (applied on Windows host).`}
            </p>
          </div>

          <div className="flex justify-center">
            <CircularGauge
              label="RAM Analysis"
              value={metrics ? metrics.ramPct : null}
              accent="blue"
              size="lg"
              sublabel={
                metrics
                  ? `${metrics.ramAvailableGb.toFixed(2)} GB available of ${metrics.ramTotalGb.toFixed(2)} GB`
                  : 'Waiting for sample'
              }
            />
          </div>
        </div>
      </section>

      {/* Before / After Comparison */}
      <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Before / After Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record real snapshots to verify whether an optimization helped, had no measurable effect, or hurt load.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const snap = captureSnapshot('Before');
                if (snap) setBeforeSnap(snap);
              }}
              className="rounded-xl border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
            >
              Capture Before
            </button>
            <button
              type="button"
              onClick={() => {
                const snap = captureSnapshot('After');
                if (snap) setAfterSnap(snap);
              }}
              className="rounded-xl border border-cyan-400/50 dark:border-[#22D3EE]/40 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-[#22D3EE] hover:bg-cyan-50 dark:hover:bg-[#22D3EE]/10 cursor-pointer"
            >
              Capture After
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Metric</th>
                <th className="py-2 pr-4 font-medium">Before</th>
                <th className="py-2 pr-4 font-medium">After</th>
                <th className="py-2 font-medium">Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] font-mono tabular-nums text-slate-800 dark:text-slate-200">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">CPU Usage</td>
                <td className="py-2.5 pr-4">
                  {beforeSnap?.cpuPct !== null && beforeSnap?.cpuPct !== undefined
                    ? `${beforeSnap.cpuPct.toFixed(1)}%`
                    : '—'}
                </td>
                <td className="py-2.5 pr-4">
                  {afterSnap?.cpuPct !== null && afterSnap?.cpuPct !== undefined
                    ? `${afterSnap.cpuPct.toFixed(1)}%`
                    : '—'}
                </td>
                <td className="py-2.5">
                  {comparison?.deltas.cpuPct !== null && comparison?.deltas.cpuPct !== undefined
                    ? `${comparison.deltas.cpuPct > 0 ? '+' : ''}${comparison.deltas.cpuPct}%`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">RAM Used</td>
                <td className="py-2.5 pr-4">
                  {beforeSnap?.ramUsedMb !== null && beforeSnap?.ramUsedMb !== undefined
                    ? `${beforeSnap.ramUsedMb.toFixed(1)} MB`
                    : '—'}
                </td>
                <td className="py-2.5 pr-4">
                  {afterSnap?.ramUsedMb !== null && afterSnap?.ramUsedMb !== undefined
                    ? `${afterSnap.ramUsedMb.toFixed(1)} MB`
                    : '—'}
                </td>
                <td className="py-2.5">
                  {comparison?.deltas.ramUsedMb !== null && comparison?.deltas.ramUsedMb !== undefined
                    ? `${comparison.deltas.ramUsedMb > 0 ? '+' : ''}${comparison.deltas.ramUsedMb} MB`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">GPU Usage</td>
                <td className="py-2.5 pr-4">NOT AVAILABLE</td>
                <td className="py-2.5 pr-4">NOT AVAILABLE</td>
                <td className="py-2.5">—</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Average FPS</td>
                <td className="py-2.5 pr-4">NOT AVAILABLE</td>
                <td className="py-2.5 pr-4">NOT AVAILABLE</td>
                <td className="py-2.5">—</td>
              </tr>
            </tbody>
          </table>
        </div>

        {comparison && (
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0E1522] p-3.5 text-xs flex items-center justify-between gap-3">
            <span className="font-semibold text-slate-900 dark:text-white">
              Measured Verdict: {comparison.verdict}
            </span>
            <span className="text-slate-600 dark:text-slate-400">{comparison.summary}</span>
          </div>
        )}
      </section>

      {/* Background Application Analysis */}
      <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Background Application Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{processHostNote}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter processes..."
                className="rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#06090F] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>
            <button
              type="button"
              onClick={onRefreshProcesses}
              disabled={processesLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${processesLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-white dark:bg-[#0A0F18] border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2 pr-4 font-medium">PID</th>
                <th className="py-2 pr-4 font-medium">Process</th>
                <th className="py-2 pr-4 font-medium">Memory (RSS)</th>
                <th className="py-2 pr-4 font-medium">State</th>
                <th className="py-2 font-medium">Safety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {filteredProcesses.slice(0, 30).map((proc) => (
                <tr key={proc.pid} className="text-slate-700 dark:text-slate-300">
                  <td className="py-2 pr-4 font-mono tabular-nums text-slate-500">{proc.pid}</td>
                  <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white">{proc.name}</td>
                  <td className="py-2 pr-4 font-mono tabular-nums">{proc.memoryMb.toFixed(1)} MB</td>
                  <td className="py-2 pr-4 capitalize">{proc.status}</td>
                  <td className="py-2">
                    {proc.protected ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-[#39FF88] font-medium">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Protected
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">User Space</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredProcesses.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    {processesLoading ? 'Reading host processes...' : 'No matching processes found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Optimization History */}
      {sessionLogs.length > 0 && (
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-[#39FF88]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Optimization Log
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
            {sessionLogs.slice(0, 5).map((entry) => (
              <li key={entry.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white capitalize">
                    {entry.action} — {MODE_METADATA[entry.mode].label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {entry.timestamp}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400">{entry.steps[0]}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
