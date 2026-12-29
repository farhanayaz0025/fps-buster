import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBottlenecks,
  classifyHardwareTier,
  EMULATOR_CAPABILITIES,
  recommendEmulatorSettings,
} from './recommendations';

test('supports all 9 required Windows Android emulators', () => {
  assert.equal(Object.keys(EMULATOR_CAPABILITIES).length, 9);
});

test('diagnoses Intel Core i5-6500 + HD 530 bottleneck honestly', () => {
  const bn = analyzeBottlenecks(4, 4, 16, 'Intel HD Graphics 530', false);
  assert.equal(bn.primaryBottleneck, 'Integrated GPU');
  assert.equal(bn.isSkylakeHd530, true);

  const rec = recommendEmulatorSettings({
    emulatorId: 'bluestacks5',
    cpuCores: 4,
    cpuThreads: 4,
    ramGb: 16,
    gpuName: 'Intel HD Graphics 530',
    dedicatedGpu: false,
    mode: 'balanced',
  });
  assert.equal(rec.renderer, 'DirectX');
  assert.equal(rec.resolution, '1280x720');
  assert.equal(rec.fpsLimit, 60);
  assert.equal(rec.cpuCores, 2);
  assert.equal(rec.ramMb, 4096);
});

test('drops HD 530 low-end mode to 960x540 when supported', () => {
  const rec = recommendEmulatorSettings({
    emulatorId: 'ldplayer',
    cpuCores: 4,
    cpuThreads: 4,
    ramGb: 16,
    gpuName: 'Intel HD Graphics 530',
    dedicatedGpu: false,
    mode: 'low_end',
  });
  assert.equal(rec.resolution, '960x540');
  assert.equal(rec.fpsLimit, 60);
});

test('classifies hardware tiers accurately', () => {
  assert.equal(classifyHardwareTier(2, 4, false), 'Entry / Low-End');
  assert.equal(classifyHardwareTier(4, 16, false), 'Integrated / Mid-Range');
  assert.equal(classifyHardwareTier(8, 16, true), 'High-End');
});
