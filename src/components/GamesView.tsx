import {type FormEvent, useState} from 'react';
import {AlertCircle, Play, Plus, RefreshCw, Trash2, X} from 'lucide-react';
import {GameIcon} from './GameIcon';
import type {EmulatorId, GameEntry, GameIconType} from '../types';

interface GamesViewProps {
  games: GameEntry[];
  onAddGame: (entry: Omit<GameEntry, 'id' | 'lastPlayedAt'>) => void;
  onRemoveGame: (gameId: string) => void;
  onPlayGame: (game: GameEntry) => Promise<{ok: boolean; message: string}>;
  onRescanGames: () => void;
}

const EMULATOR_OPTIONS: Array<{id: EmulatorId; label: string}> = [
  {id: 'bluestacks5', label: 'BlueStacks 5'},
  {id: 'msi_app_player', label: 'MSI App Player'},
  {id: 'ldplayer', label: 'LDPlayer'},
  {id: 'memu', label: 'MEmu Play'},
  {id: 'nox', label: 'NoxPlayer'},
  {id: 'mumu', label: 'MuMu Player'},
  {id: 'gameloop', label: 'GameLoop'},
  {id: 'genymotion', label: 'Genymotion'},
  {id: 'android_studio', label: 'Android Studio Emulator'},
];

const EMULATOR_MAP: Record<EmulatorId, string> = EMULATOR_OPTIONS.reduce(
  (acc, item) => ({...acc, [item.id]: item.label}),
  {} as Record<EmulatorId, string>,
);

export function GamesView({
  games,
  onAddGame,
  onRemoveGame,
  onPlayGame,
  onRescanGames,
}: GamesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [emulatorId, setEmulatorId] = useState<EmulatorId>('bluestacks5');
  const [iconType, setIconType] = useState<GameIconType>('custom');
  const [feedback, setFeedback] = useState<{ok: boolean; message: string} | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    onAddGame({
      name: cleaned,
      packageName: packageName.trim(),
      emulatorId,
      iconType,
      source: 'Manual Entry',
      isManual: true,
    });
    setName('');
    setPackageName('');
    setEmulatorId('bluestacks5');
    setIconType('custom');
    setModalOpen(false);
  };

  const handlePlay = async (game: GameEntry) => {
    setLaunchingId(game.id);
    const res = await onPlayGame(game);
    setFeedback({ok: res.ok, message: `${game.name}: ${res.message}`});
    setLaunchingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Game Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Free Fire and Free Fire MAX entries with emulator mapping. Automatic shortcut scanning runs inside the Windows desktop app.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRescanGames}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Scan Games
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#39FF88] px-4 py-2 text-xs font-bold text-[#04120A] hover:bg-[#52FF99] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Game
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border p-4 flex items-start gap-3 text-sm ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-[#39FF88]/40 dark:bg-[#39FF88]/10 dark:text-[#39FF88]'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200'
          }`}
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-xs leading-relaxed">{feedback.message}</p>
        </div>
      )}

      {games.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-10 text-center space-y-3">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Your library is empty
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add Free Fire, Free Fire MAX, or any other Android emulator title manually.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {games.map((game) => (
            <article
              key={game.id}
              className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0F18] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <GameIcon iconType={game.iconType} alt={`${game.name} icon`} sizeClass="h-16 w-16" />
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                    {game.name}
                  </h2>
                  <p className="text-xs font-medium text-sky-700 dark:text-[#38BDF8] truncate">
                    {EMULATOR_MAP[game.emulatorId] || game.emulatorId}
                  </p>
                  {game.packageName && (
                    <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {game.packageName}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {game.source}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-200 dark:border-white/[0.07]">
                <button
                  type="button"
                  disabled={launchingId === game.id}
                  onClick={() => handlePlay(game)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#39FF88] py-2.5 text-xs font-bold text-[#04120A] hover:bg-[#52FF99] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {launchingId === game.id ? 'Launching...' : 'Play'}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${game.name}`}
                  onClick={() => onRemoveGame(game.id)}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 p-2.5 text-slate-500 hover:text-rose-600 hover:border-rose-300 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:border-rose-500/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Add Game Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-game-title"
            className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0F18] p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 id="add-game-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Add Game Manually
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="game-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Game Name
                </label>
                <input
                  id="game-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Free Fire MAX"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#06090F] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#39FF88]"
                />
              </div>

              <div>
                <label htmlFor="game-pkg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Android Package (optional)
                </label>
                <input
                  id="game-pkg"
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="com.dts.freefiremax"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#06090F] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#39FF88]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="game-emu" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Emulator
                  </label>
                  <select
                    id="game-emu"
                    value={emulatorId}
                    onChange={(e) => setEmulatorId(e.target.value as EmulatorId)}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#06090F] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {EMULATOR_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="game-icon" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Emblem Style
                  </label>
                  <select
                    id="game-icon"
                    value={iconType}
                    onChange={(e) => setIconType(e.target.value as GameIconType)}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#06090F] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="custom">Tactical Emblem</option>
                    <option value="freefire">Free Fire Style</option>
                    <option value="freefire_max">Free Fire MAX Style</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#39FF88] px-5 py-2 text-xs font-bold text-[#04120A] hover:bg-[#52FF99] cursor-pointer"
                >
                  Save Game
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
