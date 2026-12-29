import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateHeadroomScore} from './performanceScore.ts';

test('returns NOT AVAILABLE when metrics are missing or non-finite', () => {
  const missingCpu = calculateHeadroomScore(null, 45);
  assert.equal(missingCpu.available, false);
  assert.equal(missingCpu.score, null);
  assert.equal(missingCpu.label, 'NOT AVAILABLE');

  const nanRam = calculateHeadroomScore(25, Number.NaN);
  assert.equal(nanRam.available, false);
  assert.equal(nanRam.score, null);
});

test('computes deterministic headroom score and status label', () => {
  const ready = calculateHeadroomScore(10, 20);
  assert.equal(ready.available, true);
  assert.equal(ready.score, 86);
  assert.equal(ready.label, 'Ready');

  const moderate = calculateHeadroomScore(45, 35);
  assert.equal(moderate.score, 60);
  assert.equal(moderate.label, 'Moderate Load');
});

test('clamps out-of-range inputs cleanly', () => {
  const clamped = calculateHeadroomScore(140, -15);
  assert.equal(clamped.score, 45);
  assert.equal(clamped.label, 'High Load');
});
