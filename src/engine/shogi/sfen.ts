import type { BaseKind, Board, Color, GameState, Hand, HandKind, Piece } from './types.ts';

export const HAND_KINDS: readonly HandKind[] = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];
export const START_SFEN = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

export const emptyHand = (): Hand => ({ P: 0, L: 0, N: 0, S: 0, G: 0, B: 0, R: 0 });

/** SFEN（盤面 手番 持ち駒 [手数]）を読み込む。手数は無視する。 */
export function parseSfen(sfen: string): GameState {
  const [boardPart, turnPart, handPart = '-'] = sfen.trim().split(/\s+/);
  const rows = boardPart.split('/');
  if (rows.length !== 9) throw new Error(`invalid sfen rows: ${sfen}`);
  const board: Board = rows.map((row) => {
    const out: (Piece | null)[] = [];
    let promoted = false;
    for (const ch of row) {
      if (ch === '+') { promoted = true; continue; }
      if (/[1-9]/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) out.push(null);
        continue;
      }
      const kind = ch.toUpperCase() as BaseKind;
      if (!'PLNSGBRKUZ'.includes(kind)) throw new Error(`invalid sfen piece: ${ch}`);
      out.push({ owner: ch === kind ? 'b' : 'w', kind, promoted });
      promoted = false;
    }
    if (out.length !== 9) throw new Error(`invalid sfen row width: ${row}`);
    return out;
  });
  const hands: Record<Color, Hand> = { b: emptyHand(), w: emptyHand() };
  if (handPart !== '-') {
    let n = '';
    for (const ch of handPart) {
      if (/[0-9]/.test(ch)) { n += ch; continue; }
      const kind = ch.toUpperCase() as HandKind;
      hands[ch === kind ? 'b' : 'w'][kind] += n ? Number(n) : 1;
      n = '';
    }
  }
  return { board, hands, turn: turnPart === 'w' ? 'w' : 'b' };
}

/** 局面をSFEN（手数なし）に変換。千日手判定のキーにも使える。 */
export function toSfen(state: GameState): string {
  const rows = state.board.map((row) => {
    let s = '';
    let empty = 0;
    for (const p of row) {
      if (!p) { empty++; continue; }
      if (empty) { s += empty; empty = 0; }
      const letter = p.owner === 'b' ? p.kind : p.kind.toLowerCase();
      s += (p.promoted ? '+' : '') + letter;
    }
    if (empty) s += empty;
    return s;
  });
  let hand = '';
  for (const color of ['b', 'w'] as const) {
    for (const k of HAND_KINDS) {
      const n = state.hands[color][k];
      if (n > 0) hand += (n > 1 ? n : '') + (color === 'b' ? k : k.toLowerCase());
    }
  }
  return `${rows.join('/')} ${state.turn} ${hand || '-'}`;
}

export const initialState = (): GameState => parseSfen(START_SFEN);

/** 盤上の全駒に連番IDを付与した局面を返す（元の局面は変更しない）。next は次に使えるID。 */
export function assignPieceIds(state: GameState, startId = 1): { state: GameState; next: number } {
  let id = startId;
  const board: Board = state.board.map((row) => row.map((p) => (p ? { ...p, id: id++ } : null)));
  return { state: { ...state, board }, next: id };
}
