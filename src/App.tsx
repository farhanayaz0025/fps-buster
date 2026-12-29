import {useCallback, useEffect, useState} from 'react';
import {
  Bell,
  Gamepad2,
  Home,
  Monitor,
  Moon,
  Settings,
  Sun,
  Zap,
} from 'lucide-react';
import {BoostView} from './components/BoostView';
import {EmulatorsView} from './components/EmulatorsView';
import {GamesView} from './components/GamesView';
import {HomeView} from './components/HomeView';
import {SettingsView} from './components/SettingsView';
import type {
  GameEntry,
  GamingSessionLog,
  NavPage,
  NotificationItem,
  OptimizationMode,
  ProcessEntry,
  SettingsTab,
  StorageScanResult,
  SystemInfo,
  SystemMetrics,
  UserSettings,
} from './types';
import {MODE_METADATA} from './utils/recommendations';

const STORAGE_SETTINGS_KEY = 'vytron_settings_v1';
const STORAGE_LOGS_KEY = 'vytron_session_logs_v1';
const STORAGE_GAMES_KEY = 'vytron_games_v1';

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  refreshRateMs: 1500,
  autoDetectEmulator: true,
  startWithWindows: false,
  defaultMode: 'balanced',
  warnHighCpuPct: 88,
  warnHighRamPct: 85,
};

const DEFAULT_GAMES: GameEntry[] = [
  {
    id: 'preset_free_fire',
    name: 'Free Fire',
    packageName: 'com.dts.freefireth',
    emulatorId: 'bluestacks5',
    iconType: 'freefire',
    source: 'Preset Entry (Auto-detect on Windows)',
    isManual: false,
    lastPlayedAt: null,
  },
  {
    id: 'preset_free_fire_max',
    name: 'Free Fire MAX',
    packageName: 'com.dts.freefiremax',
    emulatorId: 'msi_app_player',
    iconType: 'freefire_max',
    source: 'Preset Entry (Auto-detect on Windows)',
    isManual: false,
    lastPlayedAt: null,
  },
];

const NAV_ITEMS: Array<{id: NavPage; label: string; icon: typeof Home}> = [
  {id: 'home', label: 'Home', icon: Home},
  {id: 'games', label: 'Games', icon: Gamepad2},
  {id: 'boost', label: 'Boost', icon: Zap},
  {id: 'emulators', label: 'Emulators', icon: Monitor},
  {id: 'settings', label: 'Settings', icon: Settings},
];

function formatTime(): string {
  return new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
}

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return {...DEFAULT_SETTINGS, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadLogs(): GamingSessionLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadGames(): GameEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_GAMES_KEY);
    if (!raw) return DEFAULT_GAMES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_GAMES;
  } catch {
    return DEFAULT_GAMES;
  }
}

export default function App() {
  const [page, setPage] = useState<NavPage>('home');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('preferences');
  const [notifOpen, setNotifOpen] = useState(false);

  const [settings, setSettings] = useState<UserSettings>(loadSettings);
  const [mode, setMode] = useState<OptimizationMode>(() => loadSettings().defaultMode);
  const [gamingModeActive, setGamingModeActive] = useState(false);
  const [scanningBoost, setScanningBoost] = useState(false);

  const [games, setGames] = useState<GameEntry[]>(loadGames);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [ramHistory, setRamHistory] = useState<number[]>([]);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);

  const [processes, setProcesses] = useState<ProcessEntry[]>([]);
  const [processHostNote, setProcessHostNote] = useState('Loading host process snapshot...');
  const [processesLoading, setProcessesLoading] = useState(false);

  const [scanResult, setScanResult] = useState<StorageScanResult | null>(null);
  const [scanningStorage, setScanningStorage] = useState(false);

  const [sessionLogs, setSessionLogs] = useState<GamingSessionLog[]>(loadLogs);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'boot-1',
      level: 'info',
      title: 'Live Telemetry Active',
      message: 'CPU, RAM, and disk metrics are read from the host OS. Windows-only GPU, Temp, and FPS sensors show NOT AVAILABLE.',
      timestamp: formatTime(),
    },
  ]);

  const pushNotification = useCallback(
    (level: NotificationItem['level'], title: string, message: string) => {
      const item: NotificationItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        level,
        title,
        message,
        timestamp: formatTime(),
      };
      setNotifications((prev) => [item, ...prev].slice(0, 20));
    },
    [],
  );

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota error
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(sessionLogs.slice(0, 25)));
    } catch {
      // ignore
    }
  }, [sessionLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GAMES_KEY, JSON.stringify(games));
    } catch {
      // ignore
    }
  }, [games]);

  const fetchSystemInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/system/info');
      if (!res.ok) return;
      const data: SystemInfo = await res.json();
      setSystemInfo(data);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    fetchSystemInfo();
  }, [fetchSystemInfo]);

  const fetchMetricsOnce = useCallback(async (): Promise<SystemMetrics | null> => {
    try {
      const res = await fetch('/api/system/metrics');
      if (!res.ok) return null;
      const data: SystemMetrics = await res.json();
      setMetrics(data);
      setCpuHistory((prev) => [...prev.slice(-27), data.cpuPct]);
      setRamHistory((prev) => [...prev.slice(-27), data.ramPct]);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    fetchMetricsOnce();
    const id = window.setInterval(fetchMetricsOnce, settings.refreshRateMs);
    return () => window.clearInterval(id);
  }, [fetchMetricsOnce, settings.refreshRateMs]);

  const fetchProcesses = useCallback(async () => {
    setProcessesLoading(true);
    try {
      const res = await fetch('/api/system/processes');
      if (!res.ok) return;
      const data = await res.json();
      setProcesses(Array.isArray(data.processes) ? data.processes : []);
      if (data.hostNote) setProcessHostNote(data.hostNote);
    } catch {
      setProcessHostNote('Could not retrieve process list.');
    } finally {
      setProcessesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (page === 'boost' && processes.length === 0) {
      fetchProcesses();
    }
  }, [page, processes.length, fetchProcesses]);

  const runStorageScan = useCallback(async () => {
    setScanningStorage(true);
    try {
      const res = await fetch('/api/storage/scan');
      if (!res.ok) return;
      const data: StorageScanResult = await res.json();
      setScanResult(data);
      pushNotification(
        'info',
        'Storage Scan Complete',
        `Found ${data.fileCount} eligible temp file(s) (${data.totalMb.toFixed(2)} MB).`,
      );
    } catch {
      pushNotification('warning', 'Scan Error', 'Could not scan temporary directory.');
    } finally {
      setScanningStorage(false);
    }
  }, [pushNotification]);

  const handleRunBoost = useCallback(async (): Promise<SystemMetrics | null> => {
    setScanningBoost(true);
    const modeInfo = MODE_METADATA[mode];
    const [freshMetrics] = await Promise.all([fetchMetricsOnce(), fetchProcesses()]);
    setScanningBoost(false);

    const ramUsed = freshMetrics?.ramUsedGb ?? metrics?.ramUsedGb ?? 0;
    const cpuNow = freshMetrics?.cpuPct ?? metrics?.cpuPct;
    setGamingModeActive(true);

    const entry: GamingSessionLog = {
      id: `${Date.now()}`,
      timestamp: formatTime(),
      action: 'activated',
      mode,
      ramBeforeGb: ramUsed,
      ramAfterGb: ramUsed,
      steps: [
        `Live host scan complete (${cpuNow !== undefined ? `${cpuNow.toFixed(1)}% CPU` : 'CPU N/A'}, ${ramUsed.toFixed(2)} GB RAM used).`,
        `Target priority plan set to ${modeInfo.priorityLabel} (priority changes execute in the Windows desktop app).`,
        'Windows Defender, Firewall, critical services, and Free Fire files remained untouched.',
      ],
    };
    setSessionLogs((prev) => [entry, ...prev].slice(0, 20));
    pushNotification(
      'success',
      'Boost Scan Complete',
      `${modeInfo.label} plan ready. Live host telemetry recorded.`,
    );
    return freshMetrics;
  }, [fetchMetricsOnce, fetchProcesses, metrics, mode, pushNotification]);

  const handleRestoreSettings = useCallback(() => {
    const ramUsed = metrics?.ramUsedGb ?? 0;
    setGamingModeActive(false);
    const entry: GamingSessionLog = {
      id: `${Date.now()}`,
      timestamp: formatTime(),
      action: 'restored',
      mode,
      ramBeforeGb: ramUsed,
      ramAfterGb: ramUsed,
      steps: [
        'Optimization session closed and baseline plan restored.',
        'All monitoring returned to standard profile.',
      ],
    };
    setSessionLogs((prev) => [entry, ...prev].slice(0, 20));
    pushNotification('info', 'Settings Restored', 'Returned to baseline configuration plan.');
  }, [metrics, mode, pushNotification]);

  const handleAddGame = (entry: Omit<GameEntry, 'id' | 'lastPlayedAt'>) => {
    const newGame: GameEntry = {
      ...entry,
      id: `game_${Date.now()}`,
      lastPlayedAt: null,
    };
    setGames((prev) => [newGame, ...prev]);
    pushNotification('success', 'Game Added', `${entry.name} added to your library.`);
  };

  const handleRemoveGame = (gameId: string) => {
    setGames((prev) => prev.filter((g) => g.id !== gameId));
    pushNotification('info', 'Game Removed', 'Removed title from your library.');
  };

  const handlePlayGame = async (game: GameEntry): Promise<{ok: boolean; message: string}> => {
    setGames((prev) =>
      prev.map((g) => (g.id === game.id ? {...g, lastPlayedAt: new Date().toISOString()} : g)),
    );
    try {
      const res = await fetch('/api/emulator/control', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({emulatorId: game.emulatorId, action: 'start'}),
      });
      const data = await res.json();
      const message = String(data.message || 'Launch requires Windows desktop host.');
      pushNotification(data.ok ? 'success' : 'warning', `Launch ${game.name}`, message);
      return {ok: Boolean(data.ok), message};
    } catch {
      const msg = 'Could not reach emulator launcher endpoint.';
      pushNotification('warning', `Launch ${game.name}`, msg);
      return {ok: false, message: msg};
    }
  };

  const handleNavigate = (target: NavPage, tab?: SettingsTab) => {
    setPage(target);
    if (tab) setSettingsTab(tab);
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
    if (patch.defaultMode) setMode(patch.defaultMode);
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setMode(DEFAULT_SETTINGS.defaultMode);
    pushNotification('info', 'Settings Reset', 'Restored default preferences.');
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === page) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-[#F3F6FA] text-slate-900 dark:bg-[#06090F] dark:text-slate-100">
      {/* Desktop Sidebar (5 clean tabs) */}
      <aside className="hidden lg:flex lg:w-56 lg:shrink-0 lg:flex-col border-r border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#0A0F18] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-white/[0.06] flex items-center gap-3">
          <svg viewBox="0 0 128 128" className="h-8 w-8 shrink-0" aria-hidden="true">
            <rect width="128" height="128" rx="28" fill="#06090F" stroke="#1E293B" strokeWidth="4" />
            <path d="M28 34L64 96L100 34H83L64 68L45 34H28Z" fill="#39FF88" />
            <path d="M52 34L64 55L76 34H52Z" fill="#38BDF8" />
          </svg>
          <div className="min-w-0">
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white block leading-none">
              VYTRON
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Game Booster
            </span>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39FF88] ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-[#39FF88]/14 dark:text-[#39FF88]'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-white/[0.06] text-xs">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            {MODE_METADATA[mode].label}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Refresh: {(settings.refreshRateMs / 1000).toFixed(1)}s
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-white/[0.07] bg-white/90 dark:bg-[#06090F]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg viewBox="0 0 128 128" className="h-7 w-7 lg:hidden shrink-0" aria-hidden="true">
              <rect width="128" height="128" rx="28" fill="#06090F" stroke="#1E293B" strokeWidth="4" />
              <path d="M28 34L64 96L100 34H83L64 68L45 34H28Z" fill="#39FF88" />
              <path d="M52 34L64 55L76 34H52Z" fill="#38BDF8" />
            </svg>
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
              {activeNavMeta.label}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => handleUpdateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Open notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F18] shadow-2xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-white/10">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Activity Log
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <ul className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className="text-xs space-y-0.5 pb-2 border-b border-slate-100 dark:border-white/[0.06] last:border-none"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {n.title}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {n.timestamp}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 leading-snug">{n.message}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Bottom padding on mobile keeps content clear of fixed bottom nav */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1340px] w-full mx-auto">
          {page === 'home' && (
            <HomeView
              metrics={metrics}
              cpuHistory={cpuHistory}
              ramHistory={ramHistory}
              mode={mode}
              onModeChange={setMode}
              gamingModeActive={gamingModeActive}
              onQuickBoost={handleRunBoost}
              onRestore={handleRestoreSettings}
              games={games}
              onPlayGame={(game) => {
                void handlePlayGame(game);
              }}
              onNavigate={handleNavigate}
            />
          )}
          {page === 'games' && (
            <GamesView
              games={games}
              onAddGame={handleAddGame}
              onRemoveGame={handleRemoveGame}
              onPlayGame={handlePlayGame}
              onRescanGames={() => {
                pushNotification(
                  'info',
                  'Game Library Scan',
                  'Automatic Windows Desktop shortcut scanning runs inside the downloadable PySide6 app.',
                );
              }}
            />
          )}
          {page === 'boost' && (
            <BoostView
              mode={mode}
              onModeChange={setMode}
              gamingModeActive={gamingModeActive}
              scanningBoost={scanningBoost}
              onRunBoost={handleRunBoost}
              onRestore={handleRestoreSettings}
              metrics={metrics}
              processes={processes}
              processHostNote={processHostNote}
              processesLoading={processesLoading}
              onRefreshProcesses={fetchProcesses}
              sessionLogs={sessionLogs}
            />
          )}
          {page === 'emulators' && (
            <EmulatorsView
              systemInfo={systemInfo}
              metrics={metrics}
              onRescan={() => {
                fetchSystemInfo();
                pushNotification('info', 'Emulator Scan', 'Checked all 9 supported Windows emulator adapters.');
              }}
              onNotify={(level, title, msg) => pushNotification(level, title, msg)}
            />
          )}
          {page === 'settings' && (
            <SettingsView
              activeTab={settingsTab}
              onTabChange={setSettingsTab}
              settings={settings}
              onUpdate={handleUpdateSettings}
              onResetAll={handleResetSettings}
              onNotify={(msg) => pushNotification('success', 'Settings', msg)}
              systemInfo={systemInfo}
              mode={mode}
              onModeChange={setMode}
              scanResult={scanResult}
              scanning={scanningStorage}
              onScanStorage={runStorageScan}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (compact h-16, all 5 tabs) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0A0F18]/95 backdrop-blur-md grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-emerald-700 dark:text-[#39FF88]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
