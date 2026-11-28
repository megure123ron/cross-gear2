import { applyMove, effectiveDef, findKing, isKingAttacked, legalMoves, promotionVariants } from '../shogi/rules.ts';
import { assignPieceIds, initialState, toSfen } from '../shogi/sfen.ts';
import { opponent } from '../shogi/pieces.ts';
import type { Color, GameState, Move, MoveModifiers, Square } from '../shogi/types.ts';
import { abilityById, listAbilities } from './abilities.ts';
import { canEscapeByAbility } from './activations.ts';
import { buildModifiers } from './modifiers.ts';
import { findPiece, sameSq } from './queries.ts';
import type { Effect, Expiry, GameCore, Sequence } from './types.ts';
import { GAUGE_MAX, GAUGE_START, REPETITION_LIMIT } from './types.ts';

export { buildModifiers, registerEffectHandler } from './modifiers.ts';

// ---------- 状態更新（すべて新しいオブジェクトを返す） ----------
export function addGauge(core: GameCore, player: Color, amount: number): GameCore {
  const v = Math.max(0, Math.min(GAUGE_MAX, core.gauge[player] + amount)); // 最大値超過は切り捨て
  return { ...core, gauge: { ...core.gauge, [player]: v } };
}

export function addEffect(
  core: GameCore, e: { type: string; owner: Color; expires: Expiry; data?: Record<string, unknown> },
): GameCore {
  const effect: Effect = { id: core.nextEffectId, type: e.type, owner: e.owner, expires: e.expires, data: e.data ?? {} };
  return { ...core, effects: [...core.effects, effect], nextEffectId: core.nextEffectId + 1 };
}

/** 強化した駒だけが移動できるよう制限する */
export const restrictMover = (core: GameCore, ...pieceIds: number[]): GameCore =>
  ({ ...core, turn: { ...core.turn, moverRestriction: pieceIds } });

/** 通常移動の残り回数を設定する（「通常移動の代わり」の能力は 0 にする） */
export const setNormalMoves = (core: GameCore, n: number): GameCore =>
  ({ ...core, turn: { ...core.turn, normalMovesLeft: n } });

export const setSequence = (core: GameCore, sequence: Sequence | null): GameCore =>
  ({ ...core, turn: { ...core.turn, sequence } });

/** 千日手判定用のキー: 盤面・持ち駒・手番・ゲージ・有効な効果 */
export function repetitionKey(core: GameCore): string {
  const effects = core.effects
    .map((e) => `${e.type}:${e.owner}:${e.expires.when}${e.expires.player}:${JSON.stringify(e.data)}`)
    .sort()
    .join(',');
  return `${toSfen(core.shogi)}|${core.gauge.b},${core.gauge.w}|${effects}`;
}

// ---------- ターン進行 ----------
export interface CreateGameOptions { shogi?: GameState; gauge?: { b: number; w: number }; seed?: number }

const freshTurn = (player: Color) =>
  ({ player, abilityUsed: false, releaseUsed: false, normalMovesLeft: 1, moverRestriction: null, sequence: null });

export function createGame(opts: CreateGameOptions = {}): GameCore {
  const { state, next } = assignPieceIds(opts.shogi ?? initialState());
  const core: GameCore = {
    shogi: state,
    gauge: opts.gauge ?? { b: GAUGE_START, w: GAUGE_START },
    turnsStarted: { b: 0, w: 0 },
    effects: [],
    turn: freshTurn(state.turn),
    nextEffectId: 1,
    nextPieceId: next,
    rng: opts.seed ?? 20260101,
    history: {},
    result: null,
  };
  return beginTurn(core, state.turn);
}

/** 手番プレイヤーが今のターンに何らかの手（通常移動または能力）を持っているか */
function hasAnyTurnOption(core: GameCore): boolean {
  return turnLegalMoves(core, { nested: true }).length > 0 || canEscapeByAbility(core);
}

/**
 * player のターン開始: 期限切れ効果の除去 → ゲージ回復（2回目以降） → ターン状態の初期化。
 * evaluate が true のときは、詰み（能力で逃れられない王手）と千日手も判定する。
 */
export function beginTurn(core: GameCore, player: Color, evaluate = true): GameCore {
  const effects = core.effects.filter((e) => !(e.expires.when === 'turnStart' && e.expires.player === player));
  const started = core.turnsStarted[player] + 1;
  let next: GameCore = {
    ...core,
    effects,
    shogi: { ...core.shogi, turn: player },
    turnsStarted: { ...core.turnsStarted, [player]: started },
    turn: freshTurn(player),
  };
  if (started >= 2) next = addGauge(next, player, 1); // 最初のターンは回復しない
  if (!evaluate) return next;

  // 玉が盤面上に存在しない（取られた）場合は即座に相手の勝利
  if (!findKing(next.shogi.board, player)) {
    return { ...next, result: { type: 'win', winner: opponent(player), reason: 'checkmate' } };
  }

  // 詰み: 回復後のゲージで使える能力も含めて、王手を合法的に回避できない
  if (!hasAnyTurnOption(next)) {
    const inCheck = isKingAttacked(next.shogi.board, player, buildModifiers(next));
    return { ...next, result: { type: 'win', winner: opponent(player), reason: inCheck ? 'checkmate' : 'no-moves' } };
  }

  const key = repetitionKey(next);
  const count = (next.history[key] ?? 0) + 1;
  next = { ...next, history: { ...next.history, [key]: count } };
  if (count >= REPETITION_LIMIT) next = { ...next, result: { type: 'draw', reason: 'repetition' } };
  return next;
}

const dropTurnEndEffects = (core: GameCore, player: Color): Effect[] =>
  core.effects.filter((e) => !(e.expires.when === 'turnEnd' && e.expires.player === player));

/** 現在のターンを終了: そのプレイヤーの turnEnd 効果を除去し、相手のターンを開始する */
export function endTurn(core: GameCore): GameCore {
  const player = core.turn.player;
  return beginTurn({ ...core, effects: dropTurnEndEffects(core, player) }, opponent(player));
}

/** 指した直後の局面から、相手のターン開始時の状態を（判定なしで）先読みする */
export function previewNextTurn(core: GameCore, nextShogi: GameState): GameCore {
  const me = core.turn.player;
  return beginTurn({ ...core, effects: dropTurnEndEffects(core, me), shogi: nextShogi }, opponent(me), false);
}

// ---------- 能力の使用（ゲージ消費・回数管理のみ） ----------
export function spendAbility(core: GameCore, abilityId: string): GameCore {
  const spec = abilityById(abilityId);
  const player = core.turn.player;
  return {
    ...core,
    gauge: { ...core.gauge, [player]: core.gauge[player] - spec.cost },
    turn: {
      ...core.turn,
      abilityUsed: spec.usesSlot ? true : core.turn.abilityUsed,
      releaseUsed: spec.id === 'release' ? true : core.turn.releaseUsed,
    },
  };
}

export function useAbility(core: GameCore, abilityId: string, userPieceId: number): GameCore {
  const status = listAbilities(core).find((s) => s.id === abilityId);
  if (!status) throw new Error(`unknown ability: ${abilityId}`);
  if (!status.usable) throw new Error(`ability not usable: ${abilityId} (${status.reason})`);
  if (!status.userPieceIds.includes(userPieceId)) throw new Error(`invalid user piece for ${abilityId}`);
  return spendAbility(core, abilityId);
}

// ---------- 通常移動 ----------
export const sameMove = (a: Move, b: Move): boolean =>
  a.type === 'move'
    ? b.type === 'move' && sameSq(a.from, b.from) && sameSq(a.to, b.to) && a.promote === b.promote
    : b.type === 'drop' && a.kind === b.kind && sameSq(a.to, b.to);

const isJumpMove = (m: Move): boolean =>
  m.type === 'move' && Math.abs(m.to.r - m.from.r) === 2 && Math.abs(m.to.c - m.from.c) === 1;

/** 1手を盤面に反映する（手番とターン状態は動かさない。打った駒にはIDを付ける） */
export function stepCore(core: GameCore, move: Move): GameCore {
  const player = core.turn.player;
  const applied = applyMove(core.shogi, move);
  let nextPieceId = core.nextPieceId;
  if (move.type === 'drop') {
    const p = applied.board[move.to.r][move.to.c]!;
    applied.board[move.to.r][move.to.c] = { ...p, id: nextPieceId++ };
  }
  return { ...core, nextPieceId, shogi: { ...applied, turn: player } };
}

/** トリプルジャンプの2回目: 跳躍のみ・駒取り不可・着地点は空きマス */
function secondJumps(core: GameCore, pieceId: number, mods: MoveModifiers): Move[] {
  const f = findPiece(core, pieceId);
  if (!f) return [];
  const { piece, sq } = f;
  if (mods.isPieceLocked?.(sq, piece)) return [];
  const out: Move[] = [];
  for (const [dr, dc] of effectiveDef(piece, mods).jumps) {
    const to = { r: sq.r + dr, c: sq.c + dc };
    if (to.r < 0 || to.r > 8 || to.c < 0 || to.c > 8) continue;
    if (core.shogi.board[to.r][to.c]) continue;
    if (mods.isEntryBlocked?.(to, piece, null)) continue;
    for (const promote of promotionVariants(piece, sq, to)) {
      const move: Move = { type: 'move', from: sq, to, promote };
      if (!isKingAttacked(applyMove(core.shogi, move).board, core.turn.player, mods)) out.push(move);
    }
  }
  return out;
}

/** このターン（または能力の現在の段階）で指せる移動 */
export function turnLegalMoves(core: GameCore, opts: { nested?: boolean } = {}): Move[] {
  if (core.result) return [];
  const mods = buildModifiers(core);
  const seq = core.turn.sequence;
  const lm = (noDrops = false): Move[] =>
    legalMoves(core.shogi, mods, {
      noDrops,
      skipUchifuzume: opts.nested,
      uchifuzumeEscape: opts.nested ? undefined : (next) => canEscapeByAbility(previewNextTurn(core, next)),
    });
  const restrict = (moves: Move[]): Move[] => {
    const only = core.turn.moverRestriction;
    if (only === null) return moves;
    return moves.filter((m) => {
      if (m.type !== 'move') return false;
      const id = core.shogi.board[m.from.r][m.from.c]?.id;
      return id !== undefined && only.includes(id);
    });
  };

  if (!seq) return core.turn.normalMovesLeft <= 0 ? [] : restrict(lm());

  switch (seq.kind) {
    case 'jump':
      return seq.made === 0 ? restrict(lm()) : secondJumps(core, seq.pieceId, mods);
    case 'royal_rush': {
      const king = findPiece(core, seq.pieceId);
      if (!king) return [];
      const kingMoves = lm(true).filter((m) => m.type === 'move' && sameSq(m.from, king.sq));
      if (seq.made === 0) return kingMoves; // 1回目だけで終えてもよい（2回目は任意）
      return kingMoves.filter((m) => m.type === 'move' && !core.shogi.board[m.to.r][m.to.c]); // 2回目は駒取り不可
    }
    case 'royal_command': {
      const moves = lm(true);
      if (seq.made === 0) {
        return moves.filter((m) => m.type === 'move' && core.shogi.board[m.from.r][m.from.c]?.kind === 'K');
      }
      // 追加移動: 玉以外の味方の駒・駒取り不可・駒打ち不可（実行するかは任意）
      return moves.filter((m) =>
        m.type === 'move' && core.shogi.board[m.from.r][m.from.c]?.kind !== 'K' && !core.shogi.board[m.to.r][m.to.c]);
    }
  }
}

/** 通常移動を1回行う。能力の段階が進み、残りがなければターンを終了して相手のターンを開始する。 */
export function playMove(core: GameCore, move: Move): GameCore {
  if (!turnLegalMoves(core).some((m) => sameMove(m, move))) throw new Error('illegal move');
  const seq = core.turn.sequence;
  let next = stepCore(core, move);
  if (!findKing(next.shogi.board, opponent(core.turn.player))) return endTurn(next);

  if (!seq) {
    next = setNormalMoves(next, core.turn.normalMovesLeft - 1);
    return next.turn.normalMovesLeft <= 0 ? endTurn(next) : next;
  }
  switch (seq.kind) {
    case 'jump':
      if (seq.made === 0 && isJumpMove(move)) {
        next = setSequence(next, { ...seq, made: 1 });
        return turnLegalMoves(next, { nested: true }).length > 0 ? next : endTurn(next);
      }
      return endTurn(next);
    case 'royal_rush':
      if (seq.made !== 0) return endTurn(next);
      next = setSequence(next, { ...seq, made: 1 });
      return turnLegalMoves(next, { nested: true }).length > 0 ? next : endTurn(next);
    case 'royal_command': {
      if (seq.made + 1 >= 3) return endTurn(next);
      next = setSequence(next, { ...seq, made: seq.made + 1 });
      return turnLegalMoves(next, { nested: true }).length > 0 ? next : endTurn(next);
    }
  }
}

/** 複数回移動の能力で、1回以上移動した後に、残りの移動を行わずにターンを終える（すべて任意） */
export function stopSequence(core: GameCore): GameCore {
  const seq = core.turn.sequence;
  if (!seq || seq.made < 1) throw new Error('cannot stop now');
  return endTurn(core);
}

export type { Square };
