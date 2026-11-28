import type { ExtraDef, MoveModifiers, Square } from '../shogi/types.ts';
import type { Effect, GameCore } from './types.ts';

// ---------- 効果ハンドラ（テストや拡張用の登録口） ----------
export interface EffectHandler {
  /** この効果が from→to の1歩を遮るか */
  blocksStep?: (effect: Effect, from: Square, to: Square) => boolean;
}
const handlers = new Map<string, EffectHandler>();
export const registerEffectHandler = (type: string, h: EffectHandler): void => { handlers.set(type, h); };

const edgeKey = (a: Square, b: Square): string =>
  a.r < b.r || (a.r === b.r && a.c < b.c) ? `${a.r},${a.c}|${b.r},${b.c}` : `${b.r},${b.c}|${a.r},${a.c}`;

/**
 * 有効な効果から、通常将棋エンジンに渡す移動修飾を組み立てる。
 * - wall: マスとマスの間の壁。斜め移動は「角を挟む2辺の両方が壁」のときだけ遮る
 *         （移動元側の2辺、または移動先側の2辺）。
 * - footprint: 足跡。玉以外は足跡マスにいると動けず、足跡マスへ進入（捕獲・駒打ち含む）できない。
 *              玉は足跡の影響を完全に受けない（玉が足跡マスで取られることはある）。
 * - enhance: そのターン限りの移動範囲強化。
 */
export function buildModifiers(core: GameCore): MoveModifiers {
  const walls = new Set<string>();
  const footprints = new Set<number>();
  const enhance = new Map<number, ExtraDef[]>();
  const custom: { e: Effect; h: EffectHandler }[] = [];

  for (const e of core.effects) {
    if (e.type === 'wall') walls.add(edgeKey(e.data.a as Square, e.data.b as Square));
    else if (e.type === 'footprint') for (const s of e.data.squares as Square[]) footprints.add(s.r * 9 + s.c);
    else if (e.type === 'enhance') {
      const id = e.data.pieceId as number;
      enhance.set(id, [...(enhance.get(id) ?? []), e.data.def as ExtraDef]);
    } else {
      const h = handlers.get(e.type);
      if (h?.blocksStep) custom.push({ e, h });
    }
  }
  const mods: MoveModifiers = {};

  if (walls.size > 0 || custom.length > 0) {
    const wall = (a: Square, b: Square) => walls.has(edgeKey(a, b));
    mods.isStepBlocked = (from, to) => {
      for (const { e, h } of custom) if (h.blocksStep!(e, from, to)) return true;
      if (walls.size === 0) return false;
      const dr = to.r - from.r;
      const dc = to.c - from.c;
      if (dr === 0 || dc === 0) return wall(from, to);
      const C = { r: from.r + dr, c: from.c }; // 縦に隣接するマス
      const D = { r: from.r, c: from.c + dc }; // 横に隣接するマス
      return (wall(from, C) && wall(from, D)) || (wall(to, C) && wall(to, D));
    };
  }
  if (footprints.size > 0) {
    mods.isPieceLocked = (sq, piece) => piece.kind !== 'K' && footprints.has(sq.r * 9 + sq.c);
    mods.isEntryBlocked = (to, mover, target) =>
      footprints.has(to.r * 9 + to.c) && mover.kind !== 'K' && target?.kind !== 'K';
  }
  if (enhance.size > 0) {
    mods.extraDef = (piece) => {
      const list = piece.id === undefined ? undefined : enhance.get(piece.id);
      if (!list) return undefined;
      return {
        steps: list.flatMap((d) => d.steps ?? []),
        jumps: list.flatMap((d) => d.jumps ?? []),
        slides: list.flatMap((d) => d.slides ?? []),
        limited: list.flatMap((d) => d.limited ?? []),
      };
    };
  }
  return mods;
}
