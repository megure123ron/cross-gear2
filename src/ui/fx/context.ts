// 能力の発動前後の状態から、演出に必要な「どのマスで何が起きるか」を取り出す（純粋関数）。ゲームの状態は変更しない。
import { findPiece } from '../../engine/game/index.ts';
import type { GameCore } from '../../engine/game/index.ts';
import type { Square } from '../../engine/shogi/index.ts';

export interface FxInfo { userSq?: Square; targets: Square[]; row?: number; edge?: [Square, Square] }

const sq = (v: unknown): Square | undefined => (v && typeof v === 'object' && 'r' in v ? (v as Square) : undefined);

export function fxInfo(before: GameCore, after: GameCore, abilityId: string, userId: number | undefined, input: Record<string, unknown>): FxInfo {
  const at = (id: unknown) => (typeof id === 'number' ? findPiece(before, id)?.sq : undefined);
  const info: FxInfo = { userSq: userId === undefined ? undefined : findPiece(before, userId)?.sq, targets: [] };
  const add = (s?: Square) => { if (s) info.targets.push(s); };
  switch (abilityId) {
    case 'formation': case 'position_change': add(at(input.targetId)); break;
    case 'royal_rush': add(at(input.sacrificeId)); break;
    case 'shadow_clone': add(sq(input.dest)); break;
    case 'fusion': add(at(input.partnerId)); add(sq(input.dest)); break;
    case 'wall': { const a = sq(input.a), b = sq(input.b); if (a && b) info.edge = [a, b]; break; }
    case 'dragon_strike': {
      const row = input.row as number; info.row = row;
      for (let c = 0; c < 9; c++) { const p = before.shogi.board[row]?.[c]; if (p && p.owner !== before.turn.player && p.kind !== 'Z') info.targets.push({ r: row, c }); }
      break;
    }
    case 'horse_trail': {
      const fp = [...after.effects].reverse().find((e) => e.type === 'footprint');
      for (const s of (fp?.data.squares as Square[] | undefined) ?? []) info.targets.push(s);
      break;
    }
    default: break;
  }
  return info;
}

/** 能力一覧の演出プレビュー用の見本（盤面がなくても動く） */
export function sampleInfo(abilityId: string): FxInfo {
  const user = { r: 6, c: 4 };
  switch (abilityId) {
    case 'wall': return { userSq: user, targets: [], edge: [{ r: 4, c: 4 }, { r: 4, c: 5 }] };
    case 'horse_trail': return { userSq: user, targets: [{ r: 0, c: 1 }, { r: 1, c: 4 }, { r: 2, c: 7 }, { r: 3, c: 2 }, { r: 1, c: 6 }, { r: 3, c: 5 }, { r: 0, c: 8 }] };
    case 'dragon_strike': return { userSq: user, targets: [{ r: 2, c: 1 }, { r: 2, c: 4 }, { r: 2, c: 7 }], row: 2 };
    case 'fusion': return { userSq: { r: 7, c: 3 }, targets: [{ r: 7, c: 4 }, { r: 8, c: 3 }] };
    case 'royal_rush': return { userSq: { r: 8, c: 4 }, targets: [{ r: 6, c: 1 }] };
    case 'formation': case 'position_change': return { userSq: user, targets: [{ r: 5, c: 5 }] };
    case 'shadow_clone': return { userSq: user, targets: [{ r: 5, c: 4 }] };
    default: return { userSq: user, targets: [] };
  }
}
