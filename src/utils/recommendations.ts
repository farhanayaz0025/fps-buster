import type {EmulatorId, OptimizationMode} from '../types';

export interface EmulatorCapability {
  id: EmulatorId;
  name: string;
  supportedRenderers: string[];
  supportedFps: number[];
  supportedResolutions: string[];
  supportedDpi: number[];
  maxCpuCores: number;
  maxRamMb: number;
}

export interface BottleneckAnalysis {
  primaryBottleneck: string;
  isIntelIgpu: boolean;
  isSkylakeHd530: boolean;
  findings: string[];
}

export interface RecommendationResult {
  emulatorId: EmulatorId;
  emulatorName: string;
  hardwareTier: 'Entry / Low-End' | 'Integrated / Mid-Range' | 'Mid-Range' | 'High-End';
  primaryBottleneck: string;
  realisticFpsExpectation: string;
  cpuCores: number;
  ramMb: number;
  resolution: string;
  dpi: number;
  renderer: string;
  fpsLimit: number;
  notes: string[];
  capabilities: EmulatorCapability;
}

export const MODE_METADATA: Record<
  OptimizationMode,
  {label: string; shortDesc: string; priorityLabel: string; targetCap: number}
> = {
  low_end: {
    label: 'Low-End Mode',
    shortDesc: 'Lower resolution and memory footprint to maximize stability on integrated GPUs.',
    priorityLabel: 'Above Normal',
    targetCap: 60,
  },
  balanced: {
    label: 'Balanced Mode',
    shortDesc: 'Keep 720p clarity while reserving CPU threads for Windows 11 scheduling.',
    priorityLabel: 'Above Normal',
    targetCap: 60,
  },
  max_performance: {
    label: 'Maximum Available Performance',
    shortDesc: 'Allocate maximum safe resources within real hardware limits.',
    priorityLabel: 'High',
    targetCap: 60,
  },
};

export const EMULATOR_CAPABILITIES: Record<EmulatorId, EmulatorCapability> = {
  bluestacks5: {id: 'bluestacks5', name: 'BlueStacks 5', supportedRenderers: ['OpenGL', 'DirectX', 'Vulkan'], supportedFps: [60, 90, 120, 240], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  msi_app_player: {id: 'msi_app_player', name: 'MSI App Player', supportedRenderers: ['OpenGL', 'DirectX', 'Vulkan'], supportedFps: [60, 90, 120, 240], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  ldplayer: {id: 'ldplayer', name: 'LDPlayer', supportedRenderers: ['OpenGL', 'DirectX'], supportedFps: [60, 90, 120], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  memu: {id: 'memu', name: 'MEmu Play', supportedRenderers: ['OpenGL', 'DirectX'], supportedFps: [60, 90, 120], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  nox: {id: 'nox', name: 'NoxPlayer', supportedRenderers: ['OpenGL', 'DirectX'], supportedFps: [60, 120], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  mumu: {id: 'mumu', name: 'MuMu Player', supportedRenderers: ['Vulkan', 'DirectX'], supportedFps: [60, 90, 120], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  gameloop: {id: 'gameloop', name: 'GameLoop', supportedRenderers: ['OpenGL+', 'DirectX+', 'Smart Mode'], supportedFps: [60, 90, 120], supportedResolutions: ['1024x576', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  genymotion: {id: 'genymotion', name: 'Genymotion', supportedRenderers: ['OpenGL', 'ANGLE'], supportedFps: [60], supportedResolutions: ['1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
  android_studio: {id: 'android_studio', name: 'Android Studio Emulator', supportedRenderers: ['Hardware (ANGLE)', 'Host GPU (OpenGL)', 'SwiftShader'], supportedFps: [60], supportedResolutions: ['960x540', '1280x720', '1600x900', '1920x1080'], supportedDpi: [160, 240, 320], maxCpuCores: 8, maxRamMb: 8192},
};

export function analyzeBottlenecks(
  cpuCores: number,
  cpuThreads: number,
  ramGb: number,
  gpuName: string,
  dedicatedGpu: boolean,
): BottleneckAnalysis {
  const gpuLower = (gpuName || '').toLowerCase();
  const isSkylakeHd530 = gpuLower.includes('hd graphics 530') || gpuLower.includes('hd 530');
  const isIntelIgpu = gpuLower.includes('intel') && !dedicatedGpu;
  const findings: string[] = [];

  let primaryBottleneck = 'Balanced / No Severe Bottleneck';
  if (!dedicatedGpu) {
    primaryBottleneck = 'Integrated GPU';
    if (isSkylakeHd530) {
      findings.push(
        'Intel HD Graphics 530 (Skylake GT2) has no dedicated VRAM and limited fillrate. 1080p or Vulkan will cause severe frame drops.',
      );
    } else {
      findings.push('Integrated graphics shares system memory bandwidth and has lower shader throughput.');
    }
  } else if (cpuThreads <= 4) {
    primaryBottleneck = 'CPU Thread Count';
  } else if (ramGb < 8) {
    primaryBottleneck = 'System Memory';
  }

  if (cpuThreads <= 4) {
    findings.push(
      `Only ${cpuThreads} logical thread(s) available: allocating all cores starves Windows 11 DWM and audio scheduling.`,
    );
  }
  if (ramGb >= 12) {
    findings.push(
      `${ramGb.toFixed(1)} GB RAM is abundant; allocating over 4096 MB to Free Fire gives minimal FPS gain.`,
    );
  } else if (ramGb < 6) {
    findings.push(
      `Low RAM (${ramGb.toFixed(1)} GB) risks page-file stuttering when background apps stay open.`,
    );
  }

  return {primaryBottleneck, isIntelIgpu, isSkylakeHd530, findings};
}

export function classifyHardwareTier(
  cpuCores: number,
  ramGb: number,
  dedicatedGpu: boolean,
): RecommendationResult['hardwareTier'] {
  if (cpuCores <= 2 || ramGb < 6) return 'Entry / Low-End';
  if (cpuCores <= 4 || ramGb < 12 || !dedicatedGpu) {
    return dedicatedGpu ? 'Mid-Range' : 'Integrated / Mid-Range';
  }
  return 'High-End';
}

export function recommendEmulatorSettings(params: {
  emulatorId: EmulatorId;
  cpuCores: number;
  cpuThreads?: number;
  ramGb: number;
  gpuName: string;
  dedicatedGpu: boolean;
  mode: OptimizationMode;
}): RecommendationResult {
  const cap = EMULATOR_CAPABILITIES[params.emulatorId] || EMULATOR_CAPABILITIES.bluestacks5;
  const threads = params.cpuThreads ?? params.cpuCores;
  const tier = classifyHardwareTier(params.cpuCores, params.ramGb, params.dedicatedGpu);
  const bn = analyzeBottlenecks(params.cpuCores, threads, params.ramGb, params.gpuName, params.dedicatedGpu);
  const gpuLower = (params.gpuName || '').toLowerCase();

  const safeCores = Math.max(1, Math.min(cap.maxCpuCores, params.cpuCores > 2 ? params.cpuCores - 1 : 1));
  let cpuCores = safeCores;
  if (params.mode === 'low_end') {
    cpuCores = Math.max(1, Math.min(safeCores, 2));
  } else if (params.mode === 'max_performance' && params.cpuCores >= 4) {
    cpuCores = Math.min(safeCores, params.cpuCores === 4 && threads === 4 ? 3 : 4);
  } else {
    cpuCores = Math.max(1, Math.min(safeCores, threads <= 4 ? 2 : 4));
  }

  const reserveGb = params.ramGb >= 8 ? 2.5 : 1.5;
  const usableRamMb = Math.max(1024, (params.ramGb - reserveGb) * 1024);
  const modeCapMb = params.mode === 'low_end' ? 2048 : params.ramGb >= 12 ? 4096 : 3072;
  const boundedRam = Math.min(usableRamMb, modeCapMb, cap.maxRamMb);
  const ramMb = [1024, 2048, 3072, 4096, 6144, 8192].reduce((best, step) => (step <= boundedRam ? step : best), 1024);

  let resolution = '1600x900';
  let dpi = 240;
  if (params.mode === 'low_end' && !params.dedicatedGpu && cap.supportedResolutions.includes('960x540')) {
    resolution = '960x540';
    dpi = 160;
  } else if (!params.dedicatedGpu || tier === 'Entry / Low-End') {
    resolution = '1280x720';
    dpi = params.mode === 'low_end' ? 160 : 240;
  } else if (params.mode === 'balanced' && tier === 'High-End') {
    resolution = '1920x1080';
    dpi = 240;
  }
  if (!cap.supportedResolutions.includes(resolution)) {
    resolution = cap.supportedResolutions[0];
  }

  let renderer = cap.supportedRenderers[0];
  if (cap.id === 'gameloop') {
    renderer = bn.isIntelIgpu ? 'DirectX+' : params.dedicatedGpu ? 'OpenGL+' : 'Smart Mode';
  } else if (bn.isIntelIgpu && cap.supportedRenderers.includes('DirectX')) {
    renderer = 'DirectX';
  } else if (
    (gpuLower.includes('nvidia') || gpuLower.includes('amd') || gpuLower.includes('radeon')) &&
    cap.supportedRenderers.includes('Vulkan') &&
    params.mode === 'max_performance'
  ) {
    renderer = 'Vulkan';
  } else if (cap.supportedRenderers.includes('OpenGL')) {
    renderer = 'OpenGL';
  }

  let targetFps = 60;
  let realisticFpsExpectation = '40–60 FPS (Free Fire Smooth) · 30–48 FPS (Free Fire MAX)';
  if (params.dedicatedGpu) {
    if (params.mode === 'low_end') {
      targetFps = 60;
      realisticFpsExpectation = '55–60 FPS stable cap';
    } else if (params.mode === 'max_performance' && tier === 'High-End') {
      targetFps = 120;
      realisticFpsExpectation = '90–120 FPS depending on emulator version';
    } else {
      targetFps = 90;
      realisticFpsExpectation = '60–90 FPS depending on scene load';
    }
  }
  const fpsLimit = cap.supportedFps.reduce((prev, curr) =>
    Math.abs(curr - targetFps) < Math.abs(prev - targetFps) ? curr : prev,
  );

  const notes = [
    ...bn.findings,
    `Reserved ${Math.max(1, params.cpuCores - cpuCores)} CPU core(s) for Windows scheduling and audio threads.`,
  ];
  if (bn.isSkylakeHd530) {
    notes.push('Avoid Vulkan on HD Graphics 530; DirectX with 720p (or 540p in Low-End Mode) delivers steadier frame pacing.');
  }

  return {
    emulatorId: cap.id,
    emulatorName: cap.name,
    hardwareTier: tier,
    primaryBottleneck: bn.primaryBottleneck,
    realisticFpsExpectation,
    cpuCores,
    ramMb,
    resolution,
    dpi,
    renderer,
    fpsLimit,
    notes,
    capabilities: cap,
  };
}
