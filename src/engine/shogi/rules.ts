import { inPromotionZone, mustPromoteAt, opponent, orientedDef, PROMOTABLE } from './pieces.ts';
import type { MoveDef } from './pieces.ts';
import type {
  Board, Color, Dir, GameState, HandKind, LegalOptions, Move, MoveModifiers, Piece, Square,
} from './types.ts';
import { HAND_KINDS } from './sfen.ts';

const inBounds = (r: number, c: number): boolean => r >= 0 && r < 9 && c >= 0 && c < 9;

/** 能力による移動範囲の追加を反映した、持ち主の向きの移動定義 */
export function effectiveDef(piece: Piece, mods: MoveModifiers = {}): MoveDef {
  const base = orientedDef(piece);
  const ex = mods.extraDef?.(piece);
  if (!ex) return base;
  const f = piece.owner === 'b' ? 1 : -1;
  const fl = (d: Dir): Dir => [d[0] * f, d[1] * f];
  return {
    steps: [...base.steps, ...(ex.steps ?? []).map(fl)],
    jumps: [...base.jumps, ...(ex.jumps ?? []).map(fl)],
    slides: [...base.slides, ...(ex.slides ?? []).map(fl)],
    limited: [...base.limited, ...(ex.limited ?? []).map((l) => ({ dir: fl(l.dir), max: l.max }))],
  };
}

/**
 * 駒が到達できるマス（自駒のいるマスは除く。敵駒のマスは捕獲として含む）。
 * 王手・成りなどの判定は含まない純粋な移動範囲。
 */
export function reachSquares(
  board: Board, from: Square, piece: Piece, mods: MoveModifiers = {},
): Square[] {
  if (mods.isPieceLocked?.(from, piece)) return [];
  const def = effectiveDef(piece, mods);
  const out: Square[] = [];
  const blocked = mods.isStepBlocked;
  const entryBlocked = mods.isEntryBlocked;

  for (const [dr, dc] of def.steps) {
    const to = { r: from.r + dr, c: from.c + dc };
    if (!inBounds(to.r, to.c)) continue;
    if (blocked?.(from, to)) continue;
    const t = board[to.r][to.c];
    if (t && t.owner === piece.owner) continue;
    if (entryBlocked?.(to, piece, t)) continue;
    out.push(to);
  }
  for (const [dr, dc] of def.jumps) {
    const to = { r: from.r + dr, c: from.c + dc };
    if (!inBounds(to.r, to.c)) continue;
    const t = board[to.r][to.c];
    if (t && t.owner === piece.owner) continue;
    if (entryBlocked?.(to, piece, t)) continue;
    out.push(to);
  }
  const slide = (dr: number, dc: number, max: number) => {
    let cur = from;
    for (let n = 0; n < max; n++) {
      const next = { r: cur.r + dr, c: cur.c + dc };
      if (!inBounds(next.r, next.c)) break;
      if (blocked?.(cur, next)) break;
      const t = board[next.r][next.c];
      if (entryBlocked?.(next, piece, t)) break;
      if (t) {
        if (t.owner !== piece.owner) out.push(next);
        break;
      }
      out.push(next);
      cur = next;
    }
  };
  for (const [dr, dc] of def.slides) slide(dr, dc, 9);
  for (const l of def.limited) slide(l.dir[0], l.dir[1], l.max);

  // 影銀は駒を取れない（敵駒のいるマスへは進めず、王手も掛けられない）
  if (piece.kind === 'Z') {
    const free = out.filter((s) => !board[s.r][s.c]);
    out.length = 0;
    out.push(...free);
  }
  if (mods.extraDef) {
    // 追加範囲と通常範囲が重なる場合の重複を除く
    const seen = new Set<number>();
    return out.filter((s) => {
      const k = s.r * 9 + s.c;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  return out;
}

export function findKing(board: Board, color: Color): Square | null {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p && p.kind === 'K' && p.owner === color) return { r, c };
    }
  return null;
}

/** from にいる piece が、幾何的に target に届き得るか（遮りや足跡は見ない粗い判定。探索の高速化用） */
function mayReach(piece: Piece, from: Square, target: Square): boolean {
  const def = orientedDef(piece);
  const dr = target.r - from.r, dc = target.c - from.c;
  for (const d of def.steps) if (d[0] === dr && d[1] === dc) return true;
  for (const d of def.jumps) if (d[0] === dr && d[1] === dc) return true;
  for (const d of def.slides) if (aligned(d, dr, dc)) return true;
  for (const l of def.limited) if (aligned(l.dir, dr, dc)) return true;
  return false;
}
function aligned(d: Dir, dr: number, dc: number): boolean {
  if (d[0] === 0) return dr === 0 && dc * d[1] > 0;
  if (d[1] === 0) return dc === 0 && dr * d[0] > 0;
  return dr * d[0] > 0 && dc * d[1] > 0 && Math.abs(dr) === Math.abs(dc);
}

/** color の玉が攻撃されているか（玉がいない盤面は false） */
export function isKingAttacked(board: Board, color: Color, mods: MoveModifiers = {}): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  const enemy = opponent(color);
  const exact = !!mods.extraDef; // 追加範囲があるときは粗い判定を使わず、すべて計算する
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.owner !== enemy) continue;
      const from = { r, c };
      if (!exact && !mayReach(p, from, king)) continue;
      for (const sq of reachSquares(board, from, p, mods))
        if (sq.r === king.r && sq.c === king.c) return true;
    }
  return false;
}

/** 着手を適用した新しい局面を返す（元の局面は変更しない）。合法性は検証しない。 */
export function applyMove(state: GameState, move: Move): GameState {
  const board = state.board.map((row) => row.slice());
  const hands = { b: { ...state.hands.b }, w: { ...state.hands.w } };
  const me = state.turn;
  if (move.type === 'drop') {
    board[move.to.r][move.to.c] = { owner: me, kind: move.kind, promoted: false };
    hands[me][move.kind]--;
  } else {
    const piece = board[move.from.r][move.from.c]!;
    const captured = board[move.to.r][move.to.c];
    if (captured) addCaptured(hands[me], captured);
    board[move.from.r][move.from.c] = null;
    board[move.to.r][move.to.c] = move.promote ? { ...piece, promoted: true } : piece;
  }
  return { board, hands, turn: opponent(me) };
}

/** 取った（または生け贄にされた）駒を持ち駒に加える。成りは解除、馬龍は飛車と角の両方。 */
export function addCaptured(hand: Record<HandKind, number>, piece: Piece): void {
  if (piece.kind === 'K' || piece.kind === 'Z') return; // 影銀は取られても消滅（持ち駒にならない）
  if (piece.kind === 'U') { hand.R++; hand.B++; return; }
  hand[piece.kind as HandKind]++;
}

/** from→to の移動で選べる成り／不成の組（強制成りを反映） */
export function promotionVariants(piece: Piece, from: Square, to: Square): boolean[] {
  const canPromote =
    !piece.promoted && PROMOTABLE.has(piece.kind) &&
    (inPromotionZone(piece.owner, from.r) || inPromotionZone(piece.owner, to.r));
  if (canPromote) return mustPromoteAt(piece, to.r) ? [true] : [true, false];
  return mustPromoteAt(piece, to.r) ? [] : [false];
}

/** 王手放置・打ち歩詰めを考えない候補手（成り／不成を両方含む） */
export function pseudoMoves(state: GameState, mods: MoveModifiers = {}, noDrops = false): Move[] {
  const { board, turn } = state;
  const moves: Move[] = [];

  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++) {
      const piece = board[r][c];
      if (!piece || piece.owner !== turn) continue;
      const from = { r, c };
      for (const to of reachSquares(board, from, piece, mods))
        for (const promote of promotionVariants(piece, from, to))
          moves.push({ type: 'move', from, to, promote });
    }
  if (noDrops) return moves;

  const hand = state.hands[turn];
  for (const kind of HAND_KINDS) {
    if (hand[kind] <= 0) continue;
    const dropPiece: Piece = { owner: turn, kind, promoted: false };
    for (let c = 0; c < 9; c++) {
      if (kind === 'P' && hasUnpromotedPawn(board, turn, c)) continue; // 二歩
      for (let r = 0; r < 9; r++) {
        if (board[r][c]) continue;
        if (mustPromoteAt(dropPiece, r)) continue; // 行き場なし
        if (mods.isEntryBlocked?.({ r, c }, dropPiece, null)) continue; // 足跡など
        moves.push({ type: 'drop', kind, to: { r, c } });
      }
    }
  }
  return moves;
}

function hasUnpromotedPawn(board: Board, color: Color, col: number): boolean {
  for (let r = 0; r < 9; r++) {
    const p = board[r][col];
    if (p && p.owner === color && p.kind === 'P' && !p.promoted) return true;
  }
  return false;
}

function generateLegal(
  state: GameState, mods: MoveModifiers, opts: LegalOptions, checkUchifuzume: boolean, stopAtFirst: boolean,
): Move[] {
  const out: Move[] = [];
  for (const move of pseudoMoves(state, mods, opts.noDrops)) {
    const next = applyMove(state, move);
    if (isKingAttacked(next.board, state.turn, mods)) continue; // 王手放置・自殺手
    if (
      checkUchifuzume && !opts.skipUchifuzume && move.type === 'drop' && move.kind === 'P' &&
      isKingAttacked(next.board, next.turn, mods) &&
      generateLegal(next, mods, {}, false, true).length === 0 &&
      !(opts.uchifuzumeEscape?.(next) ?? false) // 能力で逃れられるなら打ち歩詰めではない
    ) continue; // 打ち歩詰め
    out.push(move);
    if (stopAtFirst) break;
  }
  return out;
}

/** 通常将棋の合法手（二歩・打ち歩詰め・行き場なし・王手放置を除外） */
export function legalMoves(state: GameState, mods: MoveModifiers = {}, opts: LegalOptions = {}): Move[] {
  return generateLegal(state, mods, opts, true, false);
}

export function hasLegalMove(state: GameState, mods: MoveModifiers = {}): boolean {
  return generateLegal(state, mods, {}, false, true).length > 0;
}

export const isInCheck = (state: GameState, mods: MoveModifiers = {}): boolean =>
  isKingAttacked(state.board, state.turn, mods);

export const isCheckmate = (state: GameState, mods: MoveModifiers = {}): boolean =>
  isInCheck(state, mods) && !hasLegalMove(state, mods);
