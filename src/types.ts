export type NavPage = 'home' | 'games' | 'boost' | 'emulators' | 'settings';

export type SettingsTab = 'preferences' | 'performance' | 'hardware' | 'cleaner' | 'source';

export type GameIconType = 'freefire' | 'freefire_max' | 'custom';

export interface GameEntry {
  id: string;
  name: string;
  packageName: string;
  emulatorId: EmulatorId;
  iconType: GameIconType;
  source: string;
  isManual: boolean;
  lastPlayedAt: string | null;
}

export type OptimizationMode = 'low_end' | 'balanced' | 'max_performance';

export type EmulatorId =
  | 'bluestacks5'
  | 'msi_app_player'
  | 'ldplayer'
  | 'memu'
  | 'nox'
  | 'mumu'
  | 'gameloop'
  | 'genymotion'
  | 'android_studio';

export interface SystemMetrics {
  timestamp: number;
  hostPlatform: string;
  isWindows: boolean;
  cpuPct: number;
  ramPct: number;
  ramUsedGb: number;
  ramAvailableGb: number;
  ramTotalGb: number;
  diskUsedPct: number;
  diskFreeGb: number;
  diskTotalGb: number;
  loadAvg1m: number;
  uptimeSeconds: number;
  gpu: {
    available: boolean;
    name: string;
    utilizationPct: number | null;
    dedicatedMemUsedMb: number | null;
    dedicatedMemTotalMb: number | null;
    sharedMemUsedMb: number | null;
    driverVersion: string;
    reason: string;
  };
  cpuTemp: {
    available: boolean;
    celsius: number | null;
    source: string | null;
    reason: string;
  };
  fps: {
    available: boolean;
    current: number | null;
    reason: string;
  };
  activeEmulator: string | null;
  emulatorStatus: string;
  performanceStatus: 'Optimal' | 'Moderate Load' | 'High Load';
}

export interface EmulatorStatus {
  id: EmulatorId;
  name: string;
  processNames: string[];
  installPathHint: string;
  configPathHint: string;
  installed: boolean;
  running: boolean;
  status: string;
}

export interface SystemInfo {
  os: string;
  platform: string;
  architecture: string;
  hostname: string;
  cpuModel: string;
  cpuCores: number;
  cpuThreads: number;
  ramTotalGb: number;
  gpuName: string;
  gpuVramMb: number | null;
  gpuDriver: string;
  dedicatedGpu: boolean;
  storageTotalGb: number;
  storageFreeGb: number;
  emulators: EmulatorStatus[];
}

export interface ProcessEntry {
  pid: number;
  name: string;
  memoryMb: number;
  cpuPct: number;
  status: string;
  protected: boolean;
}

export interface ScanFileEntry {
  name: string;
  path: string;
  sizeBytes: number;
  category: string;
}

export interface StorageScanResult {
  scannedRoot: string;
  fileCount: number;
  totalBytes: number;
  totalMb: number;
  readOnlyNotice: string;
  files: ScanFileEntry[];
}

export interface NotificationItem {
  id: string;
  level: 'info' | 'success' | 'warning';
  title: string;
  message: string;
  timestamp: string;
}

export interface GamingSessionLog {
  id: string;
  timestamp: string;
  action: 'activated' | 'restored';
  mode: OptimizationMode;
  ramBeforeGb: number;
  ramAfterGb: number;
  steps: string[];
}

export interface UserSettings {
  theme: 'dark' | 'light';
  refreshRateMs: 1000 | 1500 | 2500 | 5000;
  autoDetectEmulator: boolean;
  startWithWindows: boolean;
  defaultMode: OptimizationMode;
  warnHighCpuPct: number;
  warnHighRamPct: number;
}
