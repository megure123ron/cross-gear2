import type { Color, Piece, Square } from '../shogi/types.ts';
import type { GameCore } from './types.ts';

// 局面の参照ヘルパー
export function ownPieces(core: GameCore, player: Color): { piece: Piece; sq: Square }[] {
  const out: { piece: Piece; sq: Square }[] = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++) {
      const piece = core.shogi.board[r][c];
      if (piece && piece.owner === player) out.push({ piece, sq: { r, c } });
    }
  return out;
}

export function findPiece(core: GameCore, id: number): { piece: Piece; sq: Square } | null {
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++) {
      const piece = core.shogi.board[r][c];
      if (piece && piece.id === id) return { piece, sq: { r, c } };
    }
  return null;
}

export const isSealed = (core: GameCore, pieceId: number): boolean =>
  core.effects.some((e) => e.type === 'seal' && e.data.pieceId === pieceId);

export const sameSq = (a: Square, b: Square): boolean => a.r === b.r && a.c === b.c;
