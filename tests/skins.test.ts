import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COST_ONE, COST_TEN, REFUND, SKINS, rollSkin, skinById, skinVars } from '../src/ui/skins.ts';
import { reward } from '../src/ui/rewards.ts';

const seeded = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('100 unique skins covering every category and rarity', () => {
  assert.equal(SKINS.length, 100);
  assert.equal(new Set(SKINS.map((s) => s.id)).size, 100);
  const n = (r: string) => SKINS.filter((s) => s.rarity === r).length;
  assert.deepEqual([n('N'), n('R'), n('SR'), n('SSR')], [36, 28, 22, 14]);
  for (const c of ['jp', 'cool', 'future', 'cute', 'nature', 'special', 'fantasy', 'pop']) assert.ok(SKINS.some((s) => s.cat === c), c);
  for (const r of ['N', 'R', 'SR', 'SSR']) assert.ok(SKINS.some((s) => s.rarity === r), r);
  assert.equal(skinById('nope').id, SKINS[0].id); // 不明なIDは初期スキン
  const vars = skinVars(SKINS[3], SKINS[7]) as Record<string, string>;
  for (const k of ['--board-bg', '--pface-b', '--pface-w', '--shape', '--promo', '--orn', '--thick']) assert.ok(k in vars, k);
});

test('gacha rates look right and 10-pull guarantees SR or better', () => {
  const rand = seeded(42), n = 20000, count: Record<string, number> = { N: 0, R: 0, SR: 0, SSR: 0 };
  for (let i = 0; i < n; i++) count[rollSkin(rand).rarity]++;
  const pct = (r: string) => (count[r] / n) * 100;
  assert.ok(Math.abs(pct('N') - 55) < 2 && Math.abs(pct('R') - 28) < 2 && Math.abs(pct('SR') - 13) < 1.5 && Math.abs(pct('SSR') - 4) < 1, JSON.stringify(count));
  for (let i = 0; i < 200; i++) assert.ok(['SR', 'SSR'].includes(rollSkin(rand, 'SR').rarity));
  assert.ok(COST_TEN < COST_ONE * 10 && REFUND.SSR > REFUND.N);
});

test('coin rewards: wins pay more, stronger CPU pays more, same-device play pays nothing', () => {
  assert.ok(reward('cpu', 'advanced', 'win') > reward('cpu', 'intermediate', 'win'));
  assert.ok(reward('cpu', 'beginner', 'win') > reward('cpu', 'beginner', 'draw'));
  assert.ok(reward('cpu', 'beginner', 'draw') > reward('cpu', 'beginner', 'lose'));
  assert.equal(reward('local', 'beginner', 'win'), 0);
  assert.ok(reward('online', 'beginner', 'win') > reward('online', 'beginner', 'lose'));
});

const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const L = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
const contrast = (a: string, b: string) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('piece glyphs stay readable: contrast of every skin’s text against its piece colors', () => {
  const bad: string[] = [];
  for (const s of SKINS) for (const [side, c] of [['b', s.b], ['w', s.w]] as const) {
    const worst = Math.min(contrast(c[2], c[0]), contrast(c[2], c[1]));
    if (worst < 3) bad.push(`${s.id}/${side}:${worst.toFixed(1)}`);
  }
  assert.deepEqual(bad, []);
});

test('every skin has valid colors, material, pattern and frame settings', () => {
  const hex = /^#[0-9a-f]{6}$/i;
  for (const s of SKINS) {
    for (const c of [s.board.a, s.board.b, s.board.line, s.board.frame, ...s.b, ...s.w, s.promo]) assert.match(c, hex, s.id);
    assert.ok(['wood', 'lacquer', 'metal', 'gem', 'paper', 'plastic', 'glass', 'stone'].includes(s.ext.mat), `${s.id} mat`);
    assert.ok(['plain', 'gold', 'wa', 'neon', 'cute', 'crystal'].includes(s.ext.frame), `${s.id} frame`);
    assert.ok(['ink', 'engrave', 'gold', 'neon', 'pop'].includes(s.ext.glyph), `${s.id} glyph`);
  }
});

test('skins are not just recolors: many distinct combinations of material, pattern, frame and shape', () => {
  const combos = new Set(SKINS.map((s) => [s.ext.mat, s.ext.pat, s.ext.frame, s.ext.orn, s.shape, s.ext.glyph].join('|')));
  assert.ok(combos.size >= 80, `distinct combos: ${combos.size}`);
});
