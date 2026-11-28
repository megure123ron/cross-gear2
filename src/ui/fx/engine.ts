// 演出用の軽量エンジン（Canvas2D・外部ライブラリなし）。
// 画面の見た目だけを担当し、ゲームの状態には一切触れない。将来 PixiJS に差し替える場合も、この公開メソッドを保てば skills.ts はそのまま使える。
export type Quality = 'low' | 'mid' | 'high';

interface Particle { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: string; glow: boolean; shrink: boolean }
interface Actor { t0: number; dur: number; draw: (c: CanvasRenderingContext2D, p: number, t: number) => void }
export interface BurstOpts { n: number; color: string; speed?: number; life?: number; size?: number; a0?: number; a1?: number; gravity?: number; glow?: boolean; delay?: number }

const CAP: Record<Quality, number> = { low: 90, mid: 220, high: 360 };
const easeOut = (p: number) => 1 - (1 - p) ** 3;

export class FxEngine {
  readonly w: number;
  readonly h: number;
  private ctx: CanvasRenderingContext2D;
  private parts: Particle[] = [];
  private actors: Actor[] = [];
  private queue: { t: number; fn: () => void }[] = [];
  private t = 0;
  private last = 0;
  private raf = 0;
  private shakeAmp = 0;
  private shakeEnd = 0;
  private shakeEl: HTMLElement | null;
  private end = Infinity;
  private onEnd: (() => void) | null = null;
  private frames: number[] = [];
  cap: number;

  constructor(private canvas: HTMLCanvasElement, public quality: Quality) {
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1.25 : 2);
    this.w = window.innerWidth; this.h = window.innerHeight;
    canvas.width = Math.round(this.w * dpr); canvas.height = Math.round(this.h * dpr);
    canvas.style.width = `${this.w}px`; canvas.style.height = `${this.h}px`;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('canvas unavailable');
    c.scale(dpr, dpr); this.ctx = c; this.cap = CAP[quality];
    this.shakeEl = document.querySelector<HTMLElement>('.app.game');
  }

  /** ms 後に fn を実行する（演出のタイムライン用） */
  at(ms: number, fn: () => void): void { this.queue.push({ t: ms, fn }); }
  /** 演出全体の長さ。この時間で終了して onEnd を呼ぶ */
  finishAt(ms: number, onEnd: () => void): void { this.end = ms; this.onEnd = onEnd; }

  burst(x: number, y: number, o: BurstOpts): void {
    const go = () => {
      const n = Math.min(o.n, Math.max(0, this.cap - this.parts.length));
      for (let i = 0; i < n; i++) {
        const a = (o.a0 ?? 0) + Math.random() * ((o.a1 ?? Math.PI * 2) - (o.a0 ?? 0));
        const sp = (o.speed ?? 160) * (0.35 + Math.random() * 0.65);
        const life = (o.life ?? 600) * (0.6 + Math.random() * 0.4);
        this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.gravity ?? 0, life, max: life, size: (o.size ?? 3) * (0.6 + Math.random() * 0.8), color: o.color, glow: o.glow ?? true, shrink: true });
      }
    };
    o.delay ? this.at(o.delay, go) : go();
  }
  /** (x1,y1)→(x2,y2) に沿って粒子を流す */
  stream(x1: number, y1: number, x2: number, y2: number, o: { n: number; dur: number; color: string; size?: number; delay?: number }): void {
    for (let i = 0; i < o.n; i++) {
      this.at((o.delay ?? 0) + (o.dur * i) / o.n, () => {
        if (this.parts.length >= this.cap) return;
        const p = i / o.n, x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p;
        this.parts.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, g: 0, life: 380, max: 380, size: (o.size ?? 3) * (0.6 + Math.random()), color: o.color, glow: true, shrink: true });
      });
    }
  }

  /** 任意の描画（skills.ts から使う） */
  custom(delay: number, dur: number, draw: (c: CanvasRenderingContext2D, p: number, t: number) => void): void { this.actor(delay, dur, draw); }
  private actor(delay: number, dur: number, draw: Actor['draw']): void {
    const add = () => this.actors.push({ t0: this.t, dur, draw });
    delay ? this.at(delay, add) : add();
  }
  ring(x: number, y: number, o: { r0: number; r1: number; dur: number; color: string; width?: number; delay?: number }): void {
    this.actor(o.delay ?? 0, o.dur, (c, p) => {
      c.globalAlpha = 1 - p; c.strokeStyle = o.color; c.lineWidth = (o.width ?? 4) * (1 - p * 0.7);
      c.beginPath(); c.arc(x, y, o.r0 + (o.r1 - o.r0) * easeOut(p), 0, Math.PI * 2); c.stroke();
    });
  }
  glow(x: number, y: number, o: { r: number; dur: number; color: string; delay?: number; pulse?: boolean }): void {
    this.actor(o.delay ?? 0, o.dur, (c, p) => {
      const k = o.pulse ? 0.6 + 0.4 * Math.sin(p * 18) : 1, a = Math.sin(Math.PI * p) * k;
      const g = c.createRadialGradient(x, y, 0, x, y, o.r);
      g.addColorStop(0, o.color); g.addColorStop(1, 'transparent');
      c.globalAlpha = Math.max(0, a); c.fillStyle = g; c.beginPath(); c.arc(x, y, o.r, 0, Math.PI * 2); c.fill();
    });
  }
  beam(x1: number, y1: number, x2: number, y2: number, o: { dur: number; width: number; color: string; delay?: number; core?: string }): void {
    this.actor(o.delay ?? 0, o.dur, (c, p) => {
      const reach = easeOut(Math.min(1, p * 2)), fade = p < 0.5 ? 1 : 1 - (p - 0.5) * 2;
      const ex = x1 + (x2 - x1) * reach, ey = y1 + (y2 - y1) * reach;
      c.globalAlpha = fade; c.lineCap = 'round';
      c.strokeStyle = o.color; c.lineWidth = o.width * 2.2; c.globalAlpha = fade * 0.35; c.beginPath(); c.moveTo(x1, y1); c.lineTo(ex, ey); c.stroke();
      c.strokeStyle = o.core ?? '#fff'; c.lineWidth = o.width * 0.8; c.globalAlpha = fade; c.beginPath(); c.moveTo(x1, y1); c.lineTo(ex, ey); c.stroke();
    });
  }
  /** いなずま状のギザギザ線 */
  bolt(x1: number, y1: number, x2: number, y2: number, o: { dur: number; color: string; delay?: number; width?: number }): void {
    const pts: [number, number][] = [[x1, y1]];
    const n = 9;
    for (let i = 1; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n + (Math.random() - 0.5) * 36, y1 + ((y2 - y1) * i) / n + (Math.random() - 0.5) * 36]);
    pts.push([x2, y2]);
    this.actor(o.delay ?? 0, o.dur, (c, p) => {
      c.globalAlpha = (1 - p) * (0.6 + 0.4 * Math.random()); c.lineJoin = 'round';
      for (const [w, col] of [[(o.width ?? 4) * 2.5, o.color], [(o.width ?? 4) * 0.8, '#fff']] as const) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      }
    });
  }
  /** 魔法陣・紋章 */
  rune(x: number, y: number, o: { r: number; dur: number; color: string; spin?: number; delay?: number; sides?: number }): void {
    this.actor(o.delay ?? 0, o.dur, (c, p, t) => {
      const a = Math.sin(Math.PI * Math.min(1, p * 1.15)), r = o.r * (0.55 + 0.45 * easeOut(Math.min(1, p * 2.2))), s = (o.spin ?? 1) * t / 600;
      c.globalAlpha = Math.max(0, a); c.strokeStyle = o.color; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(x, y, r * 0.82, 0, Math.PI * 2); c.stroke();
      const n = o.sides ?? 6;
      for (const k of [0, 1]) {
        c.beginPath();
        for (let i = 0; i <= n; i++) { const ang = s * (k ? -1 : 1) + (i * 2 * Math.PI) / n + k * Math.PI / n; const px = x + Math.cos(ang) * r * 0.82, py = y + Math.sin(ang) * r * 0.82; i ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.stroke();
      }
      for (let i = 0; i < 24; i++) { const ang = -s * 0.5 + (i * Math.PI) / 12; c.beginPath(); c.moveTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r); c.lineTo(x + Math.cos(ang) * r * 1.08, y + Math.sin(ang) * r * 1.08); c.stroke(); }
    });
  }
  flash(color: string, dur: number, alpha = 0.6, delay = 0): void {
    this.actor(delay, dur, (c, p) => { c.globalAlpha = alpha * (1 - p) ** 2; c.fillStyle = color; c.fillRect(0, 0, this.w, this.h); });
  }
  shake(amp: number, dur: number, delay = 0): void {
    this.at(delay, () => { this.shakeAmp = this.quality === 'low' ? amp * 0.5 : amp; this.shakeEnd = this.t + dur; });
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(50, now - this.last); this.last = now; this.t += dt; this.frames.push(dt);
      this.step(dt); this.draw();
      if (this.t >= this.end) { this.stop(); this.onEnd?.(); return; }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void {
    cancelAnimationFrame(this.raf);
    if (this.shakeEl) this.shakeEl.style.transform = '';
  }
  /** 直近のフレームの平均時間（ms）。重い端末では呼び出し側が品質を下げる */
  avgFrameMs(): number { const f = this.frames.slice(-20); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; }

  private step(dt: number): void {
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].t <= this.t) { const { fn } = this.queue[i]; this.queue.splice(i, 1); fn(); }
    const s = dt / 1000;
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; p.vx *= 0.985; }
    this.parts = this.parts.filter((p) => p.life > 0);
    this.actors = this.actors.filter((a) => this.t - a.t0 < a.dur);
    if (this.shakeEl) {
      if (this.t < this.shakeEnd) { const k = (this.shakeEnd - this.t) / 300; this.shakeEl.style.transform = `translate(${(Math.random() - 0.5) * this.shakeAmp * Math.min(1, k)}px, ${(Math.random() - 0.5) * this.shakeAmp * Math.min(1, k)}px)`; }
      else this.shakeEl.style.transform = '';
    }
    // 重い端末では粒子の上限を自動で下げる
    if (this.frames.length > 12 && this.avgFrameMs() > 28 && this.cap > 60) this.cap = Math.floor(this.cap * 0.8);
  }
  private draw(): void {
    const c = this.ctx;
    c.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = 'lighter';
    for (const a of this.actors) { c.save(); a.draw(c, (this.t - a.t0) / a.dur, this.t - a.t0); c.restore(); }
    for (const p of this.parts) {
      const k = p.life / p.max;
      c.globalAlpha = Math.min(1, k * 1.4); c.fillStyle = p.color;
      const r = p.size * (p.shrink ? 0.4 + k * 0.6 : 1);
      if (p.glow && this.quality !== 'low') { c.globalAlpha *= 0.35; c.beginPath(); c.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); c.fill(); c.globalAlpha = Math.min(1, k * 1.4); }
      c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
}
