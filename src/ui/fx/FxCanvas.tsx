import { useEffect, useRef, useState } from 'react';
import { ABILITIES } from '../../engine/game/index.ts';
import type { Color, Square } from '../../engine/shogi/index.ts';
import { Fx } from '../Fx.tsx';
import type { FxEvent } from '../Fx.tsx';
import { FxEngine } from './engine.ts';
import type { Quality } from './engine.ts';
import { autoQuality, fxModeLabel, nextFxMode } from './quality.ts';
import type { FxMode } from './quality.ts';
import { GENERIC, SKILLS } from './skills.ts';
import type { FxCtx, Pt } from './skills.ts';

export { autoQuality, fxModeLabel, nextFxMode };
export type { FxMode };

/** 盤のマスの画面上の中心。実際のマス要素の位置を使うので、盤の傾きや反転にも合う。盤がない画面では仮の格子を使う */
function cellPt(bottom: Color, sq: Square, W: number, H: number): Pt & { s: number } {
  const i = bottom === 'w' ? 8 - sq.r : sq.r, j = bottom === 'w' ? 8 - sq.c : sq.c;
  const el = document.querySelectorAll('.board .grid .cell')[i * 9 + j];
  if (el) { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: b.width }; }
  const s = Math.min(W, H) / 11;
  return { x: W / 2 + (j - 4) * s, y: H / 2 + (i - 4) * s, s };
}

function makeCtx(ev: FxEvent): FxCtx {
  const W = window.innerWidth, H = window.innerHeight, bottom = ev.bottom ?? 'b';
  const pt = (sq: Square) => cellPt(bottom, sq, W, H);
  const info = ev.info;
  const user = info?.userSq ? pt(info.userSq) : undefined;
  const cell = user?.s ?? cellPt(bottom, { r: 4, c: 4 }, W, H).s;
  const row = info?.row;
  return {
    user, targets: (info?.targets ?? []).map(pt), cell, W, H, fwd: ev.owner === bottom ? -1 : 1,
    center: cellPt(bottom, { r: 4, c: 4 }, W, H),
    edge: info?.edge ? [pt(info.edge[0]), pt(info.edge[1])] : undefined,
    rowA: row !== undefined ? { x: 0, y: pt({ r: row, c: 4 }).y } : undefined,
    rowB: row !== undefined ? { x: W, y: pt({ r: row, c: 4 }).y } : undefined,
  };
}

/** 能力の演出を再生する。再生中は全画面で入力を止め、タップかボタンでスキップできる。canvas が使えないときは従来のCSS演出に切り替える。 */
export function FxPlayer({ events, onDone, mode, quality }: { events: FxEvent[]; onDone: () => void; mode: FxMode; quality?: Quality }) {
  const [i, setI] = useState(0);
  const [failed, setFailed] = useState(false);
  const [banner, setBanner] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(false);
  const finish = () => { if (doneRef.current) return; doneRef.current = true; onDone(); };
  const ev = events[i];
  const name = ABILITIES.find((a) => a.id === ev.abilityId)?.name ?? '';

  useEffect(() => {
    setBanner(false);
    const next = () => { if (i + 1 < events.length) setI(i + 1); else finish(); };
    if (mode === 'lite') { setBanner(true); const t = setTimeout(next, 650); return () => clearTimeout(t); }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let eng: FxEngine;
    try { eng = new FxEngine(canvas, quality ?? autoQuality()); } catch { setFailed(true); return; }
    const dur = (SKILLS[ev.abilityId] ?? GENERIC)(makeCtx(ev), eng);
    eng.at(Math.max(0, dur - 650), () => setBanner(true));
    eng.finishAt(dur, next);
    eng.start();
    return () => eng.stop();
  }, [i]);

  if (failed) return <Fx events={events} onDone={onDone} />;
  return (
    <div className="fx2" onClick={finish} role="presentation">
      {mode === 'full' && <canvas ref={canvasRef} />}
      {banner && <div className="fx-title"><small>{ev.owner === (ev.bottom ?? 'b') ? 'YOU' : 'OPPONENT'}</small>{name}</div>}
      <button className="skip" onClick={(e) => { e.stopPropagation(); finish(); }}>スキップ</button>
    </div>
  );
}
