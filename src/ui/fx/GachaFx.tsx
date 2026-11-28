import { useEffect, useRef, useState } from 'react';
import type { Rarity } from '../skins.ts';
import { FxEngine } from './engine.ts';
import type { Quality } from './engine.ts';
import { autoQuality } from './quality.ts';
import type { FxMode } from './quality.ts';
import { RARITY_FX, gachaScript } from './gacha.ts';
import { playGachaSe, playSe } from '../audio.ts';

/** ガチャを引いたときの演出。最高レア度に合わせて再生し、終わったら onDone。タップ・ボタンでスキップできる。 */
export function GachaFx({ best, mode, quality, onDone }: { best: Rarity; mode: FxMode; quality?: Quality; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [banner, setBanner] = useState(false);
  const doneRef = useRef(false);
  const finish = () => { if (doneRef.current) return; doneRef.current = true; onDone(); };
  const f = RARITY_FX[best];

  useEffect(() => {
    playSe('gacha_spin');
    if (mode !== 'full') { setBanner(true); playGachaSe(best); const t = setTimeout(finish, 600); return () => clearTimeout(t); }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let eng: FxEngine;
    try { eng = new FxEngine(canvas, quality ?? autoQuality()); } catch { finish(); return; }
    const { dur, revealAt } = gachaScript(best, eng, window.innerWidth, window.innerHeight);
    eng.at(revealAt, () => { setBanner(true); playGachaSe(best); });
    eng.finishAt(dur, finish);
    eng.start();
    return () => eng.stop();
  }, []);

  return (
    <div className="fx2 gfx" onClick={finish} role="presentation">
      {mode === 'full' && <canvas ref={canvasRef} />}
      {banner && <div className={`gacha-banner r-${best}`} style={{ color: f.color, textShadow: `0 0 18px ${f.color}, 0 0 40px ${f.color}` }}>{f.label}</div>}
      <button className="skip" onClick={(e) => { e.stopPropagation(); finish(); }}>スキップ</button>
    </div>
  );
}
