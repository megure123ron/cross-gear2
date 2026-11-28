// 能力ごとの専用演出。発動の予兆 → エネルギー集中 → メイン → 盤面への効果 → （名前の表示は FxCanvas）の順で組み立てる。
// 各関数は演出全体の長さ(ms)を返す。通常は1.6秒以内、特別な能力は最大3秒。
import type { FxEngine } from './engine.ts';

export interface Pt { x: number; y: number }
export interface FxCtx {
  user?: Pt; targets: Pt[]; edge?: [Pt, Pt]; rowA?: Pt; rowB?: Pt;
  cell: number; fwd: 1 | -1; W: number; H: number; center: Pt;
}
export type Skill = (c: FxCtx, e: FxEngine) => number;

const GOLD = '#ffd86b', GOLD2 = '#fff1b8', ICE = '#8fe8ff', BOLT = '#f5e342', VIOLET = '#b88af0', SILVER = '#e6ebf2', CYAN = '#6fe3ff', FLAME = '#ff6a33', FLAME2 = '#ffd080';
const off = (p: Pt, dx: number, dy: number): Pt => ({ x: p.x + dx, y: p.y + dy });

/** 予兆＋集中: 駒が光り、リングが収束する */
function intro(c: FxCtx, e: FxEngine, p: Pt, color: string, r = 1.7): void {
  e.glow(p.x, p.y, { r: c.cell * r, dur: 520, color, pulse: true });
  e.ring(p.x, p.y, { r0: c.cell * (r + 0.8), r1: c.cell * 0.25, dur: 380, color, width: 3 });
  e.ring(p.x, p.y, { r0: c.cell * (r + 1.6), r1: c.cell * 0.3, dur: 460, color, width: 2, delay: 90 });
  e.burst(p.x, p.y, { n: 14, color, speed: 70, life: 420, size: 2.4 });
}
const user = (c: FxCtx): Pt => c.user ?? c.center;
const first = (c: FxCtx): Pt => c.targets[0] ?? off(user(c), c.cell, -c.cell * c.fwd * -1);

const simple = (color: string, color2: string, ms = 1250): Skill => (c, e) => {
  const u = user(c); intro(c, e, u, color);
  e.burst(u.x, u.y, { n: 36, color: color2, speed: 220, life: 700, size: 3.4, delay: 450 });
  e.ring(u.x, u.y, { r0: c.cell * 0.4, r1: c.cell * 2.6, dur: 600, color, width: 5, delay: 450 });
  return ms;
};

const dash = (dir: 'fwd' | 'side', color: string, color2: string, reach: number, ms: number): Skill => (c, e) => {
  const u = user(c); intro(c, e, u, color);
  const ends: Pt[] = dir === 'fwd' ? [off(u, 0, c.fwd * c.cell * reach)] : [off(u, -c.cell * reach, 0), off(u, c.cell * reach, 0)];
  for (const t of ends) {
    e.beam(u.x, u.y, t.x, t.y, { dur: 520, width: c.cell * 0.22, color, core: color2, delay: 420 });
    e.stream(u.x, u.y, t.x, t.y, { n: 18, dur: 420, color: color2, delay: 440 });
    e.ring(t.x, t.y, { r0: c.cell * 0.2, r1: c.cell * 1.4, dur: 480, color, delay: 800 });
    e.burst(t.x, t.y, { n: 18, color: color2, speed: 160, life: 500, size: 3, delay: 820 });
  }
  return ms;
};

const jump = (plus: boolean): Skill => (c, e) => {
  const u = user(c), col = plus ? GOLD : ICE, col2 = plus ? GOLD2 : '#ffffff';
  intro(c, e, u, col);
  if (plus) e.rune(u.x, u.y, { r: c.cell * 2.2, dur: 900, color: GOLD, delay: 150 });
  const j1 = off(u, c.cell, c.fwd * c.cell * 2), j2 = off(j1, -c.cell, c.fwd * c.cell * 2);
  for (const [a, b, d] of [[u, j1, 420], [j1, j2, 760]] as [Pt, Pt, number][]) {
    e.stream(a.x, a.y, b.x, b.y, { n: 16, dur: 300, color: col2, size: 3.4, delay: d });
    e.burst(b.x, b.y, { n: 22, color: col, speed: 170, life: 520, size: 3, delay: d + 300 });
    e.ring(b.x, b.y, { r0: c.cell * 0.2, r1: c.cell * 1.3, dur: 460, color: col, delay: d + 300 });
  }
  if (plus) { const k = off(u, -c.cell, -c.fwd * c.cell * 2); e.stream(u.x, u.y, k.x, k.y, { n: 14, dur: 300, color: GOLD2, delay: 500 }); e.bolt(u.x, u.y, j1.x, j1.y, { dur: 320, color: BOLT, delay: 430, width: 2.4 }); }
  return plus ? 1700 : 1500;
};

export const SKILLS: Record<string, Skill> = {
  release: (c, e) => {
    const u = user(c); intro(c, e, u, GOLD2, 1.3);
    e.burst(u.x, u.y, { n: 40, color: GOLD2, speed: 190, life: 800, size: 3, a0: -Math.PI * 0.95, a1: -Math.PI * 0.05, gravity: 70, delay: 420 });
    e.ring(u.x, u.y, { r0: c.cell * 0.3, r1: c.cell * 2.2, dur: 600, color: GOLD, delay: 420 });
    return 1200;
  },
  double_step: dash('fwd', GOLD, GOLD2, 2, 1300),
  side_shift: (c, e) => {
    const ms = dash('side', ICE, '#ffffff', 1, 1300)(c, e);
    const u = user(c);
    e.burst(u.x, u.y, { n: 18, color: ICE, speed: 90, life: 600, size: 2.5, delay: 440 });
    return ms;
  },
  side_shift_plus: (c, e) => {
    const ms = dash('side', GOLD, GOLD2, 2, 1450)(c, e);
    const u = user(c);
    for (const dx of [-1, 1]) e.bolt(u.x, u.y, u.x + dx * c.cell * 2, u.y, { dur: 380, color: BOLT, delay: 440, width: 2.5 });
    return ms;
  },
  double_jump: jump(false),
  double_jump_plus: jump(true),
  freestyle: (c, e) => {
    const u = user(c); intro(c, e, u, SILVER);
    e.ring(u.x, u.y, { r0: c.cell * 0.3, r1: c.cell * 2.4, dur: 520, color: SILVER, width: 5, delay: 420 });
    e.ring(u.x, u.y, { r0: c.cell * 0.3, r1: c.cell * 2.9, dur: 620, color: GOLD, width: 5, delay: 600 });
    e.burst(u.x, u.y, { n: 40, color: GOLD2, speed: 210, life: 700, size: 3.2, delay: 600 });
    return 1400;
  },
  formation: (c, e) => {
    const u = user(c), t = first(c); intro(c, e, u, GOLD);
    e.beam(u.x, u.y, t.x, t.y, { dur: 600, width: c.cell * 0.2, color: GOLD, core: GOLD2, delay: 420 });
    e.stream(u.x, u.y, t.x, t.y, { n: 22, dur: 520, color: GOLD2, delay: 440 });
    e.glow(t.x, t.y, { r: c.cell * 1.6, dur: 600, color: GOLD, delay: 800 });
    e.ring(t.x, t.y, { r0: c.cell * 0.2, r1: c.cell * 1.8, dur: 500, color: GOLD, delay: 850 });
    e.burst(t.x, t.y, { n: 26, color: GOLD2, speed: 150, life: 600, size: 3, delay: 850 });
    return 1500;
  },
  position_change: (c, e) => {
    const u = user(c), t = first(c); intro(c, e, u, VIOLET, 1.4); e.glow(t.x, t.y, { r: c.cell * 1.4, dur: 520, color: VIOLET });
    e.stream(u.x, u.y, t.x, t.y, { n: 24, dur: 420, color: '#ffffff', size: 3.6, delay: 420 });
    e.stream(t.x, t.y, u.x, u.y, { n: 24, dur: 420, color: VIOLET, size: 3.6, delay: 420 });
    const m = off(u, (t.x - u.x) / 2, (t.y - u.y) / 2);
    e.flash(VIOLET, 420, 0.35, 760); e.ring(m.x, m.y, { r0: c.cell * 0.3, r1: c.cell * 2.2, dur: 520, color: '#ffffff', delay: 780 });
    for (const p of [u, t]) e.burst(p.x, p.y, { n: 18, color: VIOLET, speed: 150, life: 520, size: 3, delay: 800 });
    return 1500;
  },
  cross_move: (c, e) => {
    const u = user(c); intro(c, e, u, ICE);
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const t = off(u, dx * c.cell * 2.3, dy * c.cell * 2.3);
      e.beam(u.x, u.y, t.x, t.y, { dur: 520, width: c.cell * 0.2, color: ICE, core: '#ffffff', delay: 420 });
      e.stream(u.x, u.y, t.x, t.y, { n: 12, dur: 380, color: '#ffffff', delay: 430 });
    }
    e.flash(ICE, 320, 0.28, 450);
    e.burst(u.x, u.y, { n: 28, color: '#ffffff', speed: 140, life: 620, size: 2.6, delay: 450 });
    e.ring(u.x, u.y, { r0: c.cell * 0.3, r1: c.cell * 3, dur: 640, color: ICE, width: 5, delay: 450 });
    e.shake(4, 260, 480);
    return 1400;
  },
  royal_rush: (c, e) => {
    const u = user(c); intro(c, e, u, GOLD, 2);
    e.rune(u.x, u.y, { r: c.cell * 3.4, dur: 1700, color: GOLD, spin: 1.2, delay: 200, sides: 8 });
    const t = c.targets[0];
    if (t) {
      e.burst(t.x, t.y, { n: 36, color: '#ff6a4a', speed: 200, life: 700, size: 3, delay: 500 });
      e.beam(t.x, t.y, u.x, u.y, { dur: 600, width: c.cell * 0.2, color: '#ff8a5a', core: GOLD2, delay: 600 });
      e.stream(t.x, t.y, u.x, u.y, { n: 24, dur: 500, color: GOLD2, delay: 620 });
    }
    e.flash(GOLD, 520, 0.5, 1300);
    for (let i = 0; i < 3; i++) e.ring(u.x, u.y, { r0: c.cell * 0.4, r1: c.cell * (3 + i), dur: 650, color: GOLD, width: 5, delay: 1250 + i * 120 });
    e.burst(u.x, u.y, { n: 40, color: FLAME, speed: 170, life: 950, size: 3.8, a0: -Math.PI, a1: 0, gravity: -90, delay: 1200 });
    e.burst(u.x, u.y, { n: 70, color: FLAME2, speed: 300, life: 900, size: 3.6, delay: 1250 });
    e.shake(8, 380, 1250);
    return 2500;
  },
  royal_command: (c, e) => {
    const u = user(c); intro(c, e, u, GOLD, 2);
    e.rune(u.x, u.y, { r: c.cell * 3, dur: 1700, color: GOLD, spin: -1, delay: 200, sides: 5 });
    for (const [i, dx] of [-1, 0, 1].entries()) {
      const t = off(u, dx * c.cell * 1.4, -c.cell * 3.2);
      e.beam(u.x, u.y, t.x, t.y, { dur: 600, width: c.cell * 0.2, color: GOLD, core: GOLD2, delay: 700 + i * 160 });
      e.ring(t.x, t.y, { r0: c.cell * 0.2, r1: c.cell * 1.6, dur: 500, color: GOLD, delay: 1000 + i * 160 });
      e.burst(t.x, t.y, { n: 22, color: GOLD2, speed: 190, life: 650, size: 3, delay: 1000 + i * 160 });
    }
    e.flash(GOLD, 480, 0.4, 1500); e.shake(6, 300, 1500);
    return 2400;
  },
  wall: (c, e) => {
    const [a, b] = c.edge ?? [off(c.center, -c.cell / 2, 0), off(c.center, c.cell / 2, 0)];
    const m = off(a, (b.x - a.x) / 2, (b.y - a.y) / 2);
    const vertical = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
    intro(c, e, user(c), SILVER, 1.4);
    e.burst(m.x, m.y + c.cell * 0.5, { n: 30, color: SILVER, speed: 180, life: 600, size: 3, a0: -Math.PI, a1: 0, gravity: 160, delay: 560 });
    e.custom(520, 900, (g, p) => {
      const rise = Math.min(1, p * 3), len = c.cell * 1.05, thick = c.cell * 0.24, h = len * rise;
      const x = m.x - (vertical ? thick / 2 : len / 2), y = m.y - (vertical ? len / 2 : thick / 2) + (vertical ? len - h : thick - h * 0.3);
      const grad = g.createLinearGradient(x, y, x + (vertical ? thick : len), y + (vertical ? h : thick));
      grad.addColorStop(0, '#6d7684'); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, '#6d7684');
      g.globalAlpha = 1 - Math.max(0, p - 0.7) / 0.3; g.fillStyle = grad;
      g.shadowColor = SILVER; g.shadowBlur = 18;
      g.fillRect(x, y, vertical ? thick : len, vertical ? h : thick);
    });
    e.ring(m.x, m.y, { r0: c.cell * 0.2, r1: c.cell * 2.6, dur: 600, color: SILVER, width: 5, delay: 800 });
    e.shake(8, 300, 800);
    return 1600;
  },
  shadow_clone: (c, e) => {
    const u = user(c), t = first(c); intro(c, e, u, VIOLET, 1.5);
    e.burst(t.x, t.y, { n: 54, color: '#7a5cc8', speed: 90, life: 900, size: 5, a0: -Math.PI, a1: 0, gravity: -30, delay: 420 });
    e.burst(t.x, t.y, { n: 30, color: CYAN, speed: 140, life: 700, size: 2.6, delay: 520 });
    e.glow(t.x, t.y, { r: c.cell * 1.6, dur: 800, color: CYAN, delay: 500 });
    e.ring(t.x, t.y, { r0: c.cell * 0.2, r1: c.cell * 1.9, dur: 560, color: CYAN, delay: 560 });
    return 1450;
  },
  horse_trail: (c, e) => {
    const u = user(c); intro(c, e, u, CYAN, 1.5);
    const pts = c.targets.length ? c.targets : [off(c.center, 0, -c.cell)];
    pts.forEach((p, i) => {
      const d = 520 + i * 105;
      e.glow(p.x, p.y, { r: c.cell * 1.1, dur: 520, color: CYAN, delay: d });
      e.ring(p.x, p.y, { r0: c.cell * 0.15, r1: c.cell * 1.1, dur: 420, color: CYAN, delay: d });
      e.burst(p.x, p.y, { n: 9, color: '#ffffff', speed: 90, life: 460, size: 2.4, delay: d });
    });
    e.shake(3, 200, 520);
    return Math.min(2300, 900 + pts.length * 105);
  },
  dragon_strike: (c, e) => {
    const u = user(c); intro(c, e, u, BOLT, 1.6);
    const a = c.rowA ?? off(c.center, -c.W / 2, 0), b = c.rowB ?? off(c.center, c.W / 2, 0);
    e.flash(BOLT, 380, 0.4, 600);
    e.beam(a.x, a.y, b.x, b.y, { dur: 700, width: c.cell * 0.55, color: BOLT, core: '#ffffff', delay: 620 });
    for (let i = 0; i < 4; i++) e.bolt(a.x, a.y, b.x, b.y, { dur: 420, color: BOLT, delay: 640 + i * 110, width: 3 });
    e.stream(a.x, a.y, b.x, b.y, { n: 40, dur: 600, color: '#ffffff', size: 3.4, delay: 640 });
    for (const [i, t] of c.targets.entries()) { e.ring(t.x, t.y, { r0: c.cell * 0.2, r1: c.cell * 1.4, dur: 480, color: BOLT, delay: 800 + i * 60 }); e.burst(t.x, t.y, { n: 16, color: BOLT, speed: 170, life: 520, size: 2.8, delay: 800 + i * 60 }); }
    e.shake(10, 420, 650);
    return 2000;
  },
  fusion: (c, e) => {
    const u = user(c), p = c.targets[0] ?? off(u, c.cell, 0), d = c.targets[1] ?? u;
    intro(c, e, u, SILVER, 1.5); intro(c, e, p, GOLD, 1.5);
    e.stream(u.x, u.y, d.x, d.y, { n: 30, dur: 900, color: SILVER, size: 3.6, delay: 600 });
    e.stream(p.x, p.y, d.x, d.y, { n: 30, dur: 900, color: GOLD, size: 3.6, delay: 600 });
    e.rune(d.x, d.y, { r: c.cell * 3, dur: 1300, color: GOLD2, spin: 2, delay: 1100, sides: 6 });
    e.glow(d.x, d.y, { r: c.cell * 2.2, dur: 1200, color: '#ffffff', delay: 1300 });
    e.flash('#ffffff', 600, 0.85, 2000);
    for (let i = 0; i < 3; i++) e.ring(d.x, d.y, { r0: c.cell * 0.3, r1: c.cell * (3 + i), dur: 800, color: i % 2 ? SILVER : GOLD, width: 6, delay: 2000 + i * 140 });
    e.burst(d.x, d.y, { n: 90, color: GOLD2, speed: 320, life: 1000, size: 3.6, delay: 2000 });
    e.shake(10, 460, 2000);
    return 3000;
  },
};

/** 専用演出がない能力用の汎用演出 */
export const GENERIC: Skill = simple(GOLD, GOLD2);
