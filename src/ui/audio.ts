/**
 * クロス棋ア サウンドエンジン（Web Audio API・外部音声ファイル不要）
 * - 和風・シリアス系（琴の撥弦・和太鼓・雅楽パッド）でメニューと対局のBGMを出し分ける
 * - BGM / SE の個別音量、曲スタイル手動切替、iOS Safari 自動アンロックに対応
 */
export type SoundMode = 'on' | 'se' | 'off';
export type BgmScene = 'none' | 'menu' | 'battle';
export type BgmStyle = 'auto' | 'japanese' | 'cyber' | 'lofi';
export type SeKind =
  | 'tap' | 'back' | 'pick' | 'place' | 'capture' | 'promote' | 'check'
  | 'gacha_spin' | 'win' | 'lose' | 'draw';

const KEY_MODE = 'cg.sound';
const KEY_STYLE = 'cg.bgmStyle';
const KEY_BGM_VOL = 'cg.bgmVol';
const KEY_SE_VOL = 'cg.seVol';

export const SOUND_ORDER: SoundMode[] = ['on', 'se', 'off'];
export const BGM_STYLES: { id: BgmStyle; label: string }[] = [
  { id: 'auto', label: '自動（和風）' },
  { id: 'japanese', label: '和モダン' },
  { id: 'cyber', label: 'サイバー' },
  { id: 'lofi', label: 'ローファイ' },
];

export const parseSoundMode = (v: string | null | undefined): SoundMode =>
  v === 'on' || v === 'se' || v === 'off' ? v : 'on';
export const nextSoundMode = (m: SoundMode): SoundMode =>
  SOUND_ORDER[(SOUND_ORDER.indexOf(m) + 1) % SOUND_ORDER.length];
export const soundLabel = (m: SoundMode): string =>
  m === 'on' ? 'BGM+SE' : m === 'se' ? 'SEのみ' : 'OFF';
export const parseBgmStyle = (v: string | null | undefined): BgmStyle =>
  v === 'auto' || v === 'japanese' || v === 'cyber' || v === 'lofi' ? v : 'auto';
export const clampVol = (v: unknown, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
};

export function abilitySeType(abilityId: string): 'fire' | 'ice' | 'bolt' | 'fusion' | 'cast' {
  if (abilityId === 'fusion') return 'fusion';
  if (abilityId === 'royal_rush') return 'fire';
  if (abilityId === 'side_shift' || abilityId === 'cross_move') return 'ice';
  if (abilityId === 'dragon_strike' || abilityId === 'side_shift_plus' || abilityId === 'double_jump_plus') return 'bolt';
  return 'cast';
}

const lsGet = (k: string): string | null => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null; }
  catch { return null; }
};
const lsSet = (k: string, v: string): void => {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); }
  catch { /* ignore */ }
};

let mode: SoundMode = parseSoundMode(lsGet(KEY_MODE));
let style: BgmStyle = parseBgmStyle(lsGet(KEY_STYLE));
let bgmVol = clampVol(lsGet(KEY_BGM_VOL) ?? 70, 70);
let seVol = clampVol(lsGet(KEY_SE_VOL) ?? 80, 80);
let scene: BgmScene = 'none';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bgmGain: GainNode | null = null;
let seGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let bgmTimer: ReturnType<typeof setInterval> | null = null;
let bgmStep = 0;
let nextNoteTime = 0;
let initialized = false;

function applyVolumes(): void {
  if (!ctx || !master || !bgmGain || !seGain) return;
  const now = ctx.currentTime;
  master.gain.setValueAtTime(mode === 'off' ? 0 : 1, now);
  bgmGain.gain.setValueAtTime(mode === 'on' ? (bgmVol / 100) * 0.34 : 0, now);
  seGain.gain.setValueAtTime(mode !== 'off' ? (seVol / 100) * 0.72 : 0, now);
}

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    bgmGain = ctx.createGain();
    seGain = ctx.createGain();
    bgmGain.connect(master);
    seGain.connect(master);
    master.connect(ctx.destination);
    applyVolumes();
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }
  if (!initialized) {
    initialized = true;
    const unlock = () => {
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
      } catch { /* ignore */ }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else if (mode !== 'off') void ctx.resume();
    });
  }
  return ctx;
}

function tone(
  freq: number, dur: number,
  opts: { type?: OscillatorType; gain?: number; delay?: number; endFreq?: number; dest?: 'se' | 'bgm'; attack?: number } = {},
): void {
  const c = ensureCtx();
  if (!c || !seGain || !bgmGain) return;
  if (c.state === 'suspended') void c.resume();
  const t0 = c.currentTime + (opts.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + dur);
  const peak = opts.gain ?? 0.25;
  const atk = opts.attack ?? 0.008;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(opts.dest === 'bgm' ? bgmGain : seGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** 琴（Koto）風の撥弦音: フィルターの急峻な減衰で弦を弾く質感を出す */
function kotoPluck(freq: number, dur: number, delay = 0, gain = 0.22): void {
  const c = ensureCtx();
  if (!c || !bgmGain) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const osc2 = c.createOscillator();
  const flt = c.createBiquadFilter();
  const g = c.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t0);
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, t0);

  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(freq * 6.5, t0);
  flt.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.15), t0 + Math.min(dur, 0.35));
  flt.Q.setValueAtTime(1.8, t0);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(flt);
  osc2.connect(flt);
  flt.connect(g);
  g.connect(bgmGain);
  osc.start(t0);
  osc2.start(t0);
  osc.stop(t0 + dur + 0.02);
  osc2.stop(t0 + dur + 0.02);
}

/** 和太鼓（Taiko）風の打撃音 */
function taikoHit(delay = 0, accent = false): void {
  const c = ensureCtx();
  if (!c || !bgmGain) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(accent ? 132 : 108, t0);
  osc.frequency.exponentialRampToValueAtTime(44, t0 + 0.22);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(accent ? 0.42 : 0.28, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  osc.connect(g);
  g.connect(bgmGain);
  osc.start(t0);
  osc.stop(t0 + 0.34);

  if (noiseBuf) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(accent ? 620 : 420, t0);
    const ng = c.createGain();
    ng.gain.setValueAtTime(accent ? 0.2 : 0.12, t0);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
    src.connect(flt);
    flt.connect(ng);
    ng.connect(bgmGain);
    src.start(t0);
    src.stop(t0 + 0.1);
  }
}

function noise(dur: number, opts: { filterFreq?: number; q?: number; type?: BiquadFilterType; gain?: number; delay?: number } = {}): void {
  const c = ensureCtx();
  if (!c || !seGain || !noiseBuf) return;
  if (c.state === 'suspended') void c.resume();
  const t0 = c.currentTime + (opts.delay ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const flt = c.createBiquadFilter();
  flt.type = opts.type ?? 'bandpass';
  flt.frequency.setValueAtTime(opts.filterFreq ?? 1400, t0);
  flt.Q.setValueAtTime(opts.q ?? 2.2, t0);
  const g = c.createGain();
  g.gain.setValueAtTime(opts.gain ?? 0.35, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(seGain);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export function getSoundMode(): SoundMode { return mode; }
export function getBgmStyle(): BgmStyle { return style; }
export function getBgmVol(): number { return bgmVol; }
export function getSeVol(): number { return seVol; }

export function setSoundMode(next: SoundMode): void {
  mode = next;
  lsSet(KEY_MODE, next);
  applyVolumes();
  updateBgmLoop();
}

export function setBgmStyle(next: BgmStyle): void {
  style = next;
  lsSet(KEY_STYLE, next);
  bgmStep = 0;
  updateBgmLoop();
}

export function setBgmVol(v: number): void {
  bgmVol = clampVol(v, bgmVol);
  lsSet(KEY_BGM_VOL, String(bgmVol));
  applyVolumes();
}

export function setSeVol(v: number): void {
  seVol = clampVol(v, seVol);
  lsSet(KEY_SE_VOL, String(seVol));
  applyVolumes();
}

export function setBgmScene(next: BgmScene): void {
  if (scene === next) return;
  scene = next;
  bgmStep = 0;
  updateBgmLoop();
}

// 都節音階（D - Eb - G - A - Bb）を中心にした和風シリアスフレーズ
const MENU_KOTO = [
  587.33, 0, 440.0, 466.16, 440.0, 0, 392.0, 311.13,
  293.66, 0, 392.0, 440.0, 466.16, 0, 440.0, 0,
  587.33, 0, 622.25, 587.33, 466.16, 440.0, 392.0, 0,
  440.0, 0, 392.0, 311.13, 293.66, 0, 0, 0,
];
const MENU_PAD = [146.83, 0, 0, 0, 0, 0, 0, 0, 116.54, 0, 0, 0, 130.81, 0, 0, 0];

const BATTLE_KOTO = [
  293.66, 440.0, 466.16, 440.0, 293.66, 392.0, 440.0, 311.13,
  293.66, 440.0, 587.33, 466.16, 440.0, 392.0, 311.13, 293.66,
  233.08, 349.23, 392.0, 349.23, 261.63, 392.0, 440.0, 392.0,
  293.66, 440.0, 466.16, 587.33, 622.25, 587.33, 466.16, 440.0,
];
const BATTLE_BASS = [
  146.83, 0, 0, 146.83, 0, 0, 146.83, 0,
  146.83, 0, 0, 146.83, 130.81, 0, 116.54, 0,
  116.54, 0, 0, 116.54, 130.81, 0, 0, 130.81,
  146.83, 0, 146.83, 0, 155.56, 0, 130.81, 0,
];

const CYBER_ARP = [
  220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63,
  196.0, 246.94, 293.66, 392.0, 440.0, 392.0, 293.66, 246.94,
  174.61, 220.0, 261.63, 349.23, 392.0, 349.23, 261.63, 220.0,
  196.0, 246.94, 329.63, 392.0, 493.88, 392.0, 329.63, 246.94,
];
const CYBER_BASS = [
  110.0, 0, 110.0, 110.0, 98.0, 0, 98.0, 98.0,
  87.31, 0, 87.31, 87.31, 98.0, 0, 110.0, 98.0,
];
const LOFI_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 349.23], // G7
];
const LOFI_MEL = [523.25, 0, 493.88, 392.0, 440.0, 0, 329.63, 0, 349.23, 0, 392.0, 440.0, 392.0, 0, 293.66, 0];

function activeTrack(): 'menu' | 'battle' | 'cyber' | 'lofi' {
  if (style === 'auto' || style === 'japanese') return scene === 'battle' ? 'battle' : 'menu';
  return style;
}

function scheduleBgm(): void {
  if (!ctx || mode !== 'on' || scene === 'none' || ctx.state !== 'running') return;
  const track = activeTrack();
  const stepDur = track === 'battle' ? 0.24 : track === 'cyber' ? 0.18 : track === 'lofi' ? 0.36 : 0.34;
  while (nextNoteTime < ctx.currentTime + 0.28) {
    const delay = Math.max(0, nextNoteTime - ctx.currentTime);
    if (track === 'menu') {
      const f = MENU_KOTO[bgmStep % MENU_KOTO.length];
      if (f) {
        kotoPluck(f, 0.85, delay, 0.2);
        kotoPluck(f * 0.5, 0.95, delay + 0.015, 0.07);
      }
      const p = MENU_PAD[bgmStep % MENU_PAD.length];
      if (p) {
        tone(p, 2.5, { type: 'sine', gain: 0.14, delay, dest: 'bgm', attack: 0.25 });
        tone(p * 1.5, 2.4, { type: 'sine', gain: 0.06, delay, dest: 'bgm', attack: 0.35 });
      }
      if (bgmStep % 16 === 0) taikoHit(delay, false);
    } else if (track === 'battle') {
      const f = BATTLE_KOTO[bgmStep % BATTLE_KOTO.length];
      const b = BATTLE_BASS[bgmStep % BATTLE_BASS.length];
      if (f) kotoPluck(f, 0.48, delay, 0.18);
      if (b) tone(b, 0.42, { type: 'triangle', gain: 0.18, delay, dest: 'bgm', attack: 0.015 });
      if (bgmStep % 8 === 0) taikoHit(delay, true);
      else if (bgmStep % 8 === 3 || bgmStep % 8 === 6) taikoHit(delay, false);
      if (bgmStep % 16 === 0) tone(146.83, 1.8, { type: 'sine', gain: 0.1, delay, dest: 'bgm', attack: 0.15 });
    } else if (track === 'cyber') {
      const f = CYBER_ARP[bgmStep % CYBER_ARP.length];
      const b = CYBER_BASS[bgmStep % CYBER_BASS.length];
      if (f) tone(f, 0.16, { type: 'sawtooth', gain: 0.08, delay, dest: 'bgm', attack: 0.005 });
      if (b) tone(b, 0.17, { type: 'triangle', gain: 0.22, delay, dest: 'bgm', attack: 0.005 });
      if (bgmStep % 4 === 0) tone(110, 0.09, { type: 'sine', endFreq: 45, gain: 0.26, delay, dest: 'bgm', attack: 0.003 });
      if (bgmStep % 4 === 2 && noiseBuf) {
        // 軽いハイハット刻み
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const flt = ctx.createBiquadFilter();
        flt.type = 'highpass'; flt.frequency.setValueAtTime(6500, ctx.currentTime + delay);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.06, ctx.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.045);
        src.connect(flt); flt.connect(g); g.connect(bgmGain!);
        src.start(ctx.currentTime + delay); src.stop(ctx.currentTime + delay + 0.06);
      }
    } else {
      // ローファイ（柔らかい7thコード＋控えめなメロディ＋温かいキック）
      if (bgmStep % 8 === 0) {
        const ch = LOFI_CHORDS[Math.floor(bgmStep / 8) % LOFI_CHORDS.length];
        for (const cf of ch) tone(cf, 2.6, { type: 'sine', gain: 0.07, delay, dest: 'bgm', attack: 0.08 });
      }
      const m = LOFI_MEL[bgmStep % LOFI_MEL.length];
      if (m) tone(m, 0.55, { type: 'triangle', gain: 0.11, delay, dest: 'bgm', attack: 0.025 });
      if (bgmStep % 8 === 0 || bgmStep % 8 === 5) tone(85, 0.12, { type: 'sine', endFreq: 42, gain: 0.2, delay, dest: 'bgm', attack: 0.008 });
    }
    bgmStep++;
    nextNoteTime += stepDur;
  }
}

function updateBgmLoop(): void {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  if (mode !== 'on' || scene === 'none') return;
  const c = ensureCtx();
  if (!c) return;
  nextNoteTime = c.currentTime + 0.05;
  bgmTimer = setInterval(scheduleBgm, 80);
}

export function playSe(kind: SeKind): void {
  if (mode === 'off') return;
  if (!ensureCtx()) return;
  switch (kind) {
    case 'tap':
      tone(980, 0.045, { type: 'triangle', gain: 0.16, endFreq: 720 });
      break;
    case 'back':
      tone(540, 0.06, { type: 'triangle', gain: 0.14, endFreq: 360 });
      break;
    case 'pick':
      tone(420, 0.055, { type: 'triangle', gain: 0.22, endFreq: 640 });
      noise(0.03, { filterFreq: 2400, gain: 0.16 });
      break;
    case 'place':
      noise(0.055, { filterFreq: 1900, q: 1.6, gain: 0.45 });
      tone(240, 0.07, { type: 'triangle', endFreq: 95, gain: 0.36, attack: 0.002 });
      break;
    case 'capture':
      noise(0.08, { filterFreq: 1600, q: 1.3, gain: 0.55 });
      tone(290, 0.1, { type: 'triangle', endFreq: 75, gain: 0.42, attack: 0.002 });
      tone(1120, 0.14, { type: 'sine', gain: 0.16, delay: 0.015 });
      break;
    case 'promote':
      tone(587.33, 0.14, { type: 'triangle', gain: 0.24 });
      tone(880.0, 0.18, { type: 'triangle', gain: 0.26, delay: 0.07 });
      tone(1174.66, 0.32, { type: 'sine', gain: 0.24, delay: 0.14 });
      break;
    case 'check':
      tone(155.56, 0.35, { type: 'sawtooth', gain: 0.24, endFreq: 110 });
      tone(622.25, 0.38, { type: 'sine', gain: 0.22, delay: 0.02 });
      noise(0.12, { filterFreq: 700, gain: 0.28 });
      break;
    case 'gacha_spin':
      tone(220, 0.72, { type: 'sawtooth', endFreq: 660, gain: 0.16, attack: 0.04 });
      for (let i = 0; i < 6; i++) tone(440 + i * 90, 0.06, { type: 'triangle', gain: 0.12, delay: i * 0.1 });
      break;
    case 'win':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(f, i === 3 ? 0.55 : 0.18, { type: 'triangle', gain: 0.25, delay: i * 0.11 }));
      break;
    case 'lose':
      [392.0, 349.23, 311.13, 261.63].forEach((f, i) =>
        tone(f, i === 3 ? 0.5 : 0.2, { type: 'sine', gain: 0.22, delay: i * 0.14 }));
      break;
    case 'draw':
      tone(440, 0.22, { type: 'sine', gain: 0.2 });
      tone(440, 0.35, { type: 'sine', gain: 0.18, delay: 0.22 });
      break;
  }
}

export function playAbilitySe(abilityId: string): void {
  if (mode === 'off' || !ensureCtx()) return;
  const kind = abilitySeType(abilityId);
  tone(330, 0.22, { type: 'triangle', endFreq: 520, gain: 0.2 });
  switch (kind) {
    case 'fire':
      noise(0.45, { type: 'lowpass', filterFreq: 950, q: 1.0, gain: 0.5, delay: 0.15 });
      tone(160, 0.45, { type: 'sawtooth', endFreq: 70, gain: 0.26, delay: 0.15 });
      break;
    case 'ice':
      [1318.5, 1760, 2093].forEach((f, i) =>
        tone(f, 0.25, { type: 'sine', gain: 0.18, delay: 0.16 + i * 0.05 }));
      noise(0.18, { type: 'highpass', filterFreq: 3500, gain: 0.25, delay: 0.16 });
      break;
    case 'bolt':
      noise(0.22, { type: 'highpass', filterFreq: 2200, gain: 0.45, delay: 0.14 });
      tone(920, 0.2, { type: 'sawtooth', endFreq: 180, gain: 0.26, delay: 0.14 });
      tone(680, 0.18, { type: 'square', endFreq: 140, gain: 0.14, delay: 0.22 });
      break;
    case 'fusion':
      [293.66, 440, 587.33, 880, 1174.66].forEach((f, i) =>
        tone(f, 0.55, { type: 'triangle', gain: 0.2, delay: 0.18 + i * 0.08 }));
      noise(0.35, { filterFreq: 1200, gain: 0.4, delay: 0.52 });
      break;
    default:
      tone(587.33, 0.25, { type: 'sine', endFreq: 880, gain: 0.22, delay: 0.16 });
      break;
  }
}

export function playGachaSe(rarity: 'N' | 'R' | 'SR' | 'SSR'): void {
  if (mode === 'off' || !ensureCtx()) return;
  if (rarity === 'N') {
    tone(523.25, 0.22, { type: 'triangle', gain: 0.24 });
  } else if (rarity === 'R') {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.24, { type: 'triangle', gain: 0.24, delay: i * 0.07 }));
  } else if (rarity === 'SR') {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.26, delay: i * 0.07 }));
  } else {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(f, i === 4 ? 0.75 : 0.3, { type: 'triangle', gain: 0.28, delay: i * 0.08 }));
    noise(0.3, { filterFreq: 2600, gain: 0.28, delay: 0.05 });
  }
}
