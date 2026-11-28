import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove, initialState, isCheckmate, isInCheck, legalMoves, parseSfen, toSfen, START_SFEN,
} from '../src/engine/shogi/index.ts';
import type { GameState, Move } from '../src/engine/shogi/index.ts';

const perft = (s: GameState, depth: number): number => {
  const moves = legalMoves(s);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(applyMove(s, m), depth - 1), 0);
};

test('SFEN round trip', () => {
  assert.equal(toSfen(initialState()), START_SFEN.replace(/ 1$/, ''));
  const s = '4k4/9/9/4+p4/4R4/9/9/9/4K4 w 2Pg';
  assert.equal(toSfen(parseSfen(s)), '4k4/9/9/4+p4/4R4/9/9/9/4K4 w 2Pg');
});

test('perft from start position (standard values)', () => {
  const s = initialState();
  assert.equal(perft(s, 1), 30);
  assert.equal(perft(s, 2), 900);
  assert.equal(perft(s, 3), 25470);
  assert.equal(perft(s, 4), 719731);
});

test('nifu: no pawn drop on a file with own pawn', () => {
  const s = parseSfen('4k4/9/9/9/9/9/4P4/9/4K4 b P 1');
  const drops = legalMoves(s).filter((m) => m.type === 'drop' && m.kind === 'P');
  assert.ok(drops.length > 0);
  assert.ok(drops.every((m) => m.to.c !== 4));
});

test('uchifuzume: pawn-drop mate is illegal, non-mate is legal', () => {
  const isDrop = (m: Move) => m.type === 'drop' && m.kind === 'P' && m.to.r === 1 && m.to.c === 8;
  assert.ok(!legalMoves(parseSfen('8k/6S2/7G1/9/9/9/9/9/4K4 b P 1')).some(isDrop));
  assert.ok(legalMoves(parseSfen('8k/6S2/9/9/9/9/9/9/4K4 b P 1')).some(isDrop));
});

test('checkmate detection', () => {
  const s = parseSfen('8k/6S1P/7G1/9/9/9/9/9/4K4 w - 1');
  assert.ok(isInCheck(s));
  assert.ok(isCheckmate(s));
  assert.ok(!isCheckmate(initialState()));
});

test('forced promotion and dead-end drops', () => {
  const s = parseSfen('k8/4P4/9/9/9/9/9/9/4K4 b - 1');
  const pm = legalMoves(s).filter((m) => m.type === 'move' && m.from.r === 1 && m.from.c === 4 && m.to.r === 0);
  assert.equal(pm.length, 1);
  assert.equal(pm[0].type === 'move' && pm[0].promote, true);
  const h = parseSfen('k8/9/9/9/9/9/9/9/4K4 b NLP 1');
  const ds = legalMoves(h).filter((m) => m.type === 'drop');
  assert.ok(ds.every((m) => !(m.kind === 'N' && m.to.r <= 1)));
  assert.ok(ds.every((m) => !((m.kind === 'L' || m.kind === 'P') && m.to.r === 0)));
});

test('captured promoted piece goes to hand as base kind', () => {
  const s = parseSfen('k8/9/9/4+p4/4R4/9/9/9/4K4 b - 1');
  const cap = legalMoves(s).find((m) => m.type === 'move' && m.to.r === 3 && m.to.c === 4)!;
  assert.equal(applyMove(s, cap).hands.b.P, 1);
});

test('step-block hook stops sliding pieces (future walls)', () => {
  const s = parseSfen('k8/9/9/9/4R4/9/9/9/4K4 b - 1');
  const wall = (a: { r: number; c: number }, b: { r: number; c: number }) =>
    a.c === 4 && b.c === 4 && Math.min(a.r, b.r) === 1 && Math.max(a.r, b.r) === 2;
  const ups = legalMoves(s, { isStepBlocked: wall })
    .filter((m) => m.type === 'move' && m.from.r === 4 && m.from.c === 4 && m.to.c === 4 && m.to.r < 4);
  assert.deepEqual([...new Set(ups.map((m) => (m as any).to.r))].sort(), [2, 3]);
});
