import {useMemo, useState} from 'react';
import {AlertTriangle, Cpu} from 'lucide-react';
import type {EmulatorId, OptimizationMode, SystemInfo} from '../types';
import {EMULATOR_CAPABILITIES, recommendEmulatorSettings} from '../utils/recommendations';

interface HardwareViewProps {
  systemInfo: SystemInfo | null;
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
}

export function HardwareView({systemInfo, mode, onModeChange}: HardwareViewProps) {
  const [targetEmulator, setTargetEmulator] = useState<EmulatorId>('bluestacks5');
  const [plannerMode, setPlannerMode] = useState<'detected' | 'i5_hd530' | 'custom'>('i5_hd530');
  const [customCores, setCustomCores] = useState(4);
  const [customThreads, setCustomThreads] = useState(4);
  const [customRam, setCustomRam] = useState(16);
  const [customGpu, setCustomGpu] = useState('Intel HD Graphics 530');
  const [customDedicated, setCustomDedicated] = useState(false);

  const screenRes =
    typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : 'NOT AVAILABLE';

  const rec = useMemo(() => {
    if (plannerMode === 'i5_hd530') {
      return recommendEmulatorSettings({
        emulatorId: targetEmulator,
        cpuCores: 4,
        cpuThreads: 4,
        ramGb: 16,
        gpuName: 'Intel HD Graphics 530',
        dedicatedGpu: false,
        mode,
      });
    }
    const cpuCores = plannerMode === 'detected' ? systemInfo?.cpuCores || 4 : customCores;
    const cpuThreads = plannerMode === 'detected' ? systemInfo?.cpuThreads || cpuCores : customThreads;
    const ramGb = plannerMode === 'detected' ? systemInfo?.ramTotalGb || 8 : customRam;
    const gpuName =
      plannerMode === 'detected' ? systemInfo?.gpuName || 'Integrated / Unknown' : customGpu;
    const dedicatedGpu =
      plannerMode === 'detected' ? Boolean(systemInfo?.dedicatedGpu) : customDedicated;

    return recommendEmulatorSettings({
      emulatorId: targetEmulator,
      cpuCores,
      cpuThreads,
      ramGb,
      gpuName,
      dedicatedGpu,
      mode,
    });
  }, [plannerMode, systemInfo, customCores, customThreads, customRam, customGpu, customDedicated, targetEmulator, mode]);

  const specRows = [
    ['Processor Model', systemInfo?.cpuModel || 'Reading...'],
    ['CPU Cores / Threads', systemInfo ? `${systemInfo.cpuCores} cores / ${systemInfo.cpuThreads} threads` : '--'],
    ['Installed RAM', systemInfo ? `${systemInfo.ramTotalGb.toFixed(2)} GB` : '--'],
    ['Graphics Adapter', systemInfo?.gpuName || 'NOT AVAILABLE on web preview host'],
    ['Operating System', systemInfo?.os || '--'],
    ['Architecture', systemInfo?.architecture || '--'],
    ['Storage Capacity', systemInfo ? `${systemInfo.storageFreeGb} GB free / ${systemInfo.storageTotalGb} GB total` : '--'],
    ['Browser Display Resolution', screenRes],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Hardware Bottlenecks & Emulator Recommendations
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Analyzes actual CPU, RAM, and GPU limits before recommending realistic settings supported by each emulator.
        </p>
      </div>

      {/* Host Specs */}
      <section className="vytron-glass rounded-xl overflow-hidden">
        <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Detected Web Preview Host
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Windows EXE reads your real PC via WMI
          </span>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
          {specRows.map(([label, value]) => (
            <div key={label} className="px-5 py-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">{label}</span>
              <span className="font-mono text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 break-all sm:text-right">
                {value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Bottleneck-Aware Recommendation Engine */}
      <section className="vytron-glass rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-emerald-600 dark:text-[#39FF88]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Smart Configuration Engine
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Profile active: {plannerMode === 'i5_hd530' ? 'Intel Core i5-6500 · 16GB RAM · Intel HD Graphics 530 · Windows 11 Pro' : plannerMode === 'detected' ? 'Web Preview Host' : 'Custom PC'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/5 p-1 shrink-0">
            {([
              ['i5_hd530', 'My PC: i5-6500 / HD 530'],
              ['detected', 'Detected Host'],
              ['custom', 'Custom PC'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlannerMode(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  plannerMode === key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#39FF88]/20 dark:text-[#39FF88]'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="target-emulator" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Emulator (9 Supported)
            </label>
            <select
              id="target-emulator"
              value={targetEmulator}
              onChange={(e) => setTargetEmulator(e.target.value as EmulatorId)}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#050708] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {Object.values(EMULATOR_CAPABILITIES).map((cap) => (
                <option key={cap.id} value={cap.id}>
                  {cap.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="target-mode" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Optimization Mode
            </label>
            <select
              id="target-mode"
              value={mode}
              onChange={(e) => onModeChange(e.target.value as OptimizationMode)}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#050708] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="low_end">Low-End Mode</option>
              <option value="balanced">Balanced Mode</option>
              <option value="max_performance">Maximum Available Performance</option>
            </select>
          </div>

          {plannerMode === 'custom' && (
            <div>
              <label htmlFor="custom-gpu" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Target PC GPU
              </label>
              <input
                id="custom-gpu"
                type="text"
                value={customGpu}
                onChange={(e) => setCustomGpu(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#050708] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {plannerMode === 'custom' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 pt-1">
            <div>
              <label htmlFor="custom-cores" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                CPU Cores: <span className="font-mono">{customCores}</span>
              </label>
              <input id="custom-cores" type="range" min={2} max={16} value={customCores} onChange={(e) => setCustomCores(Number(e.target.value))} className="w-full accent-emerald-600 dark:accent-[#39FF88]" />
            </div>
            <div>
              <label htmlFor="custom-threads" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Threads: <span className="font-mono">{customThreads}</span>
              </label>
              <input id="custom-threads" type="range" min={2} max={32} value={customThreads} onChange={(e) => setCustomThreads(Number(e.target.value))} className="w-full accent-emerald-600 dark:accent-[#39FF88]" />
            </div>
            <div>
              <label htmlFor="custom-ram" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                RAM: <span className="font-mono">{customRam} GB</span>
              </label>
              <input id="custom-ram" type="range" min={4} max={32} step={2} value={customRam} onChange={(e) => setCustomRam(Number(e.target.value))} className="w-full accent-emerald-600 dark:accent-[#39FF88]" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 mt-4 cursor-pointer">
              <input type="checkbox" checked={customDedicated} onChange={(e) => setCustomDedicated(e.target.checked)} className="h-4 w-4 rounded accent-emerald-600 dark:accent-[#39FF88]" />
              Dedicated GPU
            </label>
          </div>
        )}

        {/* Bottleneck Summary */}
        <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Primary Bottleneck: {rec.primaryBottleneck}</span>
          </div>
          <p className="text-xs text-amber-800 dark:text-amber-100/80">
            Realistic FPS expectation: <span className="font-mono font-medium">{rec.realisticFpsExpectation}</span>
          </p>
        </div>

        {/* Output Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['CPU Allocation', `${rec.cpuCores} ${rec.cpuCores === 1 ? 'Core' : 'Cores'}`],
            ['RAM Allocation', `${rec.ramMb} MB`],
            ['Resolution', rec.resolution],
            ['DPI', String(rec.dpi)],
            ['Renderer', rec.renderer],
            ['FPS Cap', `${rec.fpsLimit} FPS`],
          ].map(([label, val]) => (
            <div key={label} className="rounded-lg border border-slate-200 dark:border-white/10 p-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
              <p className="mt-1 font-mono text-sm font-semibold text-emerald-700 dark:text-[#39FF88] tabular-nums">
                {val}
              </p>
            </div>
          ))}
        </div>

        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          {rec.notes.map((n, i) => (
            <li key={i}>· {n}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
