import {type ChangeEvent, useRef, useState} from 'react';
import {Activity, FileSpreadsheet, Upload} from 'lucide-react';
import {
  type FpsAnalysisReport,
  parseFrametimeCsv,
  SAMPLE_PRESENTMON_CSV,
} from '../utils/fpsAnalytics';
import {LiveAreaChart} from './LiveAreaChart';

export function FpsAnalyticsView() {
  const [report, setReport] = useState<FpsAnalysisReport | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setReport(parseFrametimeCsv(text, `Uploaded: ${file.name}`));
  };

  const handleLoadSample = () => {
    setReport(parseFrametimeCsv(SAMPLE_PRESENTMON_CSV, 'Sample PresentMon Capture (Demo Dataset)'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            FPS Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Strictly distinguishes unavailable live FPS capture from measured PresentMon / RTSS CSV logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 dark:bg-[#39FF88] px-4 py-2 text-sm font-semibold text-white dark:text-[#04120A] hover:opacity-90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Load Sample Benchmark
          </button>
        </div>
      </div>

      {/* Live Source Status */}
      <div className="vytron-glass rounded-xl p-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Activity className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Live real-time FPS capture: <span className="font-mono font-semibold text-slate-900 dark:text-white">NOT AVAILABLE</span>
          </p>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No PresentMon or RTSS stream detected on this host. Zero FPS values are fabricated.
        </p>
      </div>

      {!report ? (
        <div className="vytron-glass rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No frame-time capture loaded
          </p>
          <p className="max-w-lg mx-auto text-sm text-slate-600 dark:text-slate-400">
            Upload a real PresentMon CSV log (with a <span className="font-mono">MsBetweenPresents</span> or <span className="font-mono">FPS</span> column), or click Load Sample Benchmark to inspect how the frame-time graph and stutter detector work.
          </p>
        </div>
      ) : !report.available ? (
        <div className="vytron-glass rounded-xl p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {report.reason}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Source: <strong className="text-slate-900 dark:text-white">{report.source}</strong> · {report.sampleCount} measured frames
            </span>
            <button
              type="button"
              onClick={() => setReport(null)}
              className="text-cyan-700 dark:text-[#22D3EE] hover:underline cursor-pointer"
            >
              Clear Dataset
            </button>
          </div>

          <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="vytron-glass rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Average FPS</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 dark:text-[#39FF88] tabular-nums">
                {report.avgFps}
              </p>
            </div>
            <div className="vytron-glass rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">1% Low FPS</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-cyan-700 dark:text-[#22D3EE] tabular-nums">
                {report.low1PctFps}
              </p>
            </div>
            <div className="vytron-glass rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Minimum FPS</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {report.minFps}
              </p>
            </div>
            <div className="vytron-glass rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Maximum FPS</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {report.maxFps}
              </p>
            </div>
            <div className="vytron-glass rounded-xl p-4 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Stutter Spikes</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                {report.stutterCount}
              </p>
            </div>
          </section>

          <section className="vytron-glass rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Frame-Time Graph (ms)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Average {report.avgFrametimeMs} ms · Stutter threshold ≥ {report.stutterThresholdMs} ms (marked in red)
                </p>
              </div>
            </div>
            <LiveAreaChart
              data={report.frametimesMs}
              color="cyan"
              unit="ms"
              maxValue={Math.ceil(Math.max(35, ...report.frametimesMs) / 5) * 5}
              height={190}
              stutterIndices={report.stutterIndices}
              label="Frame time in milliseconds with red dots marking stutter spikes"
            />
          </section>
        </>
      )}
    </div>
  );
}
