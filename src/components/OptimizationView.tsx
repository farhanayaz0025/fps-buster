import {useState} from 'react';
import {Activity, RotateCcw, Shield, Zap} from 'lucide-react';
import type {GamingSessionLog, OptimizationMode, SystemMetrics} from '../types';
import {
  type BenchmarkComparison,
  compareSnapshots,
  type MeasurementSnapshot,
} from '../utils/benchmark';
import {MODE_METADATA} from '../utils/recommendations';

interface OptimizationViewProps {
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  gamingModeActive: boolean;
  onToggleGamingMode: () => void;
  onRestore: () => void;
  metrics: SystemMetrics | null;
  sessionLogs: GamingSessionLog[];
}

const SAFETY_GUARANTEES = [
  'Never disables Windows Defender, Windows Firewall, or security services.',
  'Never modifies Free Fire game files, APKs, or anti-cheat modules.',
  'Never performs unauthorized registry modifications or placebo RAM wipes.',
  'Never terminates critical Windows or unrelated OS processes.',
  'Every config edit creates a timestamped backup and supports Undo/Restore.',
];

function snapshotFromMetrics(label: string, m: SystemMetrics | null): MeasurementSnapshot {
  return {
    label,
    capturedAt: new Date().toLocaleTimeString(),
    cpuPct: m ? m.cpuPct : null,
    ramPct: m ? m.ramPct : null,
    ramUsedMb: m ? Number((m.ramUsedGb * 1024).toFixed(1)) : null,
    gpuPct: m?.gpu.utilizationPct ?? null,
    fpsAvg: m?.fps.current ?? null,
  };
}

export function OptimizationView({
  mode,
  onModeChange,
  gamingModeActive,
  onToggleGamingMode,
  onRestore,
  metrics,
  sessionLogs,
}: OptimizationViewProps) {
  const selected = MODE_METADATA[mode];
  const [beforeSnap, setBeforeSnap] = useState<MeasurementSnapshot | null>(null);
  const [comparison, setComparison] = useState<BenchmarkComparison | null>(null);

  const handleCaptureBefore = () => {
    setBeforeSnap(snapshotFromMetrics('Before Optimization', metrics));
    setComparison(null);
  };

  const handleCaptureAfter = () => {
    if (!beforeSnap) return;
    const after = snapshotFromMetrics('After Optimization', metrics);
    setComparison(compareSnapshots(beforeSnap, after));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Optimization & Before/After Testing
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare real measured snapshots before and after changes. No fabricated gains or fake loading percentages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRestore}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Undo / Restore
          </button>
          <button
            type="button"
            onClick={onToggleGamingMode}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              gamingModeActive
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-[#39FF88] dark:text-[#04120A] dark:hover:bg-[#5BFF9D]'
            }`}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            {gamingModeActive ? 'Stop Session' : 'Start Session'}
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(['low_end', 'balanced', 'max_performance'] as OptimizationMode[]).map((id) => {
          const item = MODE_METADATA[id];
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onModeChange(id)}
              className={`rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-500 bg-emerald-50/70 dark:border-[#39FF88]/60 dark:bg-[#39FF88]/10'
                  : 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#0C1014] hover:border-slate-300 dark:hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {item.label}
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {active ? 'Selected' : 'Preset'}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.shortDesc}
              </p>
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-300">
                <span>Priority: {item.priorityLabel}</span>
                <span>Target: {item.targetCap} FPS max</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Real Before / After Benchmark */}
      <section className="vytron-glass rounded-xl p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-600 dark:text-[#39FF88]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Real Before / After Measurement Comparison
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCaptureBefore}
              disabled={!metrics}
              className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              Capture Before Snapshot
            </button>
            <button
              type="button"
              onClick={handleCaptureAfter}
              disabled={!beforeSnap || !metrics}
              className="rounded-lg bg-cyan-600 dark:bg-[#22D3EE] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#041216] hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              Capture After & Compare
            </button>
          </div>
        </div>

        {!beforeSnap ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click Capture Before Snapshot to record baseline CPU, RAM, GPU (if available), and FPS (if measurable) directly from live host telemetry.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Metric</th>
                  <th className="py-2 pr-4 font-mono">Before ({beforeSnap.capturedAt})</th>
                  <th className="py-2 pr-4 font-mono">After {comparison ? `(${comparison.after.capturedAt})` : ''}</th>
                  <th className="py-2 font-mono text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] font-mono">
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-700 dark:text-slate-300">CPU Usage</td>
                  <td className="py-2 pr-4 tabular-nums">{beforeSnap.cpuPct != null ? `${beforeSnap.cpuPct}%` : 'NOT AVAILABLE'}</td>
                  <td className="py-2 pr-4 tabular-nums">{comparison?.after.cpuPct != null ? `${comparison.after.cpuPct}%` : '--'}</td>
                  <td className="py-2 text-right tabular-nums">{comparison?.deltas.cpuPct != null ? `${comparison.deltas.cpuPct > 0 ? '+' : ''}${comparison.deltas.cpuPct}%` : '--'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-700 dark:text-slate-300">RAM Used</td>
                  <td className="py-2 pr-4 tabular-nums">{beforeSnap.ramUsedMb != null ? `${beforeSnap.ramUsedMb} MB` : 'NOT AVAILABLE'}</td>
                  <td className="py-2 pr-4 tabular-nums">{comparison?.after.ramUsedMb != null ? `${comparison.after.ramUsedMb} MB` : '--'}</td>
                  <td className="py-2 text-right tabular-nums">{comparison?.deltas.ramUsedMb != null ? `${comparison.deltas.ramUsedMb > 0 ? '+' : ''}${comparison.deltas.ramUsedMb} MB` : '--'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-700 dark:text-slate-300">GPU Usage</td>
                  <td className="py-2 pr-4">{beforeSnap.gpuPct != null ? `${beforeSnap.gpuPct}%` : 'NOT AVAILABLE'}</td>
                  <td className="py-2 pr-4">{comparison ? (comparison.after.gpuPct != null ? `${comparison.after.gpuPct}%` : 'NOT AVAILABLE') : '--'}</td>
                  <td className="py-2 text-right">{comparison?.deltas.gpuPct != null ? `${comparison.deltas.gpuPct}%` : '--'}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-700 dark:text-slate-300">FPS Average</td>
                  <td className="py-2 pr-4">{beforeSnap.fpsAvg != null ? `${beforeSnap.fpsAvg}` : 'NOT AVAILABLE'}</td>
                  <td className="py-2 pr-4">{comparison ? (comparison.after.fpsAvg != null ? `${comparison.after.fpsAvg}` : 'NOT AVAILABLE') : '--'}</td>
                  <td className="py-2 text-right">{comparison?.deltas.fpsAvg != null ? `${comparison.deltas.fpsAvg}` : '--'}</td>
                </tr>
              </tbody>
            </table>

            {comparison && (
              <div className="mt-4 rounded-lg border border-slate-200 dark:border-white/10 p-3 text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">Verdict: {comparison.verdict}</span>
                <span className="text-slate-600 dark:text-slate-400"> · {comparison.summary}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pipeline + Safety */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="vytron-glass rounded-xl p-5 lg:col-span-7 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Active Execution Plan ({selected.label})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            On Windows 11, applying optimization snapshots original process priorities into SQLite before changing verified emulator PIDs to {selected.priorityLabel}. Failed operations return explicit errors and never report success.
          </p>
        </div>

        <div className="vytron-glass rounded-xl p-5 lg:col-span-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-700 dark:text-[#22D3EE]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Security Guardrails
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {SAFETY_GUARANTEES.map((line) => (
              <li key={line}>· {line}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Logs */}
      <section className="vytron-glass rounded-xl p-5">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
          Session & Restoration Reports
        </h2>
        {sessionLogs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No session reports recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {sessionLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-slate-200 dark:border-white/10 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {log.action === 'activated' ? 'Session Recorded' : 'Settings Restored'} · {MODE_METADATA[log.mode].label}
                  </span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {log.timestamp} · RAM {log.ramBeforeGb.toFixed(2)} GB → {log.ramAfterGb.toFixed(2)} GB
                  </span>
                </div>
                <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                  {log.steps.map((step, i) => (
                    <li key={i}>· {step}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
