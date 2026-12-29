import {useState} from 'react';
import {FolderSearch, ShieldAlert, Trash2} from 'lucide-react';
import type {StorageScanResult} from '../types';

interface CleanerViewProps {
  scanResult: StorageScanResult | null;
  scanning: boolean;
  onScan: () => void;
  onConfirmNotice: (message: string) => void;
}

export function CleanerView({scanResult, scanning, onScan, onConfirmNotice}: CleanerViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Safe Storage Cleaner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Scans temporary files and emulator logs for safe space estimation. Never deletes user documents, game assets, or account data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderSearch className="h-4 w-4" aria-hidden="true" />
            {scanning ? 'Scanning...' : 'Scan Temp Files'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={!scanResult || scanResult.fileCount === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clean Reviewed Files
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="vytron-glass rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Temporary Files Found</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {scanResult ? scanResult.fileCount : '--'}
          </p>
        </div>
        <div className="vytron-glass rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Reclaimable Space</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 dark:text-[#39FF88] tabular-nums">
            {scanResult ? `${scanResult.totalMb.toFixed(2)} MB` : '--'}
          </p>
        </div>
        <div className="vytron-glass rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Scanned Temp Directory</p>
          <p className="mt-2 font-mono text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
            {scanResult ? scanResult.scannedRoot : 'Not scanned yet'}
          </p>
        </div>
      </section>

      {/* Results Table */}
      <section className="vytron-glass rounded-xl overflow-hidden">
        {scanResult ? (
          <>
            <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
              {scanResult.readOnlyNotice}
            </div>
            {scanResult.files.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                Temp directory is already clean — zero eligible temporary files found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">File Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Size (KB)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                    {scanResult.files.map((file) => (
                      <tr key={file.path}>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-800 dark:text-slate-200">
                          {file.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {file.category}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                          {(file.sizeBytes / 1024).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No storage scan performed yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click Scan Temp Files to inspect eligible `.tmp`, `.log`, `.cache`, and `.dmp` files safely.
            </p>
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      {confirmOpen && scanResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cleaner-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0C1014] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 id="cleaner-dialog-title" className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Confirm Cleanup Action
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  You reviewed {scanResult.fileCount} temporary file(s) ({scanResult.totalMb.toFixed(2)} MB).
                  This web preview runs in read-only safety mode so container files are never deleted. Inside the Windows desktop app, confirmed cleanup removes only validated temporary files.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onConfirmNotice(
                    `Safety confirmation logged for ${scanResult.fileCount} temp file(s). Actual deletion runs in the Windows EXE.`,
                  );
                }}
                className="rounded-lg bg-emerald-600 dark:bg-[#39FF88] px-4 py-2 text-sm font-semibold text-white dark:text-[#04120A] hover:opacity-90 cursor-pointer"
              >
                Acknowledge Read-Only Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
