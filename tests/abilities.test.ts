import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  abilityInputs, addEffect, buildModifiers, createGame, endTurn, listAbilities, performAbility,
  playMove, stopSequence, turnLegalMoves,
} from '../src/engine/game/index.ts';
import type { GameCore } from '../src/engine/game/index.ts';
import { isKingAttacked, parseSfen } from '../src/engine/shogi/index.ts';
import type { Move } from '../src/engine/shogi/index.ts';

const G5 = { b: 5, w: 5 };
const sf = (s: string, gauge = G5, seed = 7): GameCore => createGame({ shogi: parseSfen(s), gauge, seed });
const at = (g: GameCore, r: number, c: number): number => g.shogi.board[r][c]!.id!;
const mv = (fr: number, fc: number, tr: number, tc: number, promote = false): Move =>
  ({ type: 'move', from: { r: fr, c: fc }, to: { r: tr, c: tc }, promote });
const dests = (g: GameCore, r: number, c: number): string[] =>
  [...new Set(turnLegalMoves(g).filter((m) => m.type === 'move' && m.from.r === r && m.from.c === c)
    .map((m) => { const t = (m as Extract<Move, { type: 'move' }>).to; return `${t.r},${t.c}`; }))].sort();
const status = (g: GameCore, id: string) => listAbilities(g).find((s) => s.id === id)!;

test('release: user pawn goes to the opponent hand, gauge +1, normal move follows', () => {
  let g = sf('4k4/9/9/9/9/9/4P4/9/4K4 b - 1', { b: 2, w: 2 });
  g = performAbility(g, 'release', at(g, 6, 4));
  assert.equal(g.shogi.board[6][4], null);
  assert.equal(g.shogi.hands.w.P, 1);
  assert.equal(g.gauge.b, 3);
  assert.ok(turnLegalMoves(g).length > 0); // 通常移動はそのあと行える
  assert.equal(g.turn.player, 'b');
  assert.equal(status(g, 'release').usable, false); // 歩がいない
});

test('release: promoted piece sacrificed by royal_rush goes to hand unpromoted', () => {
  let g = sf('k8/9/9/9/9/9/P8/9/4K4 b - 1');
  const king = at(g, 8, 4);
  g = performAbility(g, 'royal_rush', king, { sacrificeId: at(g, 6, 0) });
  assert.equal(g.shogi.hands.w.P, 1);
});

test('double_step: up to 2 forward, capture on 2nd square, no jumping, only that pawn moves', () => {
  let g = sf('k8/9/9/9/4p4/9/4P4/9/4K4 b - 1');
  assert.deepEqual(dests(g, 6, 4), ['5,4']);
  g = performAbility(g, 'double_step', at(g, 6, 4));
  assert.deepEqual(dests(g, 6, 4), ['4,4', '5,4']);
  assert.ok(turnLegalMoves(g).every((m) => m.type === 'move' && m.from.r === 6 && m.from.c === 4));
  assert.equal(g.gauge.b, 4);
  const b0 = sf('k8/9/9/9/9/4p4/4P4/9/4K4 b - 1');
  const blocked = performAbility(b0, 'double_step', at(b0, 6, 4));
  assert.deepEqual(dests(blocked, 6, 4), ['5,4']); // 途中の駒は飛び越せない
});

test('side_shift (lance +1 sideways) and side_shift_plus (promoted lance up to 2)', () => {
  let g = sf('k8/9/9/9/9/9/4L4/9/4K4 b - 1');
  g = performAbility(g, 'side_shift', at(g, 6, 4));
  assert.ok(dests(g, 6, 4).includes('6,3') && dests(g, 6, 4).includes('6,5'));
  assert.ok(!dests(g, 6, 4).includes('6,6'));
  let h = sf('k8/9/9/9/9/9/4+L1p2/9/4K4 b - 1');
  h = performAbility(h, 'side_shift_plus', at(h, 6, 4));
  const d = dests(h, 6, 4);
  for (const x of ['6,2', '6,3', '6,5', '6,6']) assert.ok(d.includes(x), x);
  assert.ok(!d.includes('6,1') && !d.includes('6,7'));
});

test('freestyle: silver gets gold moves', () => {
  let g = sf('k8/9/9/9/9/9/4S4/9/4K4 b - 1');
  assert.ok(!dests(g, 6, 4).includes('6,3'));
  g = performAbility(g, 'freestyle', at(g, 6, 4));
  for (const x of ['6,3', '6,5', '7,4', '5,4', '7,3']) assert.ok(dests(g, 6, 4).includes(x), x);
});

test('side_shift_plus (強化サイドシフト) costs 3', () => {
  const pos = 'k8/9/9/9/9/9/4+L4/9/4K4 b - 1';
  assert.equal(status(sf(pos, { b: 2, w: 2 }), 'side_shift_plus').reason, 'gauge');
  const g0 = sf(pos, { b: 3, w: 2 });
  const g = performAbility(g0, 'side_shift_plus', at(g0, 6, 4));
  assert.equal(g.gauge.b, 0);
  assert.ok(dests(g, 6, 4).includes('6,2') && dests(g, 6, 4).includes('5,4')); // 通常の成香の動きも維持
});

test('formation: adjacent ally (not king, not sealed) gets gold moves and is the only mover', () => {
  const g0 = sf('k8/9/9/9/9/9/3KGP3/9/9 b - 1');
  const gold = at(g0, 6, 4), pawn = at(g0, 6, 5);
  const inputs = abilityInputs(g0, 'formation', gold);
  assert.deepEqual(inputs, [{ targetId: pawn }]); // 玉は選べない
  const g = performAbility(g0, 'formation', gold, { targetId: pawn });
  assert.ok(dests(g, 6, 5).includes('7,5')); // 歩が後退できる
  assert.ok(turnLegalMoves(g).every((m) => m.type === 'move' && m.from.r === 6 && m.from.c === 5));
  const sealed = addEffect(g0, { type: 'seal', owner: 'w', expires: { when: 'turnEnd', player: 'b' }, data: { pieceId: pawn } });
  assert.equal(abilityInputs(sealed, 'formation', gold).length, 0);
});

test('cross_move: rook gets diagonals up to 2 squares', () => {
  const g0 = sf('k8/9/9/9/4R4/9/9/9/4K4 b - 1');
  const g = performAbility(g0, 'cross_move', at(g0, 4, 4));
  const d = dests(g, 4, 4);
  for (const x of ['3,3', '2,2', '5,5', '6,6', '3,5', '2,6']) assert.ok(d.includes(x), x);
  assert.ok(!d.includes('1,1'));
});

test('double_jump (ダブルジャンプ): 2 jumps, 2nd cannot capture / land on pieces, may stop after the 1st', () => {
  const g0 = sf('k8/9/2p6/9/9/9/4N4/9/4K4 b - 1');
  let g = performAbility(g0, 'double_jump', at(g0, 6, 4));
  assert.deepEqual(dests(g, 6, 4), ['4,3', '4,5']);
  const first = playMove(g, mv(6, 4, 4, 3));
  assert.equal(first.turn.player, 'b'); // まだ先手のターン
  assert.deepEqual(dests(first, 4, 3), ['2,4']); // (2,2)は敵駒があるので不可
  const second = playMove(first, mv(4, 3, 2, 4, true));
  assert.equal(second.turn.player, 'w');
  assert.equal(second.shogi.board[2][4]!.promoted, true);
  assert.equal(stopSequence(first).turn.player, 'w'); // 1回で止まってもよい
  // 1回目は駒取り可
  const cap = sf('k8/9/9/9/3p5/9/4N4/9/4K4 b - 1');
  const c2 = playMove(performAbility(cap, 'double_jump', at(cap, 6, 4)), mv(6, 4, 4, 3));
  assert.equal(c2.shogi.hands.b.P, 1);
  assert.deepEqual(dests(c2, 4, 3), ['2,2', '2,4']);
});

test('double_jump_plus (強化ダブルジャンプ): backward jumps on both jumps; may stop after the 1st; 2nd cannot capture', () => {
  const g0 = sf('k8/9/9/9/9/9/4+N4/9/4K4 b - 1');
  const g = performAbility(g0, 'double_jump_plus', at(g0, 6, 4));
  const d = dests(g, 6, 4);
  for (const x of ['4,3', '4,5', '8,3', '8,5']) assert.ok(d.includes(x), x);
  const first = playMove(g, mv(6, 4, 8, 3)); // 1回目は後方への跳躍
  assert.equal(first.turn.player, 'b');
  assert.ok(dests(first, 8, 3).includes('6,2') && dests(first, 8, 3).includes('6,4')); // 2回目も強化範囲
  assert.equal(stopSequence(first).turn.player, 'w'); // 1回目だけで終了
});

test('wall: blocks sliding pieces for both players until the placer’s next turn start', () => {
  const g0 = sf('k8/9/9/9/4R4/9/9/9/+P3K4 b - 1');
  let g = performAbility(g0, 'wall', at(g0, 8, 0), { a: { r: 2, c: 4 }, b: { r: 3, c: 4 } });
  assert.deepEqual(dests(g, 4, 4).filter((x) => x.endsWith(',4') && Number(x[0]) < 4), ['3,4']);
  g = playMove(g, mv(8, 4, 8, 5));
  assert.equal(g.effects.filter((e) => e.type === 'wall').length, 1); // 後手のターン中も残る
  g = playMove(g, mv(0, 0, 0, 1));
  assert.equal(g.effects.filter((e) => e.type === 'wall').length, 0); // 設置者の次のターン開始で消える
});

test('wall: diagonal moves are blocked only when both edges at the corner are walls', () => {
  const g0 = sf('k8/9/9/9/4B4/9/9/9/4K4 b - 1');
  const w1 = addEffect(g0, { type: 'wall', owner: 'b', expires: { when: 'turnStart', player: 'b' }, data: { a: { r: 3, c: 4 }, b: { r: 4, c: 4 } } });
  assert.ok(dests(w1, 4, 4).includes('3,3')); // 片方だけなら斜めに通れる
  const w2 = addEffect(w1, { type: 'wall', owner: 'b', expires: { when: 'turnStart', player: 'b' }, data: { a: { r: 4, c: 3 }, b: { r: 4, c: 4 } } });
  assert.ok(!dests(w2, 4, 4).includes('3,3'));
  assert.ok(dests(w2, 4, 4).includes('3,5')); // 他の斜めは影響なし
});

test('footprints: lock pieces, block entry/capture/drops; the king is fully exempt', () => {
  const fp = (g: GameCore, squares: { r: number; c: number }[]) =>
    addEffect(g, { type: 'footprint', owner: 'w', expires: { when: 'turnStart', player: 'w' }, data: { squares } });
  const base = sf('k8/9/9/9/9/4p4/4P4/9/4K4 b P 1');
  assert.deepEqual(dests(base, 6, 4), ['5,4']);
  assert.deepEqual(dests(fp(base, [{ r: 5, c: 4 }]), 6, 4), []); // 足跡マスへ進入・捕獲不可
  assert.deepEqual(dests(fp(base, [{ r: 6, c: 4 }]), 6, 4), []); // 足跡マスにいる駒は動けない
  const drops = (g: GameCore) => turnLegalMoves(g).filter((m) => m.type === 'drop' && m.to.r === 4 && m.to.c === 0);
  assert.ok(drops(base).length > 0 && drops(fp(base, [{ r: 4, c: 0 }])).length === 0);
  // 玉は足跡の上でも動ける
  assert.ok(dests(fp(base, [{ r: 8, c: 4 }]), 8, 4).length > 0);
  // 玉は足跡マスの駒を取れる / 足跡マスの玉も取られる
  const kcap = sf('k8/9/9/9/9/9/9/4p4/4K4 b - 1');
  assert.ok(dests(fp(kcap, [{ r: 7, c: 4 }]), 8, 4).includes('7,4'));
  const attacked = fp(sf('k8/9/9/9/9/9/9/9/r3K4 b - 1'), [{ r: 8, c: 4 }]);
  assert.equal(isKingAttacked(attacked.shogi.board, 'b', buildModifiers(attacked)), true);
});

test('horse_trail: 6-10 random footprints in the opponent’s 4 rows; effect lasts until the user’s next turn', () => {
  const start = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1+B5R1/LNSGKGSNL b - 1';
  for (let seed = 1; seed <= 25; seed++) {
    const g0 = sf(start, G5, seed);
    const g = performAbility(g0, 'horse_trail', at(g0, 7, 1));
    const e = g.effects.find((x) => x.type === 'footprint')!;
    const sq = e.data.squares as { r: number; c: number }[];
    assert.ok(sq.length >= 6 && sq.length <= 10, `count ${sq.length}`);
    assert.ok(sq.every((s) => s.r <= 3));
    assert.equal(new Set(sq.map((s) => s.r * 9 + s.c)).size, sq.length);
  }
  let g = sf(start, G5, 3);
  g = performAbility(g, 'horse_trail', at(g, 7, 1));
  const sq = g.effects.find((x) => x.type === 'footprint')!.data.squares as { r: number; c: number }[];
  const legal = turnLegalMoves(g);
  g = playMove(g, legal.find((m) => m.type === 'move')!);
  assert.ok(g.effects.some((x) => x.type === 'footprint')); // 相手のターン中も残る
  const wMoves = turnLegalMoves(g).filter((m) => m.type === 'move');
  for (const m of wMoves) {
    const f = (m as Extract<Move, { type: 'move' }>).from;
    const p = g.shogi.board[f.r][f.c]!;
    if (p.kind !== 'K') assert.ok(!sq.some((s) => s.r === f.r && s.c === f.c)); // 足跡上の駒は動けない
  }
  g = playMove(g, wMoves[0]);
  assert.ok(!g.effects.some((x) => x.type === 'footprint')); // 使用者の次のターン開始で消える
});

test('dragon_strike: seals the opponent’s pieces on the row for their next turn only', () => {
  const g0 = sf('4k4/9/ppppppppp/9/9/9/9/4+R4/4K4 b - 1');
  let g = performAbility(g0, 'dragon_strike', at(g0, 7, 4), { row: 2 });
  assert.equal(g.effects.filter((e) => e.type === 'seal').length, 9);
  assert.ok(turnLegalMoves(g).length > 0); // 通常移動はできる
  g = playMove(g, mv(8, 4, 8, 5));
  assert.equal(status(g, 'release').reason, 'sealed'); // 封印された歩は能力の使用者に選べない
  g = playMove(g, mv(2, 0, 3, 0)); // 封印された駒でも通常移動はできる
  assert.equal(g.effects.filter((e) => e.type === 'seal').length, 0);
  assert.notEqual(status(g, 'release').reason, 'sealed'); // 封印は解除された
});

test('position_change: swap with a diagonal ally; blocked path, king and locked pieces excluded', () => {
  const s = sf('4B4/9/2P6/9/9/9/9/9/k7K b - 1', { b: 3, w: 2 });
  const bishop = at(s, 0, 4), pawn = at(s, 2, 2);
  assert.deepEqual(abilityInputs(s, 'position_change', bishop), [{ targetId: pawn }]);
  const g = performAbility(s, 'position_change', bishop, { targetId: pawn });
  // 歩が最奥段(0,4)に移るので強制成り。角は(2,2)へ。交換は通常移動の代わりなのでターン終了
  assert.equal(g.shogi.board[0][4]!.kind, 'P');
  assert.equal(g.shogi.board[0][4]!.promoted, true);
  assert.equal(g.shogi.board[2][2]!.kind, 'B');
  assert.equal(g.turn.player, 'w');
  assert.equal(g.gauge.b, 0);
  // 間に駒がある場合は交換できない
  const blocked = sf('4B4/3p5/2P6/9/9/9/9/9/k7K b - 1', { b: 3, w: 2 });
  assert.deepEqual(abilityInputs(blocked, 'position_change', at(blocked, 0, 4)), []);
  // 玉は対象にできない
  const king = sf('4B4/9/2K6/9/9/9/9/9/k8 b - 1', { b: 3, w: 2 });
  assert.deepEqual(abilityInputs(king, 'position_change', at(king, 0, 4)), []);
});

test('royal_rush: sacrifice, king moves twice (1st may capture, 2nd may not), then the turn ends', () => {
  const g0 = sf('k8/9/9/9/9/9/P8/3p5/4K4 b - 1');
  let g = performAbility(g0, 'royal_rush', at(g0, 8, 4), { sacrificeId: at(g0, 6, 0) });
  assert.equal(g.gauge.b, 0);
  const first = dests(g, 8, 4);
  assert.ok(first.includes('7,3')); // 1回目は駒取り可
  assert.ok(!first.includes('8,3')); // 歩の利き
  g = playMove(g, mv(8, 4, 7, 4));
  assert.equal(g.turn.player, 'b');
  const second = dests(g, 7, 4);
  assert.ok(!second.includes('7,3')); // 2回目は駒取り不可
  assert.ok(second.includes('7,5'));
  const stopped = playMove(g, mv(7, 4, 7, 5));
  assert.equal(stopped.turn.player, 'w');
  // 1回目だけで終えてもよい
  assert.equal(stopSequence(g).turn.player, 'w');
});

test('royal_command: every extra move is optional after the mandatory king move', () => {
  const g0 = sf('k8/9/9/9/9/9/P7P/9/4K4 b - 1');
  let g = performAbility(g0, 'royal_command', at(g0, 8, 4));
  assert.throws(() => stopSequence(g)); // 玉の最初の移動は必須
  g = playMove(g, mv(8, 4, 8, 3));
  g = playMove(g, mv(6, 0, 5, 0));
  assert.equal(g.turn.player, 'b');
  assert.equal(stopSequence(g).turn.player, 'w'); // 2回目で終えてもよい
});

test('royal_command: extra moves cannot move the king, cannot capture, no drops, same piece twice ok', () => {
  const g0 = sf('k8/9/9/9/9/p8/P7P/9/4K4 b P 1');
  let g = performAbility(g0, 'royal_command', at(g0, 8, 4));
  assert.ok(turnLegalMoves(g).every((m) => m.type === 'move' && g.shogi.board[m.from.r][m.from.c]!.kind === 'K'));
  g = playMove(g, mv(8, 4, 8, 3));
  const extra = turnLegalMoves(g);
  assert.ok(extra.every((m) => m.type === 'move')); // 駒打ちは含まない
  assert.ok(extra.every((m) => g.shogi.board[m.from.r][m.from.c]!.kind !== 'K')); // 玉は動かせない
  assert.ok(extra.every((m) => !g.shogi.board[(m as Extract<Move, { type: 'move' }>).to.r][(m as Extract<Move, { type: 'move' }>).to.c])); // 駒取り不可
  assert.deepEqual(dests(g, 6, 0), []); // 歩(6,0)の前には敵の歩があり、取れない
  g = playMove(g, mv(6, 8, 5, 8));
  g = playMove(g, mv(5, 8, 4, 8)); // 同じ駒を2回
  assert.equal(g.turn.player, 'w');
});

test('shadow_clone (成銀): summon a 影銀 next to the 成銀, then move either one', () => {
  const g0 = sf('k8/9/9/9/9/9/4+S4/9/4K4 b - 1');
  const silver = at(g0, 6, 4);
  assert.equal(abilityInputs(g0, 'shadow_clone', silver).length, 8);
  let g = performAbility(g0, 'shadow_clone', silver, { dest: { r: 5, c: 4 } });
  assert.equal(g.gauge.b, 2);
  assert.equal(g.shogi.board[5][4]!.kind, 'Z');
  const froms = new Set(turnLegalMoves(g).map((m) => { const f = (m as Extract<Move, { type: 'move' }>).from; return `${f.r},${f.c}`; }));
  assert.deepEqual([...froms].sort(), ['5,4', '6,4']); // 影銀か成銀のどちらか一方（玉などは動かせない）
  g = playMove(g, mv(5, 4, 4, 4));
  assert.equal(g.turn.player, 'w'); // 通常移動は1回だけ
  // 周囲8マスに空きがなければ使えない
  const full = sf('k8/9/9/9/3ppp3/3p+Sp3/3ppp3/9/8K b - 1');
  assert.equal(abilityInputs(full, 'shadow_clone', at(full, 5, 4)).length, 0);
  // 影銀は最大2体
  const two = sf('k8/9/9/9/9/9/4+S4/9/Z3K3Z b - 1');
  assert.equal(abilityInputs(two, 'shadow_clone', at(two, 6, 4)).length, 0);
  assert.equal(listAbilities(two).find((s) => s.id === 'shadow_clone')!.usable, true); // 浅い判定では使用可に見える
});

test('影銀: moves like silver, cannot capture or give check, vanishes (no hand) when captured, has no abilities', () => {
  const g = sf('k8/9/9/9/9/4p4/4Z4/9/8K b - 1');
  const d = dests(g, 6, 4);
  assert.ok(!d.includes('5,4')); // 前に敵駒がいても取れない
  assert.ok(d.includes('5,3') && d.includes('5,5') && d.includes('7,3') && d.includes('7,5'));
  const checkShadow = parseSfen('k8/1Z7/9/9/9/9/9/9/8K w - 1');
  const checkSilver = parseSfen('k8/1S7/9/9/9/9/9/9/8K w - 1');
  assert.equal(isKingAttacked(checkShadow.board, 'w'), false);
  assert.equal(isKingAttacked(checkSilver.board, 'w'), true);
  const cap = sf('k8/9/9/9/4r4/9/4Z4/9/8K w - 1');
  const after = playMove(cap, mv(4, 4, 6, 4));
  assert.ok(Object.values(after.shogi.hands.w).every((n) => n === 0)); // 持ち駒にならない
  assert.equal(after.shogi.board[6][4]!.kind, 'R');
  assert.equal(listAbilities(g).filter((s) => s.usable && s.userPieceIds.includes(at(g, 6, 4))).length, 0);
});

test('position_change: walls and footprints on the path block the swap', () => {
  const s = sf('4B4/9/2P6/9/9/9/9/9/k7K b - 1', { b: 3, w: 2 });
  const bishop = at(s, 0, 4);
  assert.equal(abilityInputs(s, 'position_change', bishop).length, 1);
  const w1 = addEffect(s, { type: 'wall', owner: 'b', expires: { when: 'turnStart', player: 'b' }, data: { a: { r: 0, c: 4 }, b: { r: 1, c: 4 } } });
  assert.equal(abilityInputs(w1, 'position_change', bishop).length, 1); // 片方だけなら通れる
  const w2 = addEffect(w1, { type: 'wall', owner: 'b', expires: { when: 'turnStart', player: 'b' }, data: { a: { r: 0, c: 3 }, b: { r: 0, c: 4 } } });
  assert.equal(abilityInputs(w2, 'position_change', bishop).length, 0); // 角を挟む2辺とも壁
  const fp = addEffect(s, { type: 'footprint', owner: 'w', expires: { when: 'turnStart', player: 'w' }, data: { squares: [{ r: 1, c: 3 }] } });
  assert.equal(abilityInputs(fp, 'position_change', bishop).length, 0); // 経路上の足跡
});

test('sacrificing 馬龍 gives the opponent a rook and a bishop (plain, unpromoted hand pieces)', () => {
  const g0 = sf('k8/9/9/9/9/9/U8/9/4K4 b - 1');
  const g = performAbility(g0, 'royal_rush', at(g0, 8, 4), { sacrificeId: at(g0, 6, 0) });
  assert.equal(g.shogi.hands.w.R, 1);
  assert.equal(g.shogi.hands.w.B, 1);
  const h0 = sf('k8/9/9/9/9/9/+B8/9/4K4 b - 1');
  const h = performAbility(h0, 'royal_rush', at(h0, 8, 4), { sacrificeId: at(h0, 6, 0) });
  assert.equal(h.shogi.hands.w.B, 1); // 成り駒は成りを解除
});

test('uchifuzume uses the gauge AFTER the victim’s turn-start recovery', () => {
  const pos = '8k/6S2/7G1/9/9/9/9/9/+p3K4 b P 1';
  const drop = (g: GameCore) => turnLegalMoves(g).some((m) => m.type === 'drop' && m.kind === 'P' && m.to.r === 1 && m.to.c === 8);
  const run = (wGauge: number): GameCore => {
    let g = sf(pos, { b: 2, w: wGauge });
    g = playMove(g, mv(8, 4, 8, 3)); // 先手1手目
    g = playMove(g, mv(8, 0, 8, 1)); // 後手1手目（回復なし）。次の後手ターン開始で+1される
    return g; // 先手2手目
  };
  assert.equal(drop(run(3)), true); // 3+1=4 → 壁で逃れられる → 打ち歩詰めではない
  assert.equal(drop(run(2)), false); // 2+1=3 → 逃れられない → 打ち歩詰め
});

test('fusion: choose among 4 squares, king safety respected, 馬龍 moves like rook+bishop, captured → rook+bishop', () => {
  const g0 = sf('4k4/9/9/9/9/9/9/3+B+R4/r6K1 b - 1');
  const horse = at(g0, 7, 3), dragon = at(g0, 7, 4);
  // 王手を受けているので、王手を防げる融合先(8,3)(8,4)だけが選べる
  const inputs = abilityInputs(g0, 'fusion', horse).map((i) => (i.dest as { r: number; c: number }));
  assert.deepEqual(inputs.map((d) => `${d.r},${d.c}`).sort(), ['8,3', '8,4']);
  let g = performAbility(g0, 'fusion', horse, { partnerId: dragon, dest: { r: 8, c: 3 } });
  assert.equal(g.shogi.board[8][3]!.kind, 'U');
  assert.equal(g.shogi.board[7][3], null);
  assert.equal(g.shogi.board[7][4], null);
  assert.equal(g.turn.player, 'w');
  assert.equal(g.gauge.b, 0);
  g = playMove(g, mv(8, 0, 8, 3)); // 後手の飛が馬龍を取る
  assert.equal(g.shogi.hands.w.R, 1);
  assert.equal(g.shogi.hands.w.B, 1);
  // 縦並び: 元の2マス＋後方の2マス
  const v = sf('4k4/9/9/9/9/4+B4/4+R4/9/8K b - 1');
  const vi = abilityInputs(v, 'fusion', at(v, 5, 4)).map((i) => { const d = i.dest as { r: number; c: number }; return `${d.r},${d.c}`; });
  assert.deepEqual([...new Set(vi)].sort(), ['5,4', '6,4', '7,4', '8,4']);
  // 馬龍の動き: 縦横斜めに何マスでも（飛び越し不可）
  const u = sf('4k4/9/9/9/4U4/9/9/9/8K b - 1');
  const ud = dests(u, 4, 4);
  for (const x of ['0,4', '8,4', '4,0', '4,8', '0,0', '8,0', '1,7']) assert.ok(ud.includes(x), x);
  // 能力を封印された龍とは融合できない
  const sealed = addEffect(g0, { type: 'seal', owner: 'w', expires: { when: 'turnEnd', player: 'b' }, data: { pieceId: dragon } });
  assert.equal(status(sealed, 'fusion').reason, 'no-partner');
});

test('checkmate judgement includes abilities usable with the post-recovery gauge', () => {
  const pos = '+p2lkl3/4R4/4P4/9/9/9/9/9/4K4 w - 1'; // 玉の両脇は香（歩だとリリースで逃げ道ができる）
  // 通常将棋では詰みだが、ゲージ4あれば壁で王手を防げる
  const safe = sf(pos, { b: 2, w: 4 });
  assert.equal(safe.result, null);
  assert.ok(status(safe, 'wall').usable);
  const walled = performAbility(safe, 'wall', at(safe, 0, 0), { a: { r: 0, c: 4 }, b: { r: 1, c: 4 } });
  assert.equal(walled.turn.player, 'w');
  assert.ok(turnLegalMoves(walled).length > 0);
  // ゲージ3なら詰み
  const mated = sf(pos, { b: 2, w: 3 });
  assert.deepEqual(mated.result, { type: 'win', winner: 'b', reason: 'checkmate' });
});

test('uchifuzume is legal when the opponent can escape with an ability', () => {
  const pos = '8k/6S2/7G1/9/9/9/9/9/+p3K4 b P 1';
  const drop = (g: GameCore) => turnLegalMoves(g).some((m) => m.type === 'drop' && m.kind === 'P' && m.to.r === 1 && m.to.c === 8);
  assert.equal(drop(sf(pos, { b: 2, w: 4 })), true); // 壁で逃れられる → 打ち歩詰めではない
  assert.equal(drop(sf(pos, { b: 2, w: 3 })), false); // 逃れられない → 打ち歩詰め
});

test('影銀 cannot be sacrificed and cannot be the target of abilities', () => {
  // ロイヤルラッシュの生け贄に選べない（他の駒がなければ使用不可）
  const only = sf('k8/9/9/9/9/9/Z8/9/4K4 b - 1');
  assert.deepEqual(abilityInputs(only, 'royal_rush', at(only, 8, 4)), []);
  const mixed = sf('k8/9/9/9/9/9/Z7P/9/4K4 b - 1');
  assert.deepEqual(abilityInputs(mixed, 'royal_rush', at(mixed, 8, 4)), [{ sacrificeId: at(mixed, 6, 8) }]);
  // フォーメーションの対象にできない
  const f = sf('k8/9/9/9/9/9/3ZGP3/9/4K4 b - 1');
  assert.deepEqual(abilityInputs(f, 'formation', at(f, 6, 4)), [{ targetId: at(f, 6, 5) }]);
  // ポジションチェンジの交換対象にできない
  const pc = sf('4B4/9/2Z6/9/9/9/9/9/k7K b - 1', { b: 3, w: 2 });
  assert.deepEqual(abilityInputs(pc, 'position_change', at(pc, 0, 4)), []);
  // ドラゴン・ストライクの封印対象にならない
  const d0 = sf('4k4/9/zppp5/9/9/9/9/4+R4/4K4 b - 1');
  const d = performAbility(d0, 'dragon_strike', at(d0, 7, 4), { row: 2 });
  assert.equal(d.effects.filter((e) => e.type === 'seal').length, 3);
});

test('no legal move at all (not in check) ends the game instead of hanging', () => {
  const g = sf('k8/2G6/GG7/9/9/9/9/9/8K w - 1', { b: 0, w: 0 }); // 後手玉は王手されていないが動けない
  assert.deepEqual(g.result, { type: 'win', winner: 'b', reason: 'no-moves' });
});
