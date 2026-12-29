export interface FpsAnalysisReport {
  available: boolean;
  source: string;
  sampleCount: number;
  avgFps: number;
  minFps: number;
  maxFps: number;
  low1PctFps: number;
  avgFrametimeMs: number;
  stutterCount: number;
  stutterThresholdMs: number;
  frametimesMs: number[];
  stutterIndices: number[];
  reason?: string;
}

export function analyzeFrametimes(frametimesMs: number[], source = 'Imported Capture'): FpsAnalysisReport {
  const clean = frametimesMs
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v >= 0.5 && v <= 1000);

  if (clean.length === 0) {
    return {
      available: false,
      source,
      sampleCount: 0,
      avgFps: 0,
      minFps: 0,
      maxFps: 0,
      low1PctFps: 0,
      avgFrametimeMs: 0,
      stutterCount: 0,
      stutterThresholdMs: 0,
      frametimesMs: [],
      stutterIndices: [],
      reason: 'No valid frame-time samples found. Connect PresentMon/RTSS or import a CSV capture.',
    };
  }

  const fpsValues = clean.map((ft) => 1000 / ft);
  const avgFt = clean.reduce((sum, ft) => sum + ft, 0) / clean.length;
  const avgFps = 1000 / avgFt;
  const sortedFps = [...fpsValues].sort((a, b) => a - b);
  const lowIdx = Math.max(0, Math.floor(sortedFps.length * 0.01) - 1);
  const low1PctFps = sortedFps[lowIdx];

  const sortedFt = [...clean].sort((a, b) => a - b);
  const medianFt = sortedFt[Math.floor(sortedFt.length / 2)];
  const stutterThresholdMs = Math.max(22, medianFt * 1.75);
  const stutterIndices: number[] = [];
  clean.forEach((ft, idx) => {
    if (ft >= stutterThresholdMs) {
      stutterIndices.push(idx);
    }
  });

  return {
    available: true,
    source,
    sampleCount: clean.length,
    avgFps: Number(avgFps.toFixed(1)),
    minFps: Number(Math.min(...fpsValues).toFixed(1)),
    maxFps: Number(Math.max(...fpsValues).toFixed(1)),
    low1PctFps: Number(low1PctFps.toFixed(1)),
    avgFrametimeMs: Number(avgFt.toFixed(2)),
    stutterCount: stutterIndices.length,
    stutterThresholdMs: Number(stutterThresholdMs.toFixed(2)),
    frametimesMs: clean.map((ft) => Number(ft.toFixed(2))),
    stutterIndices,
  };
}

export function parseFrametimeCsv(csvText: string, source = 'CSV Import'): FpsAnalysisReport {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return analyzeFrametimes([], source);
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const ftIdx = headers.findIndex((h) => h === 'msbetweenpresents' || h === 'frametime_ms' || h === 'frametime');
  const fpsIdx = headers.findIndex((h) => h === 'fps');

  const samples: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (ftIdx >= 0 && cols[ftIdx]) {
      const val = Number(cols[ftIdx].trim());
      if (Number.isFinite(val)) samples.push(val);
    } else if (fpsIdx >= 0 && cols[fpsIdx]) {
      const fps = Number(cols[fpsIdx].trim());
      if (Number.isFinite(fps) && fps > 0) samples.push(1000 / fps);
    }
  }
  return analyzeFrametimes(samples, source);
}

// Explicitly labeled sample benchmark dataset for offline testing of the analyzer chart.
export const SAMPLE_PRESENTMON_CSV = `MsBetweenPresents
11.1
11.2
10.9
11.4
11.0
11.3
11.8
11.2
11.1
10.8
11.5
11.0
11.6
24.8
12.1
11.3
11.0
11.2
11.4
10.9
11.1
11.5
11.2
11.8
11.0
11.3
31.2
13.4
11.5
11.1
10.9
11.2
11.4
11.0
11.3
11.2
11.1
11.5
11.2
11.0
11.6
11.1
11.3
11.2
27.4
12.0
11.2
11.1`;
