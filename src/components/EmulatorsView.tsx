import {useState} from 'react';
import {AlertCircle, Archive, Cpu, Monitor, Play, RefreshCw, RotateCcw, RotateCw, Square, Zap} from 'lucide-react';
import type {EmulatorId, NotificationItem, SystemInfo, SystemMetrics} from '../types';

interface EmulatorsViewProps {
  systemInfo: SystemInfo | null;
  metrics: SystemMetrics | null;
  onRescan: () => void;
  onNotify: (level: NotificationItem['level'], title: string, msg: string) => void;
}

const GPU_VENDORS = [
  {
    vendor: 'NVIDIA GeForce',
    method: 'nvidia-smi & Windows GPU Engine Counters',
    metrics: 'GPU %, Dedicated VRAM Used/Total, Driver Version',
  },
  {
    vendor: 'AMD Radeon',
    method: 'WMI Win32_VideoController & typeperf GPU Engine',
    metrics: '3D Engine Utilization %, Adapter RAM, Driver Version',
  },
  {
    vendor: 'Intel HD / UHD / Iris Xe',
    method: 'Windows GPU Performance Counters & WMI',
    metrics: '3D Engine Utilization %, Shared Memory, Driver Version',
  },
];

export function EmulatorsView({systemInfo, metrics, onRescan, onNotify}: EmulatorsViewProps) {
  const emulators = systemInfo?.emulators || [];
  const [controlFeedback, setControlFeedback] = useState<{emulator: string; ok: boolean; message: string} | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleControl = async (
    emulatorId: EmulatorId,
    emulatorName: string,
    action: 'start' | 'stop' | 'restart' | 'optimize' | 'backup' | 'restore',
  ) => {
    setBusyId(`${emulatorId}-${action}`);
    try {
      const res = await fetch('/api/emulator/control', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({emulatorId, action}),
      });
      const data = await res.json();
      setControlFeedback({emulator: emulatorName, ok: Boolean(data.ok), message: String(data.message || 'Operation failed.')});
      onNotify(data.ok ? 'success' : 'warning', `${emulatorName} (${action})`, String(data.message || 'Action could not run.'));
    } catch {
      const msg = `Could not reach emulator control endpoint for ${emulatorName}.`;
      setControlFeedback({emulator: emulatorName, ok: false, message: msg});
      onNotify('warning', `${emulatorName} (${action})`, msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Universal Emulator Detection & Control
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Modular adapters for 9 Windows Android emulators with path disambiguation (BlueStacks 5 vs MSI App Player), crash monitoring, and backup-first config updates.
          </p>
        </div>

        <button
          type="button"
          onClick={onRescan}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Rescan All 9 Emulators
        </button>
      </div>

      {controlFeedback && (
        <div
          role="status"
          className={`rounded-xl border p-4 flex items-start gap-3 text-sm ${
            controlFeedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-[#39FF88]/40 dark:bg-[#39FF88]/10 dark:text-[#39FF88]'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200'
          }`}
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{controlFeedback.emulator}</p>
            <p className="text-xs mt-0.5 leading-relaxed">{controlFeedback.message}</p>
          </div>
        </div>
      )}

      {/* 9-Emulator Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {emulators.map((emu) => (
          <div key={emu.id} className="vytron-glass rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Monitor className="h-4 w-4 text-emerald-600 dark:text-[#39FF88] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                    {emu.name}
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {emu.running ? 'Running' : emu.installed ? 'Installed' : 'Not Active'}
                </span>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">{emu.status}</p>

              <div className="border-t border-slate-200 dark:border-white/10 pt-2.5 space-y-1 text-[11px]">
                <p className="text-slate-600 dark:text-slate-400 truncate">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Processes: </span>
                  <span className="font-mono">{emu.processNames.join(', ')}</span>
                </p>
                <p className="text-slate-600 dark:text-slate-400 truncate" title={emu.installPathHint}>
                  <span className="font-medium text-slate-800 dark:text-slate-200">Path: </span>
                  <span className="font-mono">{emu.installPathHint}</span>
                </p>
                <p className="text-slate-600 dark:text-slate-400 truncate" title={emu.configPathHint}>
                  <span className="font-medium text-slate-800 dark:text-slate-200">Config: </span>
                  <span className="font-mono">{emu.configPathHint}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'start')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-[#39FF88]/15 dark:hover:text-[#39FF88] disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  Start
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'stop')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 disabled:opacity-50 cursor-pointer"
                >
                  <Square className="h-3 w-3" aria-hidden="true" />
                  Stop
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'restart')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-cyan-50 hover:text-cyan-800 dark:hover:bg-[#22D3EE]/15 dark:hover:text-[#22D3EE] disabled:opacity-50 cursor-pointer"
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  Restart
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'optimize')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#39FF88]/12 border border-[#39FF88]/30 py-1.5 text-xs font-semibold text-emerald-800 dark:text-[#39FF88] hover:bg-[#39FF88]/20 disabled:opacity-50 cursor-pointer"
                >
                  <Zap className="h-3 w-3" aria-hidden="true" />
                  Optimize
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'backup')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 hover:text-sky-800 dark:hover:bg-[#38BDF8]/15 dark:hover:text-[#38BDF8] disabled:opacity-50 cursor-pointer"
                >
                  <Archive className="h-3 w-3" aria-hidden="true" />
                  Backup
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleControl(emu.id, emu.name, 'restore')}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-50 hover:text-amber-800 dark:hover:bg-amber-500/15 dark:hover:text-amber-300 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Restore
                </button>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* GPU Monitor Section */}
      <section className="vytron-glass rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-cyan-700 dark:text-[#22D3EE]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            GPU Performance Monitor Availability
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current GPU Counter</p>
            <p className="mt-1 font-mono font-semibold text-slate-800 dark:text-slate-100">
              {metrics?.gpu.utilizationPct != null ? `${metrics.gpu.utilizationPct}%` : 'NOT AVAILABLE'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Dedicated / Shared VRAM</p>
            <p className="mt-1 font-mono font-semibold text-slate-800 dark:text-slate-100">
              {metrics?.gpu.dedicatedMemTotalMb != null ? `${metrics.gpu.dedicatedMemTotalMb} MB` : 'NOT AVAILABLE'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Graphics Driver</p>
            <p className="mt-1 font-mono font-semibold text-slate-800 dark:text-slate-100">
              {metrics?.gpu.driverVersion && metrics.gpu.driverVersion !== 'Unavailable'
                ? metrics.gpu.driverVersion
                : 'NOT AVAILABLE'}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {metrics?.gpu.reason || 'GPU counters are queried automatically in the Windows desktop build.'}
        </p>

        <div className="border-t border-slate-200 dark:border-white/10 pt-4 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                <th className="py-2 pr-4 font-medium">Supported GPU Family</th>
                <th className="py-2 pr-4 font-medium">Windows Telemetry Provider</th>
                <th className="py-2 font-medium">Metrics Reported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-slate-700 dark:text-slate-300">
              {GPU_VENDORS.map((row) => (
                <tr key={row.vendor}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{row.vendor}</td>
                  <td className="py-2.5 pr-4 font-mono">{row.method}</td>
                  <td className="py-2.5">{row.metrics}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
