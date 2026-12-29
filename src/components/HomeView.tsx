import {ChevronRight, Monitor, Play, RotateCcw, Zap} from 'lucide-react';
import {CircularGauge} from './CircularGauge';
import {GameIcon} from './GameIcon';
import {LiveAreaChart} from './LiveAreaChart';
import type {
  EmulatorId,
  GameEntry,
  NavPage,
  OptimizationMode,
  SettingsTab,
  SystemMetrics,
} from '../types';
import {calculateHeadroomScore} from '../utils/performanceScore';
import {MODE_METADATA} from '../utils/recommendations';

interface HomeViewProps {
  metrics: SystemMetrics | null;
  cpuHistory: number[];
  ramHistory: number[];
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  gamingModeActive: boolean;
  onQuickBoost: () => void;
  onRestore: () => void;
  games: GameEntry[];
  onPlayGame: (game: GameEntry) => void;
  onNavigate: (page: NavPage, settingsTab?: SettingsTab) => void;
}

const EMULATOR_LABELS: Record<EmulatorId, string> = {
  bluestacks5: 'BlueStacks 5',
  msi_app_player: 'MSI App Player',
  ldplayer: 'LDPlayer',
  memu: 'MEmu Play',
  nox: 'NoxPlayer',
  mumu: 'MuMu Player',
  gameloop: 'GameLoop',
  genymotion: 'Genymotion',
  android_studio: 'Android Studio',
};

const MODES: OptimizationMode[] = ['low_end', 'balanced', 'max_performance'];

function formatLastPlayed(iso: string | null): string {
  if (!iso) return 'Not launched yet';
  try {
    const dt = new Date(iso);
    return `Last played ${dt.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;
  } catch {
    return 'Not launched yet';
  }
}

export function HomeView({
  metrics,
  cpuHistory,
  ramHistory,
  mode,
  onModeChange,
  gamingModeActive,
  onQuickBoost,
  onRestore,
  games,
  onPlayGame,
  onNavigate,
}: HomeViewProps) {
  const headroom = calculateHeadroomScore(metrics?.cpuPct ?? null, metrics?.ramPct ?? null);
  const recentGames = [...games]
    .sort((a, b) => (b.lastPlayedAt || '').localeCompare(a.lastPlayedAt || ''))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Top Game Booster Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 sm:p-8 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(57,255,136,0.09),_transparent_60%)]"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          {/* Left: Headroom Score */}
          <div className="flex flex-col items-center gap-2 order-2 lg:order-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-700 dark:text-[#22D3EE]">
              System Headroom
            </p>
            <CircularGauge
              label={headroom.label}
              value={headroom.score}
              unit=""
              accent={
                headroom.score === null
                  ? 'cyan'
                  : headroom.score >= 75
                    ? 'emerald'
                    : headroom.score >= 50
                      ? 'amber'
                      : 'rose'
              }
              size="lg"
              sublabel={headroom.basis}
            />
          </div>

          {/* Center: Signature BOOST Orb */}
          <div className="flex flex-col items-center justify-center gap-4 order-1 lg:order-2">
            <button
              type="button"
              onClick={gamingModeActive ? onRestore : onQuickBoost}
              aria-label={gamingModeActive ? 'Restore original settings' : 'Boost system now'}
              className={`group relative h-44 w-44 rounded-full flex flex-col items-center justify-center transition-transform duration-200 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39FF88]/50 ${
                gamingModeActive
                  ? 'bg-[#0D1A26] border-2 border-[#38BDF8] text-[#38BDF8] shadow-[0_0_40px_rgba(56,189,248,0.28)]'
                  : 'bg-[#39FF88] border-4 border-[#39FF88]/30 text-[#04120A] shadow-[0_0_44px_rgba(57,255,136,0.34)] hover:bg-[#52FF99]'
              }`}
            >
              {gamingModeActive ? (
                <>
                  <RotateCcw className="h-9 w-9 mb-1.5" aria-hidden="true" />
                  <span className="font-display text-lg font-extrabold tracking-wider uppercase">
                    RESTORE
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest opacity-80 mt-0.5">
                    Mode Active
                  </span>
                </>
              ) : (
                <>
                  <Zap className="h-10 w-10 mb-1 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
                  <span className="font-display text-2xl font-extrabold tracking-wider uppercase">
                    BOOST
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-75 mt-0.5">
                    Scan &amp; Plan
                  </span>
                </>
              )}
            </button>

            <div className="text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {gamingModeActive
                  ? `${MODE_METADATA[mode].label} Active`
                  : 'One-Click Optimization'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {metrics?.fps.available && metrics.fps.current !== null
                  ? `Live FPS: ${metrics.fps.current.toFixed(0)}`
                  : 'FPS: NOT AVAILABLE (Requires PresentMon / RTSS)'}
              </p>
            </div>
          </div>

          {/* Right: Active Emulator & Mode Selector */}
          <div className="space-y-4 order-3">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#06090F] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Monitor className="h-4 w-4 text-sky-600 dark:text-[#38BDF8]" aria-hidden="true" />
                  <span>Active Emulator</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('emulators')}
                  className="text-xs font-medium text-sky-600 dark:text-[#38BDF8] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  All 9
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                {metrics?.activeEmulator || 'No Active Emulator'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {metrics?.emulatorStatus || 'Checking Windows emulator processes...'}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Optimization Profile
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#06090F] p-1 border border-slate-200 dark:border-white/[0.06]">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onModeChange(m)}
                    className={`rounded-lg py-2 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
          </div>
        </div>
      </section>

      {/* Circular Telemetry Gauges */}
      <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Live Resource Monitors
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Measured directly from host OS telemetry · Unavailable Windows sensors remain blank
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings', 'performance')}
            className="text-xs font-medium text-cyan-700 dark:text-[#22D3EE] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            Frame-Time &amp; FPS Monitor
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 items-start justify-items-center">
          <CircularGauge
            label="CPU Usage"
            value={metrics ? metrics.cpuPct : null}
            accent={metrics && metrics.cpuPct >= 85 ? 'rose' : 'emerald'}
            sublabel={metrics ? `Load 1m: ${metrics.loadAvg1m}` : 'Sampling...'}
          />
          <CircularGauge
            label="RAM Usage"
            value={metrics ? metrics.ramPct : null}
            accent={metrics && metrics.ramPct >= 85 ? 'amber' : 'blue'}
            sublabel={
              metrics
                ? `${metrics.ramUsedGb.toFixed(1)} / ${metrics.ramTotalGb.toFixed(1)} GB`
                : 'Sampling...'
            }
          />
          <CircularGauge
            label="GPU Usage"
            value={metrics?.gpu.utilizationPct ?? null}
            accent="cyan"
            sublabel={metrics?.gpu.available ? metrics.gpu.name : 'Windows counters required'}
          />
          <CircularGauge
            label="Disk Usage"
            value={metrics ? metrics.diskUsedPct : null}
            accent="blue"
            sublabel={
              metrics ? `${metrics.diskFreeGb.toFixed(1)} GB free` : 'Sampling...'
            }
          />
        </div>
      </section>

      {/* Recently Played Games + Live Graphs */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <section className="xl:col-span-3 rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recently Played Games
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="text-xs font-medium text-emerald-700 dark:text-[#39FF88] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Open Library ({games.length})
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentGames.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
              No games in your library yet. Open the Games tab to add Free Fire or another emulator title.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {recentGames.map((game) => (
                <div
                  key={game.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0E1522] p-3.5"
                >
                  <GameIcon iconType={game.iconType} alt={`${game.name} emblem`} sizeClass="h-14 w-14" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {game.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {EMULATOR_LABELS[game.emulatorId] || game.emulatorId}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                      {formatLastPlayed(game.lastPlayedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayGame(game)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#39FF88] px-3 py-2 text-xs font-bold text-[#04120A] hover:bg-[#52FF99] transition-colors shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    Play
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="xl:col-span-2 rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Live Telemetry Trend
          </h2>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">CPU Utilization</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-[#39FF88] tabular-nums">
                  {metrics ? `${metrics.cpuPct.toFixed(1)}%` : '—'}
                </span>
              </div>
              <LiveAreaChart
                label="CPU Utilization"
                unit="%"
                data={cpuHistory}
                color="green"
                maxValue={100}
                height={96}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">RAM Utilization</span>
                <span className="font-mono font-semibold text-cyan-700 dark:text-[#22D3EE] tabular-nums">
                  {metrics ? `${metrics.ramPct.toFixed(1)}%` : '—'}
                </span>
              </div>
              <LiveAreaChart
                label="RAM Utilization"
                unit="%"
                data={ramHistory}
                color="cyan"
                maxValue={100}
                height={96}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
