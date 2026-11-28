// ガチャ演出: 開始（歯車の回転・光の収束）→ 登場（レア度で変わる）。最高レア度に合わせて1回だけ再生する。
import type { FxEngine } from './engine.ts';
import type { Rarity } from '../skins.ts';

export const RARITY_FX: Record<Rarity, { color: string; color2: string; label: string }> = {
  N: { color: '#e8eef6', color2: '#ffffff', label: 'N' },
  R: { color: '#5fb0ff', color2: '#cfe8ff', label: 'R' },
  SR: { color: '#c58bff', color2: '#f0dcff', label: 'SR' },
  SSR: { color: '#ffd54f', color2: '#fff3c4', label: 'SSR' },
};

/** 演出の長さ(ms)を返す。登場の瞬間(revealAt)に名前バナーを出す */
export function gachaScript(best: Rarity, e: FxEngine, W: number, H: number): { dur: number; revealAt: number } {
  const { color, color2 } = RARITY_FX[best];
  const cx = W / 2, cy = H * 0.42, R = Math.min(W, H);
  const reveal = 800;
  // 開始: 歯車（魔法陣）が回り、光が中心に集まる
  e.rune(cx, cy, { r: R * 0.34, dur: 1000, color: '#d9b45a', spin: 1.4, sides: 6 });
  e.glow(cx, cy, { r: R * 0.3, dur: 900, color, pulse: true });
  for (let i = 0; i < 3; i++) e.ring(cx, cy, { r0: R * 0.6, r1: R * 0.05, dur: 520, color, width: 3, delay: i * 200 });
  e.stream(cx - R * 0.45, cy, cx, cy, { n: 16, dur: 600, color: color2, size: 3 });
  e.stream(cx + R * 0.45, cy, cx, cy, { n: 16, dur: 600, color: color2, size: 3 });
  // 登場: レア度が高いほど派手になる
  const ring = (n: number, r: number) => { for (let i = 0; i < n; i++) e.ring(cx, cy, { r0: R * 0.04, r1: R * (r + i * 0.08), dur: 700, color: i % 2 ? color2 : color, width: 5, delay: reveal + i * 110 }); };
  switch (best) {
    case 'N':
      e.burst(cx, cy, { n: 44, color, speed: 230, life: 700, size: 3, delay: reveal }); ring(1, 0.3); e.flash('#ffffff', 300, 0.22, reveal);
      return { dur: 1500, revealAt: reveal };
    case 'R':
      e.burst(cx, cy, { n: 70, color, speed: 280, life: 850, size: 3.4, delay: reveal }); ring(2, 0.34); e.flash(color, 400, 0.32, reveal);
      return { dur: 1700, revealAt: reveal };
    case 'SR':
      e.rune(cx, cy, { r: R * 0.5, dur: 1100, color, spin: -1.6, sides: 8, delay: reveal });
      e.burst(cx, cy, { n: 110, color, speed: 330, life: 1000, size: 3.6, delay: reveal });
      e.burst(cx, cy, { n: 50, color: color2, speed: 180, life: 1100, size: 2.6, a0: -Math.PI, a1: 0, gravity: 40, delay: reveal });
      ring(3, 0.38); e.flash(color, 460, 0.45, reveal); e.shake(4, 300, reveal);
      return { dur: 2000, revealAt: reveal };
    case 'SSR': {
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; e.beam(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, { dur: 800, width: 5, color, core: '#ffffff', delay: reveal + 50 }); }
      e.rune(cx, cy, { r: R * 0.55, dur: 1500, color, spin: 2, sides: 12, delay: reveal });
      e.rune(cx, cy, { r: R * 0.4, dur: 1500, color: '#ffffff', spin: -2, sides: 6, delay: reveal + 100 });
      e.burst(cx, cy, { n: 150, color, speed: 380, life: 1200, size: 4, delay: reveal });
      e.burst(cx, cy, { n: 80, color: '#ffffff', speed: 240, life: 1300, size: 2.8, a0: -Math.PI, a1: 0, gravity: 50, delay: reveal + 80 });
      ring(4, 0.42); e.flash('#ffffff', 700, 0.9, reveal); e.flash(color, 900, 0.5, reveal + 120); e.shake(10, 500, reveal);
      return { dur: 2700, revealAt: reveal };
    }
  }
}
