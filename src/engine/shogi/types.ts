/**
 * 通常将棋エンジンの型定義。UI・能力(abilities)には一切依存しない。
 * 座標: r=0 が一段目(後手側の最奥)、c=0 が9筋(盤面左端、先手から見て)。
 * 先手(b)は r が小さくなる方向へ進む。
 */
export type Color = 'b' | 'w';
/** U = 馬龍（馬と龍の融合駒。成らない・持ち駒にならない） */
/** Z = 影銀（成銀の「影分身」で召喚。銀と同じ動きだが駒取り不可・能力なし・持ち駒にならない） */
export type BaseKind = 'P' | 'L' | 'N' | 'S' | 'G' | 'B' | 'R' | 'K' | 'U' | 'Z';
export type HandKind = Exclude<BaseKind, 'K' | 'U' | 'Z'>;

export type Dir = readonly [number, number];

export interface Piece {
  readonly owner: Color;
  readonly kind: BaseKind;
  readonly promoted: boolean;
  /** 駒の識別子（ゲーム層が付与。封印など「駒に付く効果」を移動後も追跡するため）。通常将棋エンジンは参照しない。 */
  readonly id?: number;
}

export interface Square {
  readonly r: number;
  readonly c: number;
}

export type Board = (Piece | null)[][];
export type Hand = Record<HandKind, number>;

export interface GameState {
  board: Board;
  hands: Record<Color, Hand>;
  turn: Color;
}

export type Move =
  | { type: 'move'; from: Square; to: Square; promote: boolean }
  | { type: 'drop'; kind: HandKind; to: Square };

/** 移動範囲の追加（先手視点の向き。後手の駒には自動で反転される） */
export interface ExtraDef {
  steps?: Dir[];
  jumps?: Dir[];
  slides?: Dir[];
  /** 最大 max マスまで進める方向 */
  limited?: { dir: Dir; max: number }[];
}

/**
 * 能力（壁・足跡・移動範囲強化など）が移動生成に介入するためのフック。
 * 通常将棋のみの間は何も渡さなくてよい。
 */
export interface MoveModifiers {
  /** from→to の1歩（隣接マス間）が壁などで遮られるか。桂の跳躍には適用されない。 */
  isStepBlocked?: (from: Square, to: Square) => boolean;
  /** その駒が（足跡などで）動けない状態か */
  isPieceLocked?: (sq: Square, piece: Piece) => boolean;
  /** mover が to へ進入（捕獲含む）できないか。target は to にいる駒 */
  isEntryBlocked?: (to: Square, mover: Piece, target: Piece | null) => boolean;
  /** 駒ごとの移動範囲の追加 */
  extraDef?: (piece: Piece) => ExtraDef | undefined;
}

export interface LegalOptions {
  /** 持ち駒を打つ手を生成しない */
  noDrops?: boolean;
  /** 打ち歩詰め判定を行わない */
  skipUchifuzume?: boolean;
  /** 打ち歩詰めに見える手でも、相手が能力で逃れられるなら合法にする */
  uchifuzumeEscape?: (next: GameState) => boolean;
}
