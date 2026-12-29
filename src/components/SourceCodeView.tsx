import {useEffect, useState} from 'react';
import {Download, FileCode2, Folder} from 'lucide-react';

interface TreeFile {
  path: string;
  size: number;
}

export function SourceCodeView() {
  const [files, setFiles] = useState<TreeFile[]>([]);
  const [selectedPath, setSelectedPath] = useState('README.md');
  const [content, setContent] = useState('Loading project file...');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/project/tree')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.files)) {
          setFiles(data.files);
        }
      })
      .catch(() => setFiles([]));
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    setLoading(true);
    fetch(`/api/project/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((data) => setContent(data.content ?? 'Unable to read file.'))
      .catch(() => setContent('Unable to read file.'))
      .finally(() => setLoading(false));
  }, [selectedPath]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Windows Python Source & EXE Build
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse the complete PySide6 desktop codebase and download it as a ready-to-build ZIP archive for Windows 10/11.
          </p>
        </div>

        <a
          href="/api/project/download-zip"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 dark:bg-[#39FF88] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#04120A] hover:opacity-90 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download VYTRON-FPS-BOOSTER.zip
        </a>
      </div>

      {/* Build Steps Note */}
      <section className="vytron-glass rounded-xl p-5 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs text-slate-600 dark:text-slate-300">
        <div>
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1">
            1. Extract on Windows 10/11
          </p>
          <p>Install Python 3.12+ (64-bit) with PATH enabled, extract the ZIP, and run <span className="font-mono">pip install -r requirements.txt</span>.</p>
        </div>
        <div>
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1">
            2. Run Tests & App
          </p>
          <p>Verify all modules via <span className="font-mono">python -m unittest discover -s tests -v</span>, then start with <span className="font-mono">python main.py</span>.</p>
        </div>
        <div>
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1">
            3. Package Windows EXE
          </p>
          <p>Run <span className="font-mono">build\build_windows.bat</span> to compile <span className="font-mono">dist\VYTRON-FPS-BOOSTER.exe</span> via PyInstaller.</p>
        </div>
      </section>

      {/* File Explorer */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="vytron-glass rounded-xl p-3 lg:col-span-4 max-h-[520px] overflow-y-auto">
          <div className="flex items-center gap-2 px-2 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10 mb-2">
            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
            <span>VYTRON-FPS-BOOSTER ({files.length} files)</span>
          </div>
          <ul className="space-y-0.5">
            {files.map((f) => {
              const active = f.path === selectedPath;
              return (
                <li key={f.path}>
                  <button
                    type="button"
                    onClick={() => setSelectedPath(f.path)}
                    className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-[#39FF88]/15 dark:text-[#39FF88]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {f.path}
                    </span>
                    <span className="text-[10px] opacity-70 tabular-nums shrink-0">
                      {Math.max(1, Math.round(f.size / 1024))} KB
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="vytron-glass rounded-xl overflow-hidden lg:col-span-8 flex flex-col max-h-[520px]">
          <div className="border-b border-slate-200 dark:border-white/10 px-4 py-2.5 flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
            <span className="truncate">{selectedPath}</span>
            {loading && <span>Loading...</span>}
          </div>
          <pre
            className={`p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-auto leading-relaxed flex-1 ${
              selectedPath.endsWith('.md') ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
            }`}
          >
            {content}
          </pre>
        </div>
      </section>
    </div>
  );
}
