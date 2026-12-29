export interface HeadroomScoreResult {
  available: boolean;
  score: number | null;
  label: 'Ready' | 'Moderate Load' | 'High Load' | 'NOT AVAILABLE';
  basis: string;
}

/**
 * Computes a transparent 0-100 system headroom score strictly from measured
 * CPU and RAM utilization. Never invents or simulates a score when inputs are missing.
 */
export function calculateHeadroomScore(
  cpuPct: number | null | undefined,
  ramPct: number | null | undefined,
): HeadroomScoreResult {
  if (
    cpuPct === null ||
    cpuPct === undefined ||
    ramPct === null ||
    ramPct === undefined ||
    !Number.isFinite(cpuPct) ||
    !Number.isFinite(ramPct)
  ) {
    return {
      available: false,
      score: null,
      label: 'NOT AVAILABLE',
      basis: 'Live CPU and RAM measurements required.',
    };
  }

  const cpuClamped = Math.max(0, Math.min(100, cpuPct));
  const ramClamped = Math.max(0, Math.min(100, ramPct));
  const score = Math.round((100 - cpuClamped) * 0.55 + (100 - ramClamped) * 0.45);

  let label: HeadroomScoreResult['label'] = 'Ready';
  if (score < 50) {
    label = 'High Load';
  } else if (score < 75) {
    label = 'Moderate Load';
  }

  return {
    available: true,
    score,
    label,
    basis: `Calculated from live CPU (${cpuClamped.toFixed(1)}%) and RAM (${ramClamped.toFixed(1)}%).`,
  };
}
