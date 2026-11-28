import type { Color, GameState, Move, Piece } from '../engine/shogi/index.ts';

const KANJI: Record<string, string> = { P: '歩', L: '香', N: '桂', S: '銀', G: '金', B: '角', R: '飛', K: '玉', U: '馬龍', Z: '影' };
const PROMO: Record<string, string> = { P: 'と', L: '杏', N: '圭', S: '全', B: '馬', R: '龍' };
const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

export const pieceLabel = (p: Pick<Piece, 'kind' | 'promoted' | 'owner'>): string =>
  p.promoted ? PROMO[p.kind] : p.kind === 'K' && p.owner === 'w' ? '王' : KANJI[p.kind];

export const kindLabel = (k: string): string => KANJI[k];

export const squareName = (r: number, c: number): string => `${9 - c}${NUM[r]}`;

export function describeMove(state: GameState, m: Move, owner: Color): string {
  const mark = owner === 'b' ? '▲' : '△';
  if (m.type === 'drop') return `${mark}${squareName(m.to.r, m.to.c)}${KANJI[m.kind]}打`;
  const p = state.board[m.from.r][m.from.c]!;
  return `${mark}${squareName(m.to.r, m.to.c)}${pieceLabel(p)}${m.promote ? '成' : ''}`;
}

export type FxKind = 'rush' | 'diag' | 'wall' | 'trail' | 'dragon' | 'fusion' | 'generic';

export const FX_KIND: Record<string, FxKind> = {
  royal_rush: 'rush', royal_command: 'rush', cross_move: 'diag', wall: 'wall',
  horse_trail: 'trail', dragon_strike: 'dragon', fusion: 'fusion',
};
export const FX_MS: Record<FxKind, number> = { rush: 1800, diag: 1300, wall: 1400, trail: 1600, dragon: 1600, fusion: 3000, generic: 1200 };

export const ABILITY_DESC: Record<string, string> = {
  release: '歩を1枚、相手の持ち駒に渡してゲージ+1。1ターン1回・他の能力と併用可。',
  double_step: '歩が前に最大2マス進める（飛び越し不可・2マス目は捕獲可）。',
  side_shift: '香が横に1マス動ける。',
  double_jump: '桂が最大2回連続で跳ぶ。2回目は駒取り不可。1回で止めてもよい。',
  freestyle: '銀に金の動きを追加する。',
  formation: '隣接する味方（玉・影銀以外）に金の動きを追加。動かせるのはその駒だけ。',
  position_change: '斜め方向の味方（玉・影銀以外）と位置を交換。壁・足跡・駒が間にあると不可。',
  cross_move: '飛車に斜め最大2マスの動きを追加する。',
  royal_rush: '味方を1枚生け贄にして、玉が最大2回移動。2回目は駒取り不可。',
  royal_command: '玉の移動のあと、玉以外の味方を最大2回追加で動かす（駒取り不可）。',
  wall: '隣り合う2マスの間に壁を1枚置く。設置者の次のターン開始まで残る。',
  side_shift_plus: '成香が横に最大2マス動ける。',
  double_jump_plus: '成桂が前後の桂跳びで最大2回連続ジャンプ。2回目は駒取り不可。',
  shadow_clone: '成銀の周囲の空きマスに影銀を召喚（最大2体）。影銀は駒を取れず、取られると消滅。',
  horse_trail: '相手陣4段にランダムで足跡6〜10個。足跡の駒は動けず、進入も不可（玉は例外）。',
  dragon_strike: '選んだ横一列の相手の駒を、相手の次の1ターンだけ能力使用不可にする。',
  fusion: '隣接する馬と龍を、元の2マスか後方2マスの「馬龍」に合体。取られると飛と角を渡す。',
};

export const REASON: Record<string, string> = {
  'game-over': '対局は終了しています', 'no-piece': '使える駒がありません', sealed: '封印されています',
  'already-used': '今は使えません（使用済み）', gauge: 'ゲージが足りません', 'no-partner': '隣接する龍がいません',
  'no-legal-input': '使える対象がありません',
};
