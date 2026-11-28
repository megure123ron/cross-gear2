import type { Color, GameState } from '../shogi/types.ts';

/** 効果がいつ消えるか */
export type Expiry =
  /** player の次のターン開始時に消える（例: 壁・足跡は設置者の次のターン開始時） */
  | { when: 'turnStart'; player: Color }
  /** player の次のターン終了時に消える（例: そのターン限りの強化、能力封印） */
  | { when: 'turnEnd'; player: Color };

export interface Effect {
  id: number;
  type: string;
  /** 効果を発生させたプレイヤー */
  owner: Color;
  expires: Expiry;
  data: Record<string, unknown>;
}

/** 現在のターンの進行状況（能力使用・通常移動の回数管理） */
export interface TurnState {
  player: Color;
  /** リリース以外の能力を使用済みか（原則1ターン1回） */
  abilityUsed: boolean;
  /** リリースを使用済みか（1ターン1回。通常の能力回数には含めない） */
  releaseUsed: boolean;
  /** 残りの通常移動回数。0になるとターン終了 */
  normalMovesLeft: number;
  /** 設定されていれば、これらの駒IDの駒のうちどれか1つだけが移動できる（強化した駒だけが動ける能力用） */
  moverRestriction: number[] | null;
  /** 複数回の移動を伴う能力の進行状況（なければ通常の1回移動） */
  sequence: Sequence | null;
}

/** 複数回の移動を伴う能力の進行状況。made は完了した移動回数。 */
export type Sequence =
  /** トリプルジャンプ: 1回目（通常の移動）の後、跳躍だった場合のみ2回目（駒取り不可）に進める */
  | { kind: 'jump'; pieceId: number; made: number }
  /** ロイヤルラッシュ: 玉が最大2回移動（1回目必須・2回目は任意で駒取り不可） */
  | { kind: 'royal_rush'; pieceId: number; made: number }
  /** ロイヤルコマンド: 玉の移動1回（必須）＋玉以外の味方の追加移動を最大2回（任意・駒取り不可） */
  | { kind: 'royal_command'; made: number };

export type GameResult =
  | { type: 'draw'; reason: 'repetition' }
  /** no-moves: 王手されていなくても、能力を含めて指せる手がない場合も負け（対局が止まらないようにするため） */
  | { type: 'win'; winner: Color; reason: 'checkmate' | 'no-moves' };

export interface GameCore {
  /** 通常将棋の局面。ターン中は shogi.turn === turn.player を保つ。 */
  shogi: GameState;
  gauge: Record<Color, number>;
  /** 各プレイヤーが開始したターン数（初回ターンはゲージ回復なしの判定に使う） */
  turnsStarted: Record<Color, number>;
  effects: Effect[];
  turn: TurnState;
  nextEffectId: number;
  nextPieceId: number;
  /** 乱数の状態（ホース・トレイルの足跡配置。同じ値なら同じ結果になる） */
  rng: number;
  /** 同一局面の出現回数（千日手判定） */
  history: Record<string, number>;
  result: GameResult | null;
}

export const GAUGE_MAX = 5;
export const GAUGE_START = 2;
export const REPETITION_LIMIT = 4;
