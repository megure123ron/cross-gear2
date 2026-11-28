import { opponent } from '../shogi/pieces.ts';
import { applyMove, isKingAttacked, legalMoves } from '../shogi/rules.ts';
import type { Color, GameState, HandKind, Move, MoveModifiers, Piece, Square } from '../shogi/types.ts';
import {
  abilityById, abilityInputs, buildModifiers, listAbilities, performAbility, playMove, rawAbilityInputs, stopSequence, turnLegalMoves,
} from '../game/index.ts';
import type { AbilityInput, GameCore } from '../game/index.ts';

export type CpuLevel = 'beginner' | 'intermediate' | 'advanced';

export type CpuStep =
  | { kind: 'move'; move: Move }
  | { kind: 'ability'; abilityId: string; userId: number; input: AbilityInput }
  | { kind: 'stop' };

// ---------- 評価 ----------
const BASE: Record<string, number> = { P: 1, L: 3, N: 3.5, S: 5, G: 6, B: 8, R: 10, K: 0, U: 20, Z: 2 };
const PROMOTED: Record<string, number> = { P: 6.5, L: 6, N: 6, S: 6, B: 11, R: 13 };
const MATE = 10000;

export const pieceValue = (p: Piece): number => (p.promoted ? PROMOTED[p.kind] : BASE[p.kind]) ?? 0;

/** side から見た駒の損得（盤上＋持ち駒） */
function material(state: GameState, side: Color): number {
  let v = 0;
  for (const row of state.board)
    for (const p of row) if (p) v += p.owner === side ? pieceValue(p) : -pieceValue(p);
  for (const k of Object.keys(state.hands.b) as HandKind[]) {
    v += (state.hands[side][k] - state.hands[opponent(side)][k]) * BASE[k] * 1.1;
  }
  return v;
}

const victimValue = (state: GameState, m: Move): number =>
  m.type === 'move' && state.board[m.to.r][m.to.c] ? pieceValue(state.board[m.to.r][m.to.c]!) : 0;

/** 並べ替え用の簡易スコア（取る駒の価値＋成り） */
const quick = (state: GameState, m: Move): number =>
  victimValue(state, m) * 10 + (m.type === 'move' && m.promote ? 5 : 0);

/** 1回の判断で使える探索ノード数の残り（重い局面でも考える時間を一定に保つ） */
interface Budget { left: number }

interface Ctx { mods: MoveModifiers; nodes: number; limit: number }

/** 手番側から見た評価値（能力は読まない通常将棋の探索。駒取りだけの静止探索つき） */
function negamax(state: GameState, depth: number, alpha: number, beta: number, ctx: Ctx, q: number): number {
  ctx.nodes++;
  const moves = legalMoves(state, ctx.mods, { skipUchifuzume: true });
  if (moves.length === 0) return isKingAttacked(state.board, state.turn, ctx.mods) ? -MATE - depth : 0;
  const stand = material(state, state.turn);
  const over = ctx.nodes > ctx.limit;
  if (depth <= 0 || over) {
    if (q <= 0 || over) return stand;
    if (stand >= beta) return stand;
    let best = stand;
    alpha = Math.max(alpha, stand);
    const caps = moves.filter((m) => victimValue(state, m) > 0).sort((a, b) => quick(state, b) - quick(state, a));
    for (const m of caps) {
      const s = -negamax(applyMove(state, m), 0, -beta, -alpha, ctx, q - 1);
      if (s > best) best = s;
      alpha = Math.max(alpha, s);
      if (alpha >= beta) break;
    }
    return best;
  }
  moves.sort((a, b) => quick(state, b) - quick(state, a));
  let best = -Infinity;
  for (const m of moves) {
    const s = -negamax(applyMove(state, m), depth - 1, -beta, -alpha, ctx, q);
    if (s > best) best = s;
    alpha = Math.max(alpha, s);
    if (alpha >= beta) break;
  }
  return best;
}

interface Cfg { depth: number; q: number; limit: number; total: number; abilityUsers: number; abilityInputs: number; abilityTries: number;
  movesPerSim: number; costW: number; margin: number; noise: number }

const CFG: Record<Exclude<CpuLevel, 'beginner'>, Cfg> = {
  intermediate: { depth: 1, q: 2, limit: 300, total: 2500, abilityUsers: 1, abilityInputs: 2, abilityTries: 5, movesPerSim: 5, costW: 0.55, margin: 0.8, noise: 0.35 },
  advanced: { depth: 2, q: 3, limit: 700, total: 4500, abilityUsers: 2, abilityInputs: 3, abilityTries: 8, movesPerSim: 6, costW: 0.45, margin: 0.4, noise: 0.08 },
};

/** core の手番プレイヤーが move を指した後の評価（そのプレイヤー視点） */
function rootScore(core: GameCore, move: Move, cfg: Cfg, budget: Budget): number {
  const me = core.turn.player;
  const child = applyMove(core.shogi, move);
  const ctx: Ctx = { mods: buildModifiers(core), nodes: 0, limit: Math.max(30, Math.min(cfg.limit, budget.left)) };
  let s = -negamax(child, cfg.depth - 1, -Infinity, Infinity, ctx, cfg.q);
  budget.left -= ctx.nodes;
  if (move.type === 'move' && isKingAttacked(child.board, opponent(me), ctx.mods)) s += 0.3; // 王手
  return s;
}

/** 能力の使用後（またはターン終了後）の局面を me 視点で評価する */
function valueAfter(sim: GameCore, me: Color, cfg: Cfg, budget: Budget): number {
  if (sim.result) return sim.result.type === 'win' ? (sim.result.winner === me ? MATE : -MATE) : 0;
  if (sim.turn.player !== me) {
    const ctx: Ctx = { mods: buildModifiers(sim), nodes: 0, limit: Math.max(30, Math.min(cfg.limit, budget.left)) };
    const v = -negamax(sim.shogi, cfg.depth - 1, -Infinity, Infinity, ctx, cfg.q);
    budget.left -= ctx.nodes;
    return v;
  }
  const moves = turnLegalMoves(sim).sort((a, b) => quick(sim.shogi, b) - quick(sim.shogi, a)).slice(0, cfg.movesPerSim);
  let best = -Infinity;
  for (const m of moves) best = Math.max(best, rootScore(sim, m, cfg, budget));
  return best;
}

function pick<T>(arr: T[], n: number, rand: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** ホース・トレイル／ドラゴン・ストライクなど、盤の評価に出にくい効果の加点 */
function abilityBonus(id: string, sim: GameCore, me: Color): number {
  if (id === 'horse_trail') {
    const fp = sim.effects.find((e) => e.type === 'footprint' && e.owner === me);
    const sq = (fp?.data.squares ?? []) as Square[];
    return sq.filter((s) => { const p = sim.shogi.board[s.r][s.c]; return p && p.owner !== me && p.kind !== 'K'; }).length * 0.6 + 0.3;
  }
  if (id === 'dragon_strike') return sim.effects.filter((e) => e.type === 'seal' && e.owner === me).length * 0.15;
  return 0;
}

const BEGINNER_ABILITIES = new Set(['double_step', 'side_shift', 'freestyle', 'cross_move', 'shadow_clone', 'double_jump']);

/** 通常移動が1つもないとき、使える能力の中から（可能なら評価の高い）1つを選ぶ */
function escapeByAbility(core: GameCore, level: CpuLevel, rand: () => number): CpuStep {
  const me = core.turn.player;
  const cfg = CFG[level === 'beginner' ? 'intermediate' : level];
  const budget: Budget = { left: cfg.total };
  let best: { step: CpuStep; score: number } | null = null;
  for (const st of listAbilities(core)) {
    if (!st.usable) continue;
    for (const userId of st.userPieceIds)
      for (const input of pick(abilityInputs(core, st.id, userId), 4, rand)) {
        let score = 0;
        if (level !== 'beginner') {
          try { score = valueAfter(performAbility(core, st.id, userId, input), me, cfg, budget); } catch { continue; }
        }
        if (!best || score > best.score) best = { step: { kind: 'ability', abilityId: st.id, userId, input }, score };
      }
  }
  if (!best) throw new Error('CPU: no legal step');
  return best.step;
}

/** CPU が次に行う1手（能力の使用・通常移動・複数回移動の終了）を選ぶ。1ターンに複数回呼ばれる。 */
export function chooseCpuStep(core: GameCore, level: CpuLevel, rand: () => number = Math.random): CpuStep {
  const me = core.turn.player;
  const moves = turnLegalMoves(core);
  const seq = core.turn.sequence;
  const canStop = !!seq && seq.made >= 1;
  if (moves.length === 0) {
    if (canStop) return { kind: 'stop' };
    return escapeByAbility(core, level, rand); // 通常の手がない（王手を能力で逃れるしかない）局面
  }

  if (level === 'beginner') {
    if (canStop && rand() < 0.5) return { kind: 'stop' };
    if (!seq && core.turn.moverRestriction === null && rand() < 0.2) {
      const usable = listAbilities(core).filter((s) => s.usable && BEGINNER_ABILITIES.has(s.id));
      for (const st of pick(usable, usable.length, rand)) {
        const userId = pick(st.userPieceIds, 1, rand)[0];
        const inputs = abilityInputs(core, st.id, userId);
        if (inputs.length) return { kind: 'ability', abilityId: st.id, userId, input: pick(inputs, 1, rand)[0] };
      }
    }
    const caps = moves.filter((m) => victimValue(core.shogi, m) > 0);
    const pool = caps.length && rand() < 0.65 ? caps : moves;
    return { kind: 'move', move: pool[Math.floor(rand() * pool.length)] };
  }

  const cfg = CFG[level];
  const budget: Budget = { left: cfg.total };
  let best: { step: CpuStep; score: number } | null = null;
  const consider = (step: CpuStep, score: number) => {
    const s = score + (rand() - 0.5) * 2 * cfg.noise;
    if (!best || s > best.score) best = { step, score: s };
  };

  moves.sort((a, b) => quick(core.shogi, b) - quick(core.shogi, a));
  for (const m of moves) consider({ kind: 'move', move: m }, rootScore(core, m, cfg, budget));
  const plain = best!.score;
  if (canStop) consider({ kind: 'stop' }, valueAfter(stopSequence(core), me, cfg, budget));

  if (!seq) {
    const tries: { id: string; userId: number; input: AbilityInput }[] = [];
    for (const st of listAbilities(core)) {
      if (!st.usable || st.id === 'release') continue;
      if (st.id === 'wall' && level !== 'advanced') continue;
      for (const userId of pick(st.userPieceIds, cfg.abilityUsers, rand))
        for (const input of pick(rawAbilityInputs(st.id, core, userId), cfg.abilityInputs, rand))
          tries.push({ id: st.id, userId, input });
    }
    for (const t of pick(tries, cfg.abilityTries, rand)) {
      let sim: GameCore;
      try { sim = performAbility(core, t.id, t.userId, t.input); } catch { continue; }
      const score = valueAfter(sim, me, cfg, budget) - abilityById(t.id).cost * cfg.costW + abilityBonus(t.id, sim, me) - cfg.margin;
      consider({ kind: 'ability', abilityId: t.id, userId: t.userId, input: t.input }, score);
    }
  }
  void plain;
  return best!.step;
}

export function applyCpuStep(core: GameCore, step: CpuStep): GameCore {
  if (step.kind === 'move') return playMove(core, step.move);
  if (step.kind === 'stop') return stopSequence(core);
  return performAbility(core, step.abilityId, step.userId, step.input);
}

/** 1ターン分（能力・移動・途中終了を含む）をまとめて実行する。テストや自己対戦用。 */
export function playCpuTurn(core: GameCore, level: CpuLevel, rand: () => number = Math.random):
  { core: GameCore; steps: CpuStep[] } {
  const me = core.turn.player;
  const steps: CpuStep[] = [];
  let c = core;
  while (c.turn.player === me && !c.result && steps.length < 12) {
    const step = chooseCpuStep(c, level, rand);
    steps.push(step);
    c = applyCpuStep(c, step);
  }
  return { core: c, steps };
}
