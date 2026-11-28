import { useEffect, useState } from 'react';
import { ABILITIES } from '../engine/game/index.ts';
import type { Color } from '../engine/shogi/index.ts';
import type { FxInfo } from './fx/context.ts';
import { FX_KIND, FX_MS } from './labels.ts';
import type { FxKind } from './labels.ts';

export interface FxEvent {
  abilityId: string; owner: Color;
  /** どのマスで何が起きるか（新しい演出が使う。なければ画面中央の汎用表示） */
  info?: FxInfo;
  /** 画面の下に置いている手番（盤の向き） */
  bottom?: Color;
}

/** 能力の演出。再生中は全画面で入力を止め、タップかボタンでスキップできる。 */
export function Fx({ events, onDone }: { events: FxEvent[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const ev = events[i];
  const kind: FxKind = FX_KIND[ev.abilityId] ?? 'generic';
  const name = ABILITIES.find((a) => a.id === ev.abilityId)?.name ?? '';

  useEffect(() => {
    const t = setTimeout(() => (i + 1 < events.length ? setI(i + 1) : onDone()), FX_MS[kind]);
    return () => clearTimeout(t);
  }, [i]);

  return (
    <div className={`fx fx-${kind}`} onClick={onDone} role="presentation">
      <div className="fx-flash" />
      {kind === 'rush' && (<><div className="emblem" /><div className="ghost g1">玉</div><div className="ghost g2">玉</div><div className="ghost g3">玉</div></>)}
      {kind === 'diag' && [0, 1, 2, 3, 4, 5, 6].map((n) => <i key={n} className="streak" style={{ left: `${n * 16 - 10}%`, animationDelay: `${n * 70}ms` }} />)}
      {kind === 'wall' && [0, 1, 2, 3, 4].map((n) => <i key={n} className="plate" style={{ left: `${n * 20}%`, animationDelay: `${n * 90}ms` }} />)}
      {kind === 'trail' && [[12, 70], [28, 52], [20, 34], [44, 40], [58, 24], [70, 44], [82, 28], [64, 66]].map(([x, y], n) => (
        <svg key={n} className="hoof" viewBox="0 0 24 24" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${n * 140}ms` }}>
          <path d="M5 3c0 7 1 13 4 18h6c3-5 4-11 4-18-3 2-5 2-7 2s-5 0-7-2z" />
        </svg>
      ))}
      {kind === 'dragon' && (<><div className="beam" /><div className="dragon">龍</div></>)}
      {kind === 'fusion' && (<><div className="swirl" /><div className="orb a">馬</div><div className="orb b">龍</div><div className="merged">馬龍</div></>)}
      <div className="fx-title">
        <small>{ev.owner === 'b' ? 'YOU' : 'CPU'}</small>
        {name}
      </div>
      <button className="skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>スキップ</button>
    </div>
  );
}
