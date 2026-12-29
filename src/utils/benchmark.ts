export interface MeasurementSnapshot {
  label: string;
  capturedAt: string;
  cpuPct: number | null;
  ramPct: number | null;
  ramUsedMb: number | null;
  gpuPct: number | null;
  fpsAvg: number | null;
}

export interface BenchmarkComparison {
  before: MeasurementSnapshot;
  after: MeasurementSnapshot;
  deltas: {
    cpuPct: number | null;
    ramUsedMb: number | null;
    gpuPct: number | null;
    fpsAvg: number | null;
  };
  verdict: 'Improved' | 'Mixed Results' | 'No Measurable Change' | 'Deteriorated';
  summary: string;
}

function diff(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null;
  return Number((b - a).toFixed(2));
}

export function compareSnapshots(before: MeasurementSnapshot, after: MeasurementSnapshot): BenchmarkComparison {
  const cpuPct = diff(before.cpuPct, after.cpuPct);
  const ramUsedMb = diff(before.ramUsedMb, after.ramUsedMb);
  const gpuPct = diff(before.gpuPct, after.gpuPct);
  const fpsAvg = diff(before.fpsAvg, after.fpsAvg);

  let score = 0;
  let signals = 0;

  if (cpuPct !== null && Math.abs(cpuPct) >= 2) {
    signals += 1;
    score += cpuPct < 0 ? 1 : -1;
  }
  if (ramUsedMb !== null && Math.abs(ramUsedMb) >= 64) {
    signals += 1;
    score += ramUsedMb < 0 ? 1 : -1;
  }
  if (fpsAvg !== null && Math.abs(fpsAvg) >= 1.5) {
    signals += 1;
    score += fpsAvg > 0 ? 1 : -1;
  }

  let verdict: BenchmarkComparison['verdict'] = 'No Measurable Change';
  let summary = 'Differences between snapshots are within normal measurement noise.';
  if (signals > 0 && score > 0) {
    verdict = 'Improved';
    summary = 'Measured resource overhead decreased or FPS improved.';
  } else if (signals > 0 && score < 0) {
    verdict = 'Deteriorated';
    summary = 'Measured load increased or performance worsened. Consider restoring original settings.';
  } else if (signals > 0) {
    verdict = 'Mixed Results';
    summary = 'Some metrics improved while others worsened. Check each delta carefully.';
  }

  return {
    before,
    after,
    deltas: {cpuPct, ramUsedMb, gpuPct, fpsAvg},
    verdict,
    summary,
  };
}
