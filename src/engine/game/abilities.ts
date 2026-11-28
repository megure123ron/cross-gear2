import type { BaseKind, Piece } from '../shogi/types.ts';
import type { GameCore } from './types.ts';
import { isSealed, ownPieces } from './queries.ts';

export interface AbilitySpec {
  id: string;
  name: string;
  cost: number;
  /** false のとき「1ターン1回」の通常の能力枠を消費しない（リリース） */
  usesSlot: boolean;
  /** 能力を使える駒の種類（成りも区別） */
  users: { kind: BaseKind; promoted: boolean }[];
}

const U = (kind: BaseKind, promoted = false) => ({ kind, promoted });

/** 能力のデータ表。効果の中身（apply）は第3段階で別ファイルに実装する。 */
export const ABILITIES: readonly AbilitySpec[] = [
  { id: 'release', name: 'リリース', cost: 0, usesSlot: false, users: [U('P')] },
  { id: 'double_step', name: 'ダブルステップ', cost: 1, usesSlot: true, users: [U('P')] },
  { id: 'side_shift', name: 'サイドシフト', cost: 1, usesSlot: true, users: [U('L')] },
  { id: 'double_jump', name: 'ダブルジャンプ', cost: 2, usesSlot: true, users: [U('N')] },
  { id: 'freestyle', name: 'フリースタイル', cost: 2, usesSlot: true, users: [U('S')] },
  { id: 'formation', name: 'フォーメーション', cost: 2, usesSlot: true, users: [U('G')] },
  { id: 'position_change', name: 'ポジションチェンジ', cost: 3, usesSlot: true, users: [U('B')] },
  { id: 'cross_move', name: 'クロスムーブ', cost: 3, usesSlot: true, users: [U('R')] },
  { id: 'royal_rush', name: 'ロイヤルラッシュ', cost: 5, usesSlot: true, users: [U('K')] },
  { id: 'royal_command', name: 'ロイヤルコマンド', cost: 5, usesSlot: true, users: [U('K')] },
  { id: 'wall', name: 'ウォール', cost: 4, usesSlot: true, users: [U('P', true)] },
  { id: 'side_shift_plus', name: '強化サイドシフト', cost: 3, usesSlot: true, users: [U('L', true)] },
  { id: 'double_jump_plus', name: '強化ダブルジャンプ', cost: 3, usesSlot: true, users: [U('N', true)] },
  { id: 'shadow_clone', name: '影分身', cost: 3, usesSlot: true, users: [U('S', true)] },
  { id: 'horse_trail', name: 'ホース・トレイル', cost: 5, usesSlot: true, users: [U('B', true)] },
  { id: 'dragon_strike', name: 'ドラゴン・ストライク', cost: 5, usesSlot: true, users: [U('R', true)] },
  // 馬龍への融合: 使用者は「隣接する龍がいる馬」。融合先マスの判定は第3段階。
  { id: 'fusion', name: '馬龍への融合', cost: 5, usesSlot: true, users: [U('B', true)] },
];

export const abilityById = (id: string): AbilitySpec => {
  const a = ABILITIES.find((x) => x.id === id);
  if (!a) throw new Error(`unknown ability: ${id}`);
  return a;
};

export type UnusableReason = 'game-over' | 'no-piece' | 'sealed' | 'already-used' | 'gauge' | 'no-partner' | 'no-legal-input';

export interface AbilityStatus {
  id: string;
  name: string;
  cost: number;
  usable: boolean;
  reason?: UnusableReason;
  /** 使用者として選べる駒のID（能力ボタンの選択肢） */
  userPieceIds: number[];
}

const matches = (p: Piece, spec: AbilitySpec): boolean =>
  spec.users.some((u) => u.kind === p.kind && u.promoted === p.promoted);

/** 現在の手番プレイヤーの能力ボタンの状態を返す */
export function listAbilities(core: GameCore): AbilityStatus[] {
  const player = core.turn.player;
  const mine = ownPieces(core, player);
  return ABILITIES.map((spec) => {
    const base = { id: spec.id, name: spec.name, cost: spec.cost };
    const no = (reason: UnusableReason, ids: number[] = []): AbilityStatus =>
      ({ ...base, usable: false, reason, userPieceIds: ids });

    if (core.result) return no('game-over');

    let candidates = mine.filter(({ piece }) => matches(piece, spec));
    if (candidates.length === 0) return no('no-piece');

    // 封印された駒は能力の使用者に選べない
    candidates = candidates.filter(({ piece }) => !isSealed(core, piece.id!));
    if (candidates.length === 0) return no('sealed');

    if (spec.id === 'fusion') {
      const dragons = mine.filter(({ piece }) => piece.kind === 'R' && piece.promoted && !isSealed(core, piece.id!));
      candidates = candidates.filter(({ sq }) =>
        dragons.some((d) => Math.abs(d.sq.r - sq.r) + Math.abs(d.sq.c - sq.c) === 1));
      if (candidates.length === 0) return no('no-partner');
    }

    const ids = candidates.map(({ piece }) => piece.id!);
    // 複数回移動の途中（2回目以降）では能力を使えない
    if (core.turn.sequence && core.turn.sequence.made > 0) return no('already-used', ids);
    if (spec.usesSlot ? core.turn.abilityUsed : spec.id === 'release' && core.turn.releaseUsed)
      return no('already-used', ids);
    if (core.gauge[player] < spec.cost) return no('gauge', ids);
    return { ...base, usable: true, userPieceIds: ids };
  });
}
