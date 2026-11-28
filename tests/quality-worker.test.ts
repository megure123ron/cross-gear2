import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/engine/game/index.ts';
import {
  autoQuality, nextQualitySetting, parseQualitySetting, qualityLabel, resolveQuality,
} from '../src/ui/fx/quality.ts';
import { thinkCpuStep } from '../src/ui/cpuClient.ts';

test('quality setting parsing, cycling, labels, and auto/manual resolution', () => {
  assert.equal(parseQualitySetting(null), 'auto');
  assert.equal(parseQualitySetting('invalid'), 'auto');
  assert.equal(parseQualitySetting('low'), 'low');
  assert.equal(nextQualitySetting('auto'), 'high');
  assert.equal(nextQualitySetting('high'), 'mid');
  assert.equal(nextQualitySetting('mid'), 'low');
  assert.equal(nextQualitySetting('low'), 'auto');
  assert.equal(qualityLabel('auto'), '自動');
  assert.equal(qualityLabel('high'), '高');
  assert.equal(qualityLabel('mid'), '中');
  assert.equal(qualityLabel('low'), '低');

  assert.equal(autoQuality({ cores: 8, reducedMotion: true }), 'low');
  assert.equal(autoQuality({ cores: 2, reducedMotion: false }), 'low');
  assert.equal(autoQuality({ cores: 4, memory: 2, reducedMotion: false }), 'low');
  assert.equal(autoQuality({ cores: 4, memory: 4, reducedMotion: false }), 'mid');
  assert.equal(autoQuality({ cores: 8, memory: 8, reducedMotion: false }), 'high');

  assert.equal(resolveQuality('high', { cores: 2, reducedMotion: true }), 'high');
  assert.equal(resolveQuality('low', { cores: 8, reducedMotion: false }), 'low');
  assert.equal(resolveQuality('auto', { cores: 8, reducedMotion: false }), 'high');
});

test('thinkCpuStep computes a valid CpuStep asynchronously and honors AbortSignal', async () => {
  const core = createGame({ seed: 7 });
  const step = await thinkCpuStep(core, 'beginner');
  assert.ok(step.kind === 'move' || step.kind === 'ability');

  const ac = new AbortController();
  ac.abort();
  await assert.rejects(() => thinkCpuStep(core, 'beginner', ac.signal));
});
