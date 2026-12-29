import {type ChangeEvent, useRef} from 'react';
import {
  Activity,
  Code2,
  Cpu,
  Download,
  FolderSearch,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react';
import {CleanerView} from './CleanerView';
import {FpsAnalyticsView} from './FpsAnalyticsView';
import {HardwareView} from './HardwareView';
import {SourceCodeView} from './SourceCodeView';
import type {
  OptimizationMode,
  SettingsTab,
  StorageScanResult,
  SystemInfo,
  UserSettings,
} from '../types';

interface SettingsViewProps {
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  settings: UserSettings;
  onUpdate: (patch: Partial<UserSettings>) => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
  systemInfo: SystemInfo | null;
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  scanResult: StorageScanResult | null;
  scanning: boolean;
  onScanStorage: () => void;
}

const TABS: Array<{id: SettingsTab; label: string; icon: typeof SlidersHorizontal}> = [
  {id: 'preferences', label: 'Preferences', icon: SlidersHorizontal},
  {id: 'performance', label: 'Performance & FPS', icon: Activity},
  {id: 'hardware', label: 'Hardware Profile', icon: Cpu},
  {id: 'cleaner', label: 'Storage Cleaner', icon: FolderSearch},
  {id: 'source', label: 'Windows Source', icon: Code2},
];

export function SettingsView({
  activeTab,
  onTabChange,
  settings,
  onUpdate,
  onResetAll,
  onNotify,
  systemInfo,
  mode,
  onModeChange,
  scanResult,
  scanning,
  onScanStorage,
}: SettingsViewProps) {
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({exportedAt: new Date().toISOString(), settings}, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vytron-settings-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Settings backup exported to JSON.');
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = parsed.settings || parsed;
      onUpdate({
        theme: incoming.theme === 'light' ? 'light' : 'dark',
        refreshRateMs: [1000, 1500, 2500, 5000].includes(incoming.refreshRateMs)
          ? incoming.refreshRateMs
          : 1500,
        autoDetectEmulator: Boolean(incoming.autoDetectEmulator),
        startWithWindows: Boolean(incoming.startWithWindows),
        defaultMode: ['low_end', 'balanced', 'max_performance'].includes(incoming.defaultMode)
          ? incoming.defaultMode
          : 'balanced',
      });
      onNotify('Settings backup restored.');
    } catch {
      onNotify('Invalid settings JSON file.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Settings &amp; Tools
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Preferences, frame-time &amp; FPS monitor, i5-6500 / HD 530 hardware profile, safe temp scanner, and downloadable Windows PySide6 build.
          </p>
        </div>

        {/* Clean Horizontal Sub-Tab Bar */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-white/[0.08]"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-2 rounded-t-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-600 text-emerald-700 dark:border-[#39FF88] dark:text-[#39FF88] bg-emerald-50/50 dark:bg-[#39FF88]/[0.06]'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'preferences' && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] divide-y divide-slate-200 dark:divide-white/10">
            <div className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance Theme</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between dark gaming mode and crisp light mode.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/5 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdate({theme: 'dark'})}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'bg-[#0A0F18] text-[#39FF88] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({theme: 'light'})}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    settings.theme === 'light'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Light
                </button>
              </div>
            </div>

            <div className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label htmlFor="refresh-rate" className="text-sm font-semibold text-slate-900 dark:text-white">
                  Monitoring Refresh Rate
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lower polling intervals reduce CPU overhead.
                </p>
              </div>
              <select
                id="refresh-rate"
                value={settings.refreshRateMs}
                onChange={(e) => onUpdate({refreshRateMs: Number(e.target.value) as UserSettings['refreshRateMs']})}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#06090F] px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value={1000}>1.0s (Fast)</option>
                <option value={1500}>1.5s (Balanced)</option>
                <option value={2500}>2.5s (Low Overhead)</option>
                <option value={5000}>5.0s (Minimal)</option>
              </select>
            </div>

            <div className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label htmlFor="default-mode" className="text-sm font-semibold text-slate-900 dark:text-white">
                  Default Optimization Mode
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Profile selected automatically at launch.
                </p>
              </div>
              <select
                id="default-mode"
                value={settings.defaultMode}
                onChange={(e) => onUpdate({defaultMode: e.target.value as OptimizationMode})}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#06090F] px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="low_end">Low-End Mode</option>
                <option value="balanced">Balanced Mode</option>
                <option value="max_performance">Max Performance</option>
              </select>
            </div>

            <div className="p-5 space-y-4">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Automatic Emulator Detection</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Scan all 9 Windows emulator adapters (BlueStacks 5, MSI App Player, LDPlayer, MEmu, Nox, MuMu, GameLoop, Genymotion, Android Studio).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoDetectEmulator}
                  onChange={(e) => onUpdate({autoDetectEmulator: e.target.checked})}
                  className="h-4 w-4 rounded accent-emerald-600 dark:accent-[#39FF88]"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Start with Windows (Desktop App)</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Applied inside the Windows PySide6 build when enabled.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.startWithWindows}
                  onChange={(e) => onUpdate({startWithWindows: e.target.checked})}
                  className="h-4 w-4 rounded accent-emerald-600 dark:accent-[#39FF88]"
                />
              </label>
            </div>

            <div className="p-5 flex flex-wrap items-center gap-3">
              <input ref={importRef} type="file" accept=".json,application/json" onChange={handleImport} className="hidden" />
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export Backup
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Restore Backup
              </button>
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/30 px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer ml-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Defaults
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-white text-sm">About &amp; Offline Capability</p>
            <p>VYTRON FPS BOOSTER · Complete Windows 10/11 PySide6 desktop source included under the Windows Source tab · Runs offline without paid subscriptions.</p>
          </section>
        </div>
      )}

      {activeTab === 'performance' && <FpsAnalyticsView />}
      {activeTab === 'hardware' && (
        <HardwareView systemInfo={systemInfo} mode={mode} onModeChange={onModeChange} />
      )}
      {activeTab === 'cleaner' && (
        <CleanerView
          scanResult={scanResult}
          scanning={scanning}
          onScan={onScanStorage}
          onConfirmNotice={(msg) => onNotify(msg)}
        />
      )}
      {activeTab === 'source' && <SourceCodeView />}
    </div>
  );
}
