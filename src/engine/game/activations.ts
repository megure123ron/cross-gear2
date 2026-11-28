import { DIAG_DIRS, GOLD_STEPS, mustPromoteAt, opponent } from '../shogi/pieces.ts';
import { addCaptured, isKingAttacked } from '../shogi/rules.ts';
import type { Board, ExtraDef, Piece, Square } from '../shogi/types.ts';
import { listAbilities } from './abilities.ts';
import type { AbilityStatus } from './abilities.ts';
import { buildModifiers } from './modifiers.ts';
import { findPiece, isSealed, ownPieces } from './queries.ts';
import type { Effect, GameCore } from './types.ts';
import {
  addEffect, addGauge, endTurn, restrictMover, setSequence, spendAbility, turnLegalMoves,
} from './turn.ts';

/** 能力の入力（対象の選択）。入力が不要な能力は {}。 */
export type AbilityInput = Record<string, unknown>;

interface Applied { core: GameCore; /** true のとき能力そのものが移動で、ターンが終わる */ endsTurn?: boolean }

interface Impl {
  /** 選べる入力の候補（ターン継続の可否はここでは見ない） */
  inputs(core: GameCore, userId: number): AbilityInput[];
  /** ゲージ消費済みの局面に能力の効果を適用する */
  apply(core: GameCore, userId: number, input: AbilityInput): Applied;
  /** 乱数を使う能力 */
  random?: boolean;
}

// ---------- 共通ヘルパー ----------
const inB = (r: number, c: number) => r >= 0 && r < 9 && c >= 0 && c < 9;
const me = (core: GameCore) => core.turn.player;

/** mulberry32。乱数値と、状態を進めた局面を返す */
export function nextRandom(core: GameCore): [number, GameCore] {
  const a = (core.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, { ...core, rng: a }];
}

/** 盤上の駒を取り除き、持ち主の相手の持ち駒にする（成りは解除、馬龍は飛車と角） */
function sacrificeAt(core: GameCore, sq: Square): GameCore {
  const piece = core.shogi.board[sq.r][sq.c]!;
  const board = core.shogi.board.map((row) => row.slice());
  board[sq.r][sq.c] = null;
  const hands = { b: { ...core.shogi.hands.b }, w: { ...core.shogi.hands.w } };
  addCaptured(hands[opponent(piece.owner)], piece);
  return { ...core, shogi: { ...core.shogi, board, hands } };
}

function enhance(core: GameCore, pieceId: number, moverId: number, def: ExtraDef): GameCore {
  const p = me(core);
  const c = addEffect(core, { type: 'enhance', owner: p, expires: { when: 'turnEnd', player: p }, data: { pieceId, def } });
  return restrictMover(c, moverId);
}

const simpleEnhance = (def: ExtraDef): Impl => ({
  inputs: () => [{}],
  apply: (core, userId) => ({ core: enhance(core, userId, userId, def) }),
});


// ---------- 各能力 ----------
const IMPLS: Record<string, Impl> = {
  // 歩: 盤上の歩（使用者自身）を相手の持ち駒に渡してゲージ+1。通常移動はそのあと行える。
  release: {
    inputs: () => [{}],
    apply(core, userId) {
      const f = findPiece(core, userId)!;
      return { core: addGauge(sacrificeAt(core, f.sq), me(core), 1) };
    },
  },
  // 歩: 前方に最大2マス（途中は飛び越せない・2マス目は捕獲可）
  double_step: simpleEnhance({ limited: [{ dir: [-1, 0], max: 2 }] }),
  // 香: 横に1マス
  side_shift: simpleEnhance({ steps: [[0, -1], [0, 1]] }),
  // 成香: 横に最大2マス
  side_shift_plus: simpleEnhance({ limited: [{ dir: [0, -1], max: 2 }, { dir: [0, 1], max: 2 }] }),
  // 銀: 金の動きを追加
  freestyle: simpleEnhance({ steps: GOLD_STEPS }),
  // 成銀: 周囲8マスの空きマスに影銀を召喚。通常移動は影銀か元の成銀のどちらか一方を動かす。
  shadow_clone: {
    inputs(core, userId) {
      const p = me(core);
      if (ownPieces(core, p).filter(({ piece }) => piece.kind === 'Z').length >= 2) return []; // 影銀は最大2体
      const f = findPiece(core, userId)!;
      const mods = buildModifiers(core);
      const probe: Piece = { owner: p, kind: 'Z', promoted: false };
      const out: AbilityInput[] = [];
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const dest = { r: f.sq.r + dr, c: f.sq.c + dc };
          if (!inB(dest.r, dest.c) || core.shogi.board[dest.r][dest.c]) continue;
          if (mods.isEntryBlocked?.(dest, probe, null)) continue; // 足跡マスには召喚できない
          out.push({ dest });
        }
      return out;
    },
    apply(core, userId, input) {
      const dest = input.dest as Square;
      const id = core.nextPieceId;
      const board = core.shogi.board.map((row) => row.slice());
      board[dest.r][dest.c] = { owner: me(core), kind: 'Z', promoted: false, id };
      return { core: restrictMover({ ...core, nextPieceId: id + 1, shogi: { ...core.shogi, board } }, userId, id) };
    },
  },
  // 飛: 斜めに最大2マスを追加
  cross_move: simpleEnhance({ limited: DIAG_DIRS.map((dir) => ({ dir, max: 2 })) }),

  // 金: 隣接する味方（玉以外・封印されていない駒）に金の動きを追加。動けるのはその駒だけ。
  formation: {
    inputs(core, userId) {
      const f = findPiece(core, userId)!;
      const out: AbilityInput[] = [];
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const r = f.sq.r + dr, c = f.sq.c + dc;
          const t = inB(r, c) ? core.shogi.board[r][c] : null;
          if (t && t.owner === me(core) && t.kind !== 'K' && t.kind !== 'Z' && !isSealed(core, t.id!)) out.push({ targetId: t.id });
        }
      return out;
    },
    apply: (core, _u, input) => ({ core: enhance(core, input.targetId as number, input.targetId as number, { steps: GOLD_STEPS }) }),
  },

  // 桂: ダブルジャンプ（2連続）（1回目は駒取り可、2回目は駒取り不可。1回で止まってもよい）
  double_jump: {
    inputs: () => [{}],
    apply(core, userId) {
      return { core: setSequence(restrictMover(core, userId), { kind: 'jump', pieceId: userId, made: 0 }) };
    },
  },
  // 成桂: 強化ダブルジャンプ。桂の跳び（前2・横1）に後ろ2・横1を加えた2連続ジャンプ（成桂自身は金の動きなので前方の跳びも追加する）
  double_jump_plus: {
    inputs: () => [{}],
    apply(core, userId) {
      const c = enhance(core, userId, userId, { jumps: [[-2, -1], [-2, 1], [2, -1], [2, 1]] });
      return { core: setSequence(c, { kind: 'jump', pieceId: userId, made: 0 }) };
    },
  },

  // と金: 辺（隣接する2マスの間）に壁を1枚。設置者の次のターン開始時まで。
  wall: {
    inputs(core) {
      const existing = new Set(
        core.effects.filter((e) => e.type === 'wall').map((e) => JSON.stringify([e.data.a, e.data.b])),
      );
      const out: AbilityInput[] = [];
      for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++) {
          const a = { r, c };
          for (const b of [{ r, c: c + 1 }, { r: r + 1, c }]) {
            if (!inB(b.r, b.c) || existing.has(JSON.stringify([a, b]))) continue;
            out.push({ a, b });
          }
        }
      return out;
    },
    apply(core, _u, input) {
      const p = me(core);
      return { core: addEffect(core, { type: 'wall', owner: p, expires: { when: 'turnStart', player: p }, data: { a: input.a, b: input.b } }) };
    },
  },

  // 馬: 相手陣4段（36マス）から6〜10マスにランダムで足跡を置く
  horse_trail: {
    random: true,
    inputs: () => [{}],
    apply(core) {
      const p = me(core);
      const rows = p === 'b' ? [0, 1, 2, 3] : [5, 6, 7, 8];
      const pool: Square[] = rows.flatMap((r) => Array.from({ length: 9 }, (_, c) => ({ r, c })));
      let rng = core;
      let v: number;
      [v, rng] = nextRandom(rng);
      const count = 6 + Math.floor(v * 5); // 6〜10
      for (let i = 0; i < count; i++) {
        [v, rng] = nextRandom(rng);
        const j = i + Math.floor(v * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const c = addEffect(rng, { type: 'footprint', owner: p, expires: { when: 'turnStart', player: p }, data: { squares: pool.slice(0, count) } });
      return { core: c };
    },
  },

  // 龍: 選んだ横一列にいる相手の駒すべてを、相手の次の1ターンだけ能力使用不可にする
  dragon_strike: {
    inputs: () => Array.from({ length: 9 }, (_, row) => ({ row })),
    apply(core, _u, input) {
      const opp = opponent(me(core));
      let c = core;
      for (let col = 0; col < 9; col++) {
        const t = core.shogi.board[input.row as number][col];
        if (t && t.owner === opp && t.kind !== 'Z')
          c = addEffect(c, { type: 'seal', owner: me(core), expires: { when: 'turnEnd', player: opp }, data: { pieceId: t.id } });
      }
      return { core: c };
    },
  },

  // 角: 斜め方向の味方（玉以外）と位置を交換。通常移動の代わり。
  position_change: {
    inputs(core, userId) {
      const f = findPiece(core, userId)!;
      const mods = buildModifiers(core);
      const board = core.shogi.board;
      const p = me(core);
      if (mods.isPieceLocked?.(f.sq, f.piece)) return [];
      const out: AbilityInput[] = [];
      for (const [dr, dc] of DIAG_DIRS) {
        let cur = f.sq;
        for (;;) {
          const next = { r: cur.r + dr, c: cur.c + dc };
          if (!inB(next.r, next.c) || mods.isStepBlocked?.(cur, next)) break;
          const t = board[next.r][next.c];
          if (t) {
            if (t.owner === p && t.kind !== 'K' && t.kind !== 'Z' && !mods.isPieceLocked?.(next, t)) {
              const after = swapped(board, f.sq, next);
              if (!isKingAttacked(after, p, mods)) out.push({ targetId: t.id });
            }
            break;
          }
          if (mods.isEntryBlocked?.(next, f.piece, null)) break;
          cur = next;
        }
      }
      return out;
    },
    apply(core, userId, input) {
      const a = findPiece(core, userId)!;
      const b = findPiece(core, input.targetId as number)!;
      return { core: { ...core, shogi: { ...core.shogi, board: swapped(core.shogi.board, a.sq, b.sq) } }, endsTurn: true };
    },
  },

  // 馬＋龍: 隣接する馬と龍を、元の2マスまたはその後方2マスの馬龍に融合。通常移動の代わり。
  fusion: {
    inputs(core, userId) {
      const h = findPiece(core, userId)!;
      const p = me(core);
      const mods = buildModifiers(core);
      const back = p === 'b' ? 1 : -1; // 自陣側
      const out: AbilityInput[] = [];
      for (const d of ownPieces(core, p)) {
        const dp = d.piece;
        if (dp.kind !== 'R' || !dp.promoted || isSealed(core, dp.id!)) continue;
        if (Math.abs(d.sq.r - h.sq.r) + Math.abs(d.sq.c - h.sq.c) !== 1) continue;
        const cands: Square[] = [h.sq, d.sq];
        if (d.sq.c === h.sq.c) {
          const rear = back === 1 ? Math.max(d.sq.r, h.sq.r) : Math.min(d.sq.r, h.sq.r);
          cands.push({ r: rear + back, c: h.sq.c }, { r: rear + 2 * back, c: h.sq.c });
        } else {
          cands.push({ r: h.sq.r + back, c: h.sq.c }, { r: d.sq.r + back, c: d.sq.c });
        }
        const base = core.shogi.board.map((row) => row.slice());
        base[h.sq.r][h.sq.c] = null;
        base[d.sq.r][d.sq.c] = null;
        const fused: Piece = { owner: p, kind: 'U', promoted: false, id: core.nextPieceId };
        for (const dest of cands) {
          if (!inB(dest.r, dest.c) || base[dest.r][dest.c]) continue;
          if (mods.isEntryBlocked?.(dest, fused, null)) continue; // 足跡など
          const after = base.map((row) => row.slice());
          after[dest.r][dest.c] = fused;
          if (isKingAttacked(after, p, mods)) continue;
          out.push({ partnerId: dp.id, dest });
        }
      }
      return out;
    },
    apply(core, userId, input) {
      const h = findPiece(core, userId)!;
      const d = findPiece(core, input.partnerId as number)!;
      const dest = input.dest as Square;
      const board = core.shogi.board.map((row) => row.slice());
      board[h.sq.r][h.sq.c] = null;
      board[d.sq.r][d.sq.c] = null;
      board[dest.r][dest.c] = { owner: me(core), kind: 'U', promoted: false, id: core.nextPieceId };
      return { core: { ...core, nextPieceId: core.nextPieceId + 1, shogi: { ...core.shogi, board } }, endsTurn: true };
    },
  },

  // 玉: 味方1枚を生け贄にして、通常移動の代わりに玉が2回移動（1回目は駒取り可、2回目は不可）
  royal_rush: {
    inputs: (core, userId) =>
      ownPieces(core, me(core)).filter(({ piece }) => piece.id !== userId && piece.kind !== 'Z').map(({ piece }) => ({ sacrificeId: piece.id })),
    apply(core, userId, input) {
      const f = findPiece(core, input.sacrificeId as number)!;
      const c = sacrificeAt(core, f.sq);
      return { core: setSequence(c, { kind: 'royal_rush', pieceId: userId, made: 0 }) };
    },
  },

  // 玉: 玉の移動1回（必須）＋味方の駒の追加移動2回（駒取り可・駒打ち不可・同じ駒でも可）
  royal_command: {
    inputs: () => [{}],
    apply: (core) => ({ core: setSequence(core, { kind: 'royal_command', made: 0 }) }),
  },
};

/** a と b の位置を入れ替えた盤面（行き場のない駒になる場合は強制成り） */
function swapped(board: Board, a: Square, b: Square): Board {
  const out = board.map((row) => row.slice());
  const pa = board[a.r][a.c]!;
  const pb = board[b.r][b.c]!;
  const fix = (p: Piece, at: Square): Piece => (mustPromoteAt(p, at.r) ? { ...p, promoted: true } : p);
  out[b.r][b.c] = fix(pa, b);
  out[a.r][a.c] = fix(pb, a);
  return out;
}

// ---------- 公開API ----------
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x);

const implOf = (id: string): Impl => {
  const impl = IMPLS[id];
  if (!impl) throw new Error(`ability not implemented: ${id}`);
  return impl;
};

/** 能力を使った後に、ターンを最後まで進められるか（能力自体が移動なら常に可、そうでなければ指せる手がある） */
const playable = (a: Applied): boolean => a.endsTurn === true || turnLegalMoves(a.core, { nested: true }).length > 0;

/** 乱数を使う能力は、乱数を進めながら最大 tries 回まで試し、ターンを進められる結果を探す */
function resolve(core: GameCore, id: string, userId: number, input: AbilityInput, tries: number): Applied | null {
  const impl = implOf(id);
  let c = spendAbility(core, id);
  for (let i = 0; i < (impl.random ? tries : 1); i++) {
    const out = impl.apply(c, userId, input);
    if (playable(out)) return out;
    c = { ...c, rng: out.core.rng };
  }
  return null;
}

/** 入力の候補（ターンを進められるかは確認しない。CPUが候補を絞るときの高速版） */
export function rawAbilityInputs(id: string, core: GameCore, userId: number): AbilityInput[] {
  return implOf(id).inputs(core, userId);
}

/** 実際に使える入力（使用後にターンを進められるもの）だけを返す */
export function abilityInputs(core: GameCore, id: string, userId: number): AbilityInput[] {
  return implOf(id).inputs(core, userId).filter((input) => resolve(core, id, userId, input, 8) !== null);
}

/** 能力を使用する。ゲージ消費・回数管理・効果の適用までを行い、能力自体が移動ならターンを終える。 */
export function performAbility(core: GameCore, id: string, userId: number, input: AbilityInput = {}): GameCore {
  const status = listAbilities(core).find((s) => s.id === id);
  if (!status) throw new Error(`unknown ability: ${id}`);
  if (!status.usable) throw new Error(`ability not usable: ${id} (${status.reason})`);
  if (!status.userPieceIds.includes(userId)) throw new Error(`invalid user piece for ${id}`);
  const impl = implOf(id);
  if (!impl.inputs(core, userId).some((i) => canon(i) === canon(input))) throw new Error(`invalid input for ${id}`);
  const out = resolve(core, id, userId, input, 32);
  if (!out) throw new Error(`ability has no legal outcome: ${id}`);
  return out.endsTurn ? endTurn(out.core) : out.core;
}

/** 手番プレイヤーが、能力を使って合法的にターンを進められるか（詰み・打ち歩詰めの判定用） */
export function canEscapeByAbility(core: GameCore): boolean {
  for (const s of listAbilities(core))
    if (s.usable) for (const uid of s.userPieceIds) if (abilityInputs(core, s.id, uid).length > 0) return true;
  return false;
}

/** 能力ボタン用: 使用後にターンを進められる使用者・入力があるものだけを「使える」とする */
export function listAvailableAbilities(core: GameCore): AbilityStatus[] {
  return listAbilities(core).map((s) => {
    if (!s.usable) return s;
    const ids = s.userPieceIds.filter((uid) => abilityInputs(core, s.id, uid).length > 0);
    return ids.length > 0 ? { ...s, userPieceIds: ids } : { ...s, usable: false, reason: 'no-legal-input', userPieceIds: [] };
  });
}

export type { Effect };
