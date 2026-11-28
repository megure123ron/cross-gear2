import type { GameCore } from '../engine/game/index.ts';
import type { Color, HandKind, Piece, Square } from '../engine/shogi/index.ts';
import { kindLabel, pieceLabel } from './labels.ts';

export type Mark = 'dest' | 'pick' | 'target' | 'first';
export const key = (r: number, c: number): string => `${r},${c}`;

export function PieceView({ piece, bottom, sealed, selected, moved }: { piece: Piece; bottom: Color; sealed?: boolean; selected?: boolean; moved?: boolean }) {
  const cls = ['piece', piece.owner, piece.owner !== bottom ? 'down' : '', piece.promoted ? 'promoted' : '', `k-${piece.kind}`,
    sealed ? 'sealed' : '', selected ? 'selected' : '', moved ? 'moved' : ''].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <i className="side" />
      <div className="face"><span className="glyph">{pieceLabel(piece)}</span></div>
      {sealed && <span className="lock">封</span>}
    </div>
  );
}

/** bottom = 画面の下側に置く手番。後手が下のときは盤を180度回して表示する（座標は常に盤の座標で扱う） */
export function Board({ core, bottom, marks, selected, lastTo, onCell }: {
  core: GameCore; bottom: Color; marks: Record<string, Mark>; selected: string | null; lastTo?: string | null; onCell: (r: number, c: number) => void;
}) {
  const flip = bottom === 'w';
  const m = (n: number) => (flip ? 8 - n : n); // 盤の座標 ⇔ 表示の座標（自分自身の逆写像）
  const sealed = new Set(core.effects.filter((e) => e.type === 'seal').map((e) => e.data.pieceId as number));
  const walls = core.effects.filter((e) => e.type === 'wall');
  const prints = new Set(core.effects.filter((e) => e.type === 'footprint').flatMap((e) => (e.data.squares as Square[]).map((s) => key(s.r, s.c))));
  const cells = [];
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++) {
      const r = m(i), c = m(j), k = key(r, c);
      const p = core.shogi.board[r][c];
      cells.push(
        <div key={k} className={`cell ${marks[k] ? `mark-${marks[k]}` : ''} ${lastTo === k ? 'mark-last' : ''}`} onClick={() => onCell(r, c)}>
          {prints.has(k) && (
            <svg className="print" viewBox="0 0 24 24"><path d="M5 3c0 7 1 13 4 18h6c3-5 4-11 4-18-3 2-5 2-7 2s-5 0-7-2z" /></svg>
          )}
          {p && <PieceView piece={p} bottom={bottom} sealed={p.id !== undefined && sealed.has(p.id)} selected={selected === k} moved={lastTo === k} />}
          {marks[k] && <i className="dot" />}
        </div>,
      );
    }
  return (
    <div className="board-wrap">
    <div className="board">
      <div className="grid">{cells}</div>
      <i className="orn" />
      {walls.map((w) => {
        const a = w.data.a as Square, b = w.data.b as Square;
        const ar = m(a.r), ac = m(a.c), br = m(b.r), bc = m(b.c);
        const vertical = ar === br; // 左右に隣り合う2マスの間 → 縦の壁
        const style = vertical
          ? { left: `${(Math.max(ac, bc) * 100) / 9}%`, top: `${(ar * 100) / 9}%`, height: `${100 / 9}%`, width: '1.6cqw' }
          : { top: `${(Math.max(ar, br) * 100) / 9}%`, left: `${(ac * 100) / 9}%`, width: `${100 / 9}%`, height: '1.6cqw' };
        return <i key={w.id} className={`wall ${vertical ? 'v' : 'h'}`} style={style} />;
      })}
    </div>
    </div>
  );
}

const ORDER: HandKind[] = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];

export function HandView({ core, owner, title, selected, onPick, enabled }: {
  core: GameCore; owner: Color; title: string; selected: HandKind | null; onPick: (k: HandKind) => void; enabled: boolean;
}) {
  const hand = core.shogi.hands[owner];
  const items = ORDER.filter((k) => hand[k] > 0);
  return (
    <div className={`hand ${owner}`}>
      <span className="hand-label">{title}の持ち駒</span>
      {items.length === 0 && <span className="none">なし</span>}
      {items.map((k) => (
        <button key={k} disabled={!enabled} className={`hp ${selected === k ? 'selected' : ''}`} onClick={() => onPick(k)}>
          <span>{kindLabel(k)}</span>{hand[k] > 1 && <b>{hand[k]}</b>}
        </button>
      ))}
    </div>
  );
}

export function Gauge({ value, label }: { value: number; label: string }) {
  return (
    <div className="gauge" aria-label={`${label}ゲージ ${value}`}>
      <span className="g-label">{label}</span>
      {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= value ? 'on' : ''} />)}
      <b>{value}/5</b>
    </div>
  );
}
