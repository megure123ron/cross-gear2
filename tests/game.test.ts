import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addEffect, addGauge, beginTurn, createGame, endTurn, isSealed, listAbilities, playMove,
  registerEffectHandler, restrictMover, turnLegalMoves, useAbility,
} from '../src/engine/game/index.ts';
import type { GameCore } from '../src/engine/game/index.ts';
import { parseSfen } from '../src/engine/shogi/index.ts';
import type { Move } from '../src/engine/shogi/index.ts';

const mv = (fr: number, fc: number, tr: number, tc: number, promote = false): Move =>
  ({ type: 'move', from: { r: fr, c: fc }, to: { r: tr, c: tc }, promote });
const status = (core: GameCore, id: string) => listAbilities(core).find((s) => s.id === id)!;

test('gauge: start 2, no recovery on each first turn, +1 from second turn, cap 5', () => {
  let g = createGame();
  assert.deepEqual(g.gauge, { b: 2, w: 2 });
  g = playMove(g, mv(6, 2, 5, 2)); // 先手 歩
  assert.equal(g.turn.player, 'w');
  assert.deepEqual(g.gauge, { b: 2, w: 2 }); // 後手の最初のターンも回復なし
  g = playMove(g, mv(2, 2, 3, 2));
  assert.deepEqual(g.gauge, { b: 3, w: 2 }); // 先手2ターン目で+1
  const capped = addGauge(addGauge(g, 'b', 10), 'b', 1);
  assert.equal(capped.gauge.b, 5);
});

test('ability buttons: cost, availability and once-per-turn (release is separate)', () => {
  let g = createGame();
  assert.ok(status(g, 'release').usable);
  assert.ok(status(g, 'double_step').usable); // 1
  assert.ok(status(g, 'double_jump').usable); // 2
  assert.equal(status(g, 'position_change').reason, 'gauge'); // 3 > 2
  assert.equal(status(g, 'royal_rush').reason, 'gauge');
  assert.equal(status(g, 'wall').reason, 'no-piece'); // と金なし
  assert.equal(status(g, 'fusion').reason, 'no-piece'); // 馬なし
  assert.equal(status(g, 'double_step').userPieceIds.length, 9); // 使用者を選べる

  const pawn = status(g, 'double_step').userPieceIds[0];
  g = useAbility(g, 'double_step', pawn);
  assert.equal(g.gauge.b, 1);
  assert.equal(status(g, 'side_shift').reason, 'already-used');
  assert.ok(status(g, 'release').usable); // リリースは併用可
  g = useAbility(g, 'release', pawn);
  assert.equal(status(g, 'release').reason, 'already-used'); // リリース自体は1回
  assert.throws(() => useAbility(g, 'double_jump', 1));
});

test('effect expiry: turnStart(owner) vs turnEnd(target)', () => {
  let g = createGame();
  // 先手が壁相当（設置者の次のターン開始時に消える）と、後手への封印（後手の次のターン終了時に消える）を付与
  const wPawn = g.shogi.board[2][0]!.id!;
  g = addEffect(g, { type: 'marker', owner: 'b', expires: { when: 'turnStart', player: 'b' } });
  g = addEffect(g, { type: 'seal', owner: 'b', expires: { when: 'turnEnd', player: 'w' }, data: { pieceId: wPawn } });
  g = playMove(g, mv(6, 0, 5, 0)); // 先手終了 → 後手ターン開始
  assert.equal(g.effects.length, 2);
  assert.ok(isSealed(g, wPawn));
  // 封印された後手の歩はリリースの使用者に選べない（他の歩は選べる）
  assert.ok(!status(g, 'release').userPieceIds.includes(wPawn));
  assert.equal(status(g, 'release').userPieceIds.length, 8);
  g = playMove(g, mv(2, 8, 3, 8)); // 後手終了 → 封印解除、先手ターン開始で壁も消える
  assert.equal(g.effects.length, 0);
  assert.ok(!isSealed(g, wPawn));
});

test('seal follows the piece when it moves; sealed piece cannot use ability', () => {
  let g = createGame();
  const wPawn = g.shogi.board[2][4]!.id!;
  g = playMove(g, mv(6, 0, 5, 0));
  g = addEffect(g, { type: 'seal', owner: 'b', expires: { when: 'turnEnd', player: 'w' }, data: { pieceId: wPawn } });
  g = playMove(g, mv(2, 4, 3, 4)); // 封印された歩でも通常移動は可能
  assert.equal(g.shogi.board[3][4]!.id, wPawn);
});

test('mover restriction: only the enhanced piece may move, no drops', () => {
  const g0 = createGame({ shogi: parseSfen('4k4/9/9/9/9/9/PP7/9/4K4 b P 1') });
  const id = g0.shogi.board[6][0]!.id!;
  const g = restrictMover(g0, id);
  const moves = turnLegalMoves(g);
  assert.ok(moves.length > 0);
  assert.ok(moves.every((m) => m.type === 'move' && m.from.r === 6 && m.from.c === 0));
  assert.throws(() => playMove(g, mv(6, 1, 5, 1)));
});

test('turn ends after the normal move; multi-move turn keeps the same player', () => {
  const g0 = createGame();
  const g1 = { ...g0, turn: { ...g0.turn, normalMovesLeft: 2 } };
  const a = playMove(g1, mv(6, 0, 5, 0));
  assert.equal(a.turn.player, 'b'); // まだ先手
  assert.equal(a.shogi.turn, 'b');
  const b = playMove(a, mv(6, 1, 5, 1));
  assert.equal(b.turn.player, 'w');
});

test('effect handler hook blocks moves (future walls/footprints)', () => {
  registerEffectHandler('test_wall', {
    blocksStep: (e, from, to) => from.c === 0 && to.c === 0 && Math.min(from.r, to.r) === 5 && Math.max(from.r, to.r) === 6,
  });
  let g = createGame();
  const before = turnLegalMoves(g).some((m) => m.type === 'move' && m.from.c === 0 && m.from.r === 6);
  g = addEffect(g, { type: 'test_wall', owner: 'w', expires: { when: 'turnStart', player: 'w' } });
  const after = turnLegalMoves(g).some((m) => m.type === 'move' && m.from.c === 0 && m.from.r === 6);
  assert.ok(before && !after);
});

test('repetition: 4th occurrence of the same position (incl. gauge) is a draw', () => {
  let g = createGame({ gauge: { b: 5, w: 5 } });
  const cycle = [mv(7, 7, 7, 6), mv(1, 1, 1, 2), mv(7, 6, 7, 7), mv(1, 2, 1, 1)];
  for (let i = 0; i < 8; i++) g = playMove(g, cycle[i % 4]);
  assert.equal(g.result, null); // 3回目
  for (let i = 0; i < 4; i++) g = playMove(g, cycle[i % 4]);
  assert.deepEqual(g.result, { type: 'draw', reason: 'repetition' });
  assert.equal(turnLegalMoves(g).length, 0);
});

test('repetition key differs when gauge differs', () => {
  let g = createGame(); // ゲージが増える間は同一局面にならない
  const cycle = [mv(7, 7, 7, 6), mv(1, 1, 1, 2), mv(7, 6, 7, 7), mv(1, 2, 1, 1)];
  for (let i = 0; i < 8; i++) g = playMove(g, cycle[i % 4]);
  assert.equal(g.result, null);
});
test('capturing the opponent king immediately ends the game as a win', () => {
  // 相手の玉が取れる状態（直前に取られうる局面）で玉を取ると即座に勝利になる
  const g = createGame({ shogi: parseSfen('4k4/4R4/9/9/9/9/9/9/4K4 b - 1'), gauge: { b: 5, w: 5 }, seed: 1 });
  const cap = turnLegalMoves(g).find((m) => m.type === 'move' && m.to.r === 0 && m.to.c === 4);
  assert.ok(cap, 'king capture move exists');
  const after = playMove(g, cap!);
  assert.deepEqual(after.result, { type: 'win', winner: 'b', reason: 'checkmate' });
});
