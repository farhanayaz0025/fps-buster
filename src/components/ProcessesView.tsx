import {useMemo, useState} from 'react';
import {Lock, RefreshCw, Search} from 'lucide-react';
import type {ProcessEntry} from '../types';

interface ProcessesViewProps {
  processes: ProcessEntry[];
  hostNote: string;
  loading: boolean;
  onRefresh: () => void;
}

export function ProcessesView({processes, hostNote, loading, onRefresh}: ProcessesViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'user' | 'protected'>('all');
  const [sortBy, setSortBy] = useState<'memoryMb' | 'name' | 'pid'>('memoryMb');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return processes
      .filter((p) => {
        if (filter === 'protected' && !p.protected) return false;
        if (filter === 'user' && p.protected) return false;
        if (q && !p.name.toLowerCase().includes(q) && !String(p.pid).includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'pid') return a.pid - b.pid;
        return b.memoryMb - a.memoryMb;
      });
  }, [processes, query, filter, sortBy]);

  const maxMem = Math.max(100, ...processes.map((p) => p.memoryMb));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            RAM & CPU Process Manager
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{hostNote}</p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh List
        </button>
      </div>

      {/* Controls */}
      <div className="vytron-glass rounded-xl p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="process-search" className="sr-only">
            Filter processes by name or PID
          </label>
          <input
            id="process-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by process name or PID..."
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050708] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#39FF88]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/5 p-1">
            {([
              ['all', 'All'],
              ['user', 'Non-Critical'],
              ['protected', 'Protected'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#39FF88]/20 dark:text-[#39FF88]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label htmlFor="process-sort" className="sr-only">
            Sort processes
          </label>
          <select
            id="process-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'memoryMb' | 'name' | 'pid')}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#050708] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="memoryMb">Sort: Memory (High → Low)</option>
            <option value="name">Sort: Name (A → Z)</option>
            <option value="pid">Sort: PID</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="vytron-glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-mono">PID</th>
                <th className="py-3 px-4">Process Name</th>
                <th className="py-3 px-4 text-right">Memory (MB)</th>
                <th className="py-3 px-4 w-44 hidden sm:table-cell">Relative Share</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4 text-right">Safety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                    No matching processes found.
                  </td>
                </tr>
              ) : (
                filtered.map((proc) => {
                  const pct = Math.max(2, Math.round((proc.memoryMb / maxMem) * 100));
                  return (
                    <tr
                      key={proc.pid}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {proc.pid}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {proc.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                        {proc.memoryMb.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 hidden sm:table-cell">
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              proc.protected
                                ? 'bg-cyan-600 dark:bg-[#22D3EE]'
                                : 'bg-emerald-600 dark:bg-[#39FF88]'
                            }`}
                            style={{width: `${pct}%`}}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {proc.status}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs">
                        {proc.protected ? (
                          <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-[#22D3EE] font-medium">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Protected
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">Standard</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
