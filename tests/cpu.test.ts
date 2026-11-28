import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, turnLegalMoves } from '../src/engine/game/index.ts';
import type { GameCore } from '../src/engine/game/index.ts';
import { applyCpuStep, chooseCpuStep, playCpuTurn } from '../src/engine/ai/index.ts';
import type { CpuLevel } from '../src/engine/ai/index.ts';
import { parseSfen } from '../src/engine/shogi/index.ts';

const mulberry = (a: number) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const sf = (s: string, gauge = { b: 5, w: 5 }): GameCore => createGame({ shogi: parseSfen(s), gauge, seed: 3 });
const levels: CpuLevel[] = ['beginner', 'intermediate', 'advanced'];

test('every level plays a legal full turn from the start position', () => {
  for (const level of levels) {
    const g = createGame({ seed: 1 });
    const { core, steps } = playCpuTurn(g, level, mulberry(5));
    assert.equal(core.turn.player, 'w', level);
    assert.ok(steps.length >= 1);
  }
});

test('intermediate and advanced take a free rook; beginner always has a legal move', () => {
  const g = sf('k8/9/9/9/9/4r4/4P4/9/4K4 b - 1');
  for (const level of ['intermediate', 'advanced'] as const) {
    const step = chooseCpuStep(g, level, mulberry(1));
    assert.equal(step.kind, 'move', level);
    if (step.kind === 'move') assert.ok(step.move.type === 'move' && step.move.to.r === 5 && step.move.to.c === 4, level);
  }
  const step = chooseCpuStep(g, 'beginner', mulberry(2));
  assert.ok(step.kind !== 'move' || turnLegalMoves(g).length > 0);
});

test('when only an ability can escape check, the CPU uses it (wall)', () => {
  const g = sf('+p2lkl3/4R4/4P4/9/9/9/9/9/4K4 w - 1', { b: 2, w: 4 });
  assert.equal(g.result, null); // 能力で逃れられるので詰みではない
  for (const level of levels) {
    const step = chooseCpuStep(g, level, mulberry(9));
    assert.equal(step.kind, 'ability', level);
    assert.equal(step.kind === 'ability' && step.abilityId, 'wall', level);
    const next = applyCpuStep(g, step);
    assert.ok(turnLegalMoves(next).length > 0, level);
  }
});

test('multi-move sequences terminate: CPU vs CPU for 25 turns without errors', () => {
  let g = createGame({ seed: 7 });
  const rand = mulberry(7);
  for (let i = 0; i < 25 && !g.result; i++) g = playCpuTurn(g, i % 2 ? 'intermediate' : 'beginner', rand).core;
  assert.ok(g.result === null || g.result.type !== undefined);
});
