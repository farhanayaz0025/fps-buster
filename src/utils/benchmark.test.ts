import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSnapshots, type MeasurementSnapshot} from './benchmark';

const base: MeasurementSnapshot = {
  label: 'Before',
  capturedAt: '12:00:00',
  cpuPct: 60,
  ramPct: 50,
  ramUsedMb: 4000,
  gpuPct: null,
  fpsAvg: null,
};

test('reports No Measurable Change when deltas are within noise', () => {
  const after = {...base, label: 'After', cpuPct: 59.5, ramUsedMb: 4020};
  assert.equal(compareSnapshots(base, after).verdict, 'No Measurable Change');
});

test('reports Improved when load decreases significantly', () => {
  const after = {...base, label: 'After', cpuPct: 40, ramUsedMb: 3500};
  assert.equal(compareSnapshots(base, after).verdict, 'Improved');
});

test('reports Deteriorated when load increases significantly', () => {
  const after = {...base, label: 'After', cpuPct: 78, ramUsedMb: 4500};
  assert.equal(compareSnapshots(base, after).verdict, 'Deteriorated');
});
