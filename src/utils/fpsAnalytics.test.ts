import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeFrametimes, parseFrametimeCsv, SAMPLE_PRESENTMON_CSV} from './fpsAnalytics';

test('returns unavailable when given empty frametime list', () => {
  const res = analyzeFrametimes([]);
  assert.equal(res.available, false);
  assert.equal(res.sampleCount, 0);
});

test('detects stutter spikes and computes FPS stats accurately', () => {
  const samples = [...Array(18).fill(16.6), 48.0, 16.6];
  const res = analyzeFrametimes(samples, 'Unit Test');
  assert.equal(res.available, true);
  assert.equal(res.sampleCount, 20);
  assert.equal(res.stutterCount, 1);
  assert.ok(res.maxFps > res.minFps);
  assert.ok(res.low1PctFps <= res.avgFps);
});

test('parses PresentMon-style CSV sample dataset', () => {
  const res = parseFrametimeCsv(SAMPLE_PRESENTMON_CSV, 'Sample');
  assert.equal(res.available, true);
  assert.ok(res.sampleCount > 40);
  assert.equal(res.stutterCount, 3);
});
