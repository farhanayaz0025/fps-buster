import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';
const PROJECT_DIR = path.resolve(__dirname, 'VYTRON-FPS-BOOSTER');
const DIST_DIR = path.resolve(__dirname, 'dist');
const SAFE_TEMP_EXTS = new Set(['.tmp', '.temp', '.log', '.cache', '.bak', '.old', '.dmp']);
const CRITICAL_NAMES = new Set([
  'init', 'systemd', 'kthreadd', 'sshd', 'bash', 'sh', 'node', 'tsx', 'vite', 'esbuild',
  'system', 'smss.exe', 'csrss.exe', 'wininit.exe', 'services.exe', 'lsass.exe',
  'svchost.exe', 'dwm.exe', 'explorer.exe', 'msmpeng.exe', 'securityhealthservice.exe',
]);

// Previous CPU tick snapshot for accurate delta CPU % calculation.
let prevCpu = readCpuTimes();

function readCpuTimes(): {idle: number; total: number} {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq;
  }
  return {idle, total};
}

function getCpuUsagePct(): number {
  const curr = readCpuTimes();
  const diffTotal = curr.total - prevCpu.total;
  const diffIdle = curr.idle - prevCpu.idle;
  prevCpu = curr;
  if (diffTotal <= 0) return 0;
  const pct = ((diffTotal - diffIdle) / diffTotal) * 100;
  return Number(Math.max(0, Math.min(100, pct)).toFixed(1));
}

function getDiskStats(): {totalGb: number; freeGb: number; usedPct: number} {
  try {
    const stat = fs.statfsSync('/');
    const totalBytes = stat.blocks * stat.bsize;
    const freeBytes = stat.bavail * stat.bsize;
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    const totalGb = Number((totalBytes / 1024 ** 3).toFixed(1));
    const freeGb = Number((freeBytes / 1024 ** 3).toFixed(1));
    const usedPct = totalBytes > 0 ? Number(((usedBytes / totalBytes) * 100).toFixed(1)) : 0;
    return {totalGb, freeGb, usedPct};
  } catch {
    return {totalGb: 0, freeGb: 0, usedPct: 0};
  }
}

function readCpuTemperature(): {available: boolean; celsius: number | null; source: string | null; reason: string} {
  try {
    const thermalRoot = '/sys/class/thermal';
    if (fs.existsSync(thermalRoot)) {
      const entries = fs.readdirSync(thermalRoot).filter((e) => e.startsWith('thermal_zone'));
      for (const entry of entries) {
        const tempPath = path.join(thermalRoot, entry, 'temp');
        if (fs.existsSync(tempPath)) {
          const raw = Number(fs.readFileSync(tempPath, 'utf8').trim());
          if (Number.isFinite(raw) && raw > 0) {
            return {
              available: true,
              celsius: Number((raw > 200 ? raw / 1000 : raw).toFixed(1)),
              source: entry,
              reason: 'Live kernel thermal zone sensor',
            };
          }
        }
      }
    }
  } catch {
    // Fall through to honest unavailable response.
  }
  return {
    available: false,
    celsius: null,
    source: null,
    reason: 'No hardware temperature sensor exposed on this host.',
  };
}

function readHostProcesses(): Array<{
  pid: number;
  name: string;
  memoryMb: number;
  cpuPct: number;
  status: string;
  protected: boolean;
}> {
  const results: Array<{
    pid: number;
    name: string;
    memoryMb: number;
    cpuPct: number;
    status: string;
    protected: boolean;
  }> = [];

  try {
    const entries = fs.readdirSync('/proc').filter((e) => /^\d+$/.test(e));
    for (const pidStr of entries) {
      const pid = Number(pidStr);
      try {
        const statusText = fs.readFileSync(path.join('/proc', pidStr, 'status'), 'utf8');
        const nameMatch = statusText.match(/^Name:\s+(.+)$/m);
        const stateMatch = statusText.match(/^State:\s+(\S+)/m);
        const rssMatch = statusText.match(/^VmRSS:\s+(\d+)\s+kB$/m);
        const name = (nameMatch?.[1] || `pid-${pid}`).trim();
        const rssKb = Number(rssMatch?.[1] || 0);
        const memoryMb = Number((rssKb / 1024).toFixed(1));
        if (memoryMb <= 0 && !rssMatch) continue;
        const stateMap: Record<string, string> = {
          R: 'running',
          S: 'sleeping',
          D: 'waiting',
          Z: 'zombie',
          T: 'stopped',
        };
        const status = stateMap[stateMatch?.[1] || 'S'] || 'running';
        const isProtected = pid <= 10 || CRITICAL_NAMES.has(name.toLowerCase());
        results.push({
          pid,
          name,
          memoryMb,
          cpuPct: 0,
          status,
          protected: isProtected,
        });
      } catch {
        continue;
      }
    }
  } catch {
    // Non-proc environment fallback: show current node server process only.
    const mem = process.memoryUsage();
    results.push({
      pid: process.pid,
      name: 'node',
      memoryMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
      cpuPct: 0,
      status: 'running',
      protected: true,
    });
  }

  results.sort((a, b) => b.memoryMb - a.memoryMb);
  return results.slice(0, 60);
}

function listProjectFiles(baseDir: string, currentDir: string = baseDir): Array<{path: string; size: number}> {
  const files: Array<{path: string; size: number}> = [];
  if (!fs.existsSync(currentDir)) return files;
  for (const entry of fs.readdirSync(currentDir, {withFileTypes: true})) {
    if (entry.name === '__pycache__' || entry.name.endsWith('.pyc') || entry.name === 'vytron.db') continue;
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listProjectFiles(baseDir, full));
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      files.push({
        path: path.relative(baseDir, full).replace(/\\/g, '/'),
        size: stat.size,
      });
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/system/metrics', (_req, res) => {
    const cpuPct = getCpuUsagePct();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = Math.max(0, totalMem - freeMem);
    const ramPct = totalMem > 0 ? Number(((usedMem / totalMem) * 100).toFixed(1)) : 0;
    const disk = getDiskStats();
    const temp = readCpuTemperature();
    const loadAvg = os.loadavg();

    let performanceStatus = 'Optimal';
    if (cpuPct >= 88 || ramPct >= 88) {
      performanceStatus = 'High Load';
    } else if (cpuPct >= 68 || ramPct >= 72) {
      performanceStatus = 'Moderate Load';
    }

    res.json({
      timestamp: Date.now(),
      hostPlatform: `${os.type()} ${os.release()}`,
      isWindows: os.platform() === 'win32',
      cpuPct,
      ramPct,
      ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(2)),
      ramAvailableGb: Number((freeMem / 1024 ** 3).toFixed(2)),
      ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(2)),
      diskUsedPct: disk.usedPct,
      diskFreeGb: disk.freeGb,
      diskTotalGb: disk.totalGb,
      loadAvg1m: Number((loadAvg[0] || 0).toFixed(2)),
      uptimeSeconds: Math.floor(os.uptime()),
      gpu: {
        available: false,
        name: 'Unavailable on web preview host',
        utilizationPct: null,
        dedicatedMemUsedMb: null,
        dedicatedMemTotalMb: null,
        sharedMemUsedMb: null,
        driverVersion: 'Unavailable',
        reason: 'Windows GPU Performance Counters and WMI require running the Windows desktop build.',
      },
      cpuTemp: temp,
      fps: {
        available: false,
        current: null,
        reason: 'Live FPS capture requires PresentMon or RTSS running alongside an Android emulator on Windows.',
      },
      activeEmulator: null,
      emulatorStatus: 'Not detected (Linux preview host — run the Windows EXE for live detection)',
      performanceStatus,
    });
  });

  app.get('/api/system/info', (_req, res) => {
    const cpus = os.cpus();
    const disk = getDiskStats();
    const rawModel = cpus[0]?.model?.trim() || '';
    const cpuModel = !rawModel || rawModel.toLowerCase() === 'unknown' ? 'Virtual CPU (Host masked)' : rawModel;
    res.json({
      os: `${os.type()} ${os.release()}`,
      platform: os.platform(),
      architecture: os.arch(),
      hostname: os.hostname(),
      cpuModel,
      cpuCores: Math.max(1, Math.floor(cpus.length / 2) || cpus.length),
      cpuThreads: cpus.length || 1,
      ramTotalGb: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
      gpuName: 'Unavailable on web preview host',
      gpuVramMb: null,
      gpuDriver: 'Unavailable',
      dedicatedGpu: false,
      storageTotalGb: disk.totalGb,
      storageFreeGb: disk.freeGb,
      emulators: [
        {
          id: 'bluestacks5',
          name: 'BlueStacks 5',
          processNames: ['HD-Player.exe', 'Bluestacks.exe', 'BstkSVC.exe'],
          installPathHint: 'C:\\Program Files\\BlueStacks_nxt\\HD-Player.exe',
          configPathHint: 'C:\\ProgramData\\BlueStacks_nxt\\bluestacks.conf',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'msi_app_player',
          name: 'MSI App Player',
          processNames: ['HD-Player.exe', 'Bluestacks.exe', 'HD-Frontend.exe'],
          installPathHint: 'C:\\Program Files\\BlueStacks_msi5\\HD-Player.exe',
          configPathHint: 'C:\\ProgramData\\BlueStacks_msi5\\bluestacks.conf',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'ldplayer',
          name: 'LDPlayer',
          processNames: ['dnplayer.exe', 'LdVBoxHeadless.exe', 'Ld9BoxHeadless.exe'],
          installPathHint: 'C:\\LDPlayer\\LDPlayer9\\dnplayer.exe',
          configPathHint: 'C:\\LDPlayer\\LDPlayer9\\vms\\config\\leidian0.config',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'memu',
          name: 'MEmu Play',
          processNames: ['MEmu.exe', 'MEmuHeadless.exe', 'MEmuConsole.exe'],
          installPathHint: 'C:\\Program Files\\Microvirt\\MEmu\\MEmu.exe',
          configPathHint: 'C:\\Program Files\\Microvirt\\MEmu\\MemuHyperv VMs',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'nox',
          name: 'NoxPlayer',
          processNames: ['Nox.exe', 'NoxVMHandle.exe', 'MultiPlayerManager.exe'],
          installPathHint: 'C:\\Program Files (x86)\\Nox\\bin\\Nox.exe',
          configPathHint: '%LOCALAPPDATA%\\Nox\\conf.ini',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'mumu',
          name: 'MuMu Player',
          processNames: ['MuMuPlayer.exe', 'MuMuVMMHeadless.exe', 'NemuPlayer.exe'],
          installPathHint: 'C:\\Program Files\\Netease\\MuMuPlayer-12.0\\shell\\MuMuPlayer.exe',
          configPathHint: 'C:\\Program Files\\Netease\\MuMuPlayer-12.0\\vms',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'gameloop',
          name: 'GameLoop',
          processNames: ['AndroidEmulatorEx.exe', 'AndroidEmulator.exe', 'AppMarket.exe'],
          installPathHint: 'C:\\Program Files\\TxGameAssistant\\UI\\AndroidEmulatorEx.exe',
          configPathHint: 'C:\\Program Files\\TxGameAssistant\\UI\\config.ini',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'genymotion',
          name: 'Genymotion',
          processNames: ['genymotion.exe', 'player.exe', 'VBoxHeadless.exe'],
          installPathHint: 'C:\\Program Files\\Genymobile\\Genymotion\\genymotion.exe',
          configPathHint: '%LOCALAPPDATA%\\Genymobile\\Genymotion\\deployed',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
        {
          id: 'android_studio',
          name: 'Android Studio Emulator',
          processNames: ['emulator.exe', 'qemu-system-x86_64.exe'],
          installPathHint: '%LOCALAPPDATA%\\Android\\Sdk\\emulator\\emulator.exe',
          configPathHint: '%USERPROFILE%\\.android\\avd\\*.avd\\config.ini',
          installed: false,
          running: false,
          status: 'Unavailable on Linux web host',
        },
      ],
    });
  });

  app.post('/api/emulator/control', (req, res) => {
    const emulatorId = String(req.body?.emulatorId || '');
    const action = String(req.body?.action || '');
    const allowedActions = ['start', 'stop', 'restart', 'optimize', 'backup', 'restore'];
    if (!emulatorId || !allowedActions.includes(action)) {
      res.status(400).json({
        ok: false,
        status: 'invalid_request',
        message: 'Provide a valid emulatorId and action (start, stop, restart, optimize, backup, restore).',
      });
      return;
    }
    res.status(501).json({
      ok: false,
      status: 'windows_host_required',
      message: `Cannot run '${action}' on '${emulatorId}' from the Linux web preview host. Run the downloaded Windows desktop app on Windows 11 to manage real emulator processes and config backups.`,
    });
  });

  app.get('/api/system/processes', (_req, res) => {
    const processes = readHostProcesses();
    res.json({
      count: processes.length,
      hostNote: 'Live host processes read from /proc. Windows-only termination and priority changes execute in the desktop app.',
      processes,
    });
  });

  app.get('/api/storage/scan', (_req, res) => {
    const tmpDir = os.tmpdir();
    const files: Array<{name: string; path: string; sizeBytes: number; category: string}> = [];
    let totalBytes = 0;

    try {
      for (const entry of fs.readdirSync(tmpDir, {withFileTypes: true})) {
        if (files.length >= 120) break;
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!SAFE_TEMP_EXTS.has(ext)) continue;
        const full = path.join(tmpDir, entry.name);
        try {
          const stat = fs.statSync(full);
          totalBytes += stat.size;
          files.push({
            name: entry.name,
            path: full,
            sizeBytes: stat.size,
            category: 'Host Temp',
          });
        } catch {
          continue;
        }
      }
    } catch {
      // ignore permission errors
    }

    res.json({
      scannedRoot: tmpDir,
      fileCount: files.length,
      totalBytes,
      totalMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      readOnlyNotice: 'Web preview runs read-only temp estimation. File deletion executes only inside the Windows desktop app after explicit confirmation.',
      files,
    });
  });

  app.get('/api/project/tree', (_req, res) => {
    const files = listProjectFiles(PROJECT_DIR);
    res.json({
      rootName: 'VYTRON-FPS-BOOSTER',
      fileCount: files.length,
      files,
    });
  });

  app.get('/api/project/file', (req, res) => {
    const relPath = String(req.query.path || '').replace(/^\/+/, '');
    if (!relPath || relPath.includes('..')) {
      res.status(400).json({error: 'Invalid file path'});
      return;
    }
    const target = path.resolve(PROJECT_DIR, relPath);
    if (!target.startsWith(PROJECT_DIR + path.sep)) {
      res.status(403).json({error: 'Access denied'});
      return;
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.status(404).json({error: 'File not found'});
      return;
    }
    const content = fs.readFileSync(target, 'utf8');
    res.json({path: relPath, content});
  });

  app.get('/api/project/download-zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const folder = zip.folder('VYTRON-FPS-BOOSTER');
      if (!folder) {
        res.status(500).json({error: 'Failed to create archive'});
        return;
      }
      const files = listProjectFiles(PROJECT_DIR);
      for (const file of files) {
        const full = path.join(PROJECT_DIR, file.path);
        const content = fs.readFileSync(full);
        folder.file(file.path, content);
      }
      const buffer = await zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE'});
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="VYTRON-FPS-BOOSTER.zip"');
      res.send(buffer);
    } catch (err) {
      console.error('Zip generation failed:', err);
      res.status(500).json({error: 'Could not generate project archive'});
    }
  });

  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`VYTRON FPS BOOSTER running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
