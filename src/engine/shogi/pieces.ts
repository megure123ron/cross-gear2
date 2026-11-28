import type { Color, Dir, Piece } from './types.ts';

/** 先手視点（前方 = dr が負）の移動定義 */
export interface MoveDef {
  /** 1マスだけ進める方向 */
  steps: readonly Dir[];
  /** 他の駒を飛び越えて着地する方向（桂） */
  jumps: readonly Dir[];
  /** 遮られるまで進める方向 */
  slides: readonly Dir[];
  /** 最大 max マスまで進める方向（遮られるまで） */
  limited: readonly { dir: Dir; max: number }[];
}

const ORTHO: Dir[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG: Dir[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const GOLD: Dir[] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]];

const def = (p: Partial<MoveDef>): MoveDef => ({ steps: [], jumps: [], slides: [], limited: [], ...p });

const DEFS: Record<string, MoveDef> = {
  P: def({ steps: [[-1, 0]] }),
  L: def({ slides: [[-1, 0]] }),
  N: def({ jumps: [[-2, -1], [-2, 1]] }),
  S: def({ steps: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]] }),
  G: def({ steps: GOLD }),
  K: def({ steps: [...ORTHO, ...DIAG] }),
  B: def({ slides: DIAG }),
  R: def({ slides: ORTHO }),
  U: def({ slides: [...ORTHO, ...DIAG] }), // 馬龍: 飛車＋角
  Z: def({ steps: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]] }), // 影銀: 銀と同じ動き（駒取り不可はrules側）
  '+P': def({ steps: GOLD }),
  '+L': def({ steps: GOLD }),
  '+N': def({ steps: GOLD }),
  '+S': def({ steps: GOLD }),
  '+B': def({ steps: ORTHO, slides: DIAG }), // 馬
  '+R': def({ steps: DIAG, slides: ORTHO }), // 龍
};

export const GOLD_STEPS = GOLD;
export const DIAG_DIRS = DIAG;

const flip = (dirs: readonly Dir[]): Dir[] => dirs.map(([dr, dc]) => [-dr, -dc] as Dir);

const cache: Record<'b' | 'w', Record<string, MoveDef>> = { b: {}, w: {} };
const PROMO_KEY: Record<string, string> = { P: '+P', L: '+L', N: '+N', S: '+S', B: '+B', R: '+R' };

/** 持ち主の向きに直した移動定義を返す（探索の最内周で呼ばれるので、文字列を作らずに引く） */
export function orientedDef(piece: Piece): MoveDef {
  const key = piece.promoted ? PROMO_KEY[piece.kind] ?? `+${piece.kind}` : piece.kind;
  const table = cache[piece.owner];
  let d = table[key];
  if (!d) {
    const base = DEFS[key];
    if (!base) throw new Error(`unknown piece: ${piece.owner}${key}`);
    d =
      piece.owner === 'b'
        ? base
        : {
            steps: flip(base.steps),
            jumps: flip(base.jumps),
            slides: flip(base.slides),
            limited: base.limited.map((l) => ({ dir: [-l.dir[0], -l.dir[1]] as Dir, max: l.max })),
          };
    table[key] = d;
  }
  return d;
}

export const PROMOTABLE: ReadonlySet<string> = new Set(['P', 'L', 'N', 'S', 'B', 'R']);

export const opponent = (c: Color): Color => (c === 'b' ? 'w' : 'b');

/** 成りゾーン判定（先手: 0-2段目、後手: 6-8段目） */
export function inPromotionZone(color: Color, r: number): boolean {
  return color === 'b' ? r <= 2 : r >= 6;
}

/** 行き場がなくなるため、成らないと進めない移動先か */
export function mustPromoteAt(piece: Piece, r: number): boolean {
  if (piece.promoted) return false;
  const far = piece.owner === 'b' ? r : 8 - r; // 0 が最奥段
  if (piece.kind === 'P' || piece.kind === 'L') return far === 0;
  if (piece.kind === 'N') return far <= 1;
  return false;
}
