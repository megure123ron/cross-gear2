// 互換性ガード（工程0で作成）。見た目の強化中に、既存のスキンID・ガチャ・コイン・能力のコストを
// うっかり変えないための固定値テスト。意図して変更するときは、このファイルを明示的に更新する。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COST_ONE, COST_TEN, REFUND, SKINS } from '../src/ui/skins.ts';
import { ABILITIES } from '../src/engine/game/index.ts';
import { reward } from '../src/ui/rewards.ts';

const BASELINE = {
  "skins": {
    "cg": "N:cool",
    "kaya": "N:jp",
    "ebony": "N:jp",
    "tsuge": "N:jp",
    "sakura": "N:jp",
    "tatami": "N:jp",
    "mono": "N:cool",
    "steel": "N:cool",
    "navy": "N:cool",
    "carbon": "N:cool",
    "strawberry": "N:cute",
    "soda": "N:cute",
    "matcha": "N:cute",
    "pudding": "N:cute",
    "forest": "N:nature",
    "ocean": "N:nature",
    "sand": "N:nature",
    "snow": "N:nature",
    "sunset": "N:nature",
    "blueprint": "N:cool",
    "gold": "R:cool",
    "neon": "R:future",
    "hologram": "R:future",
    "cyber": "R:future",
    "plasma": "R:future",
    "ice": "R:future",
    "ruby": "R:cool",
    "emerald": "R:cool",
    "sapphire": "R:cool",
    "amber": "R:jp",
    "sumi": "R:jp",
    "urushi": "R:jp",
    "macaron": "R:cute",
    "neko": "R:cute",
    "yumekawa": "R:cute",
    "galaxy": "SR:special",
    "aurora": "SR:future",
    "thunder": "SR:special",
    "flame": "SR:special",
    "hanafubuki": "SR:jp",
    "wolf": "SR:cool",
    "obsidian": "SR:cool",
    "sunrise": "SR:nature",
    "candy": "SR:cute",
    "quantum": "SR:future",
    "crossgold": "SSR:special",
    "rainbow": "SSR:special",
    "diamond": "SSR:special",
    "shogun": "SSR:jp",
    "void": "SSR:special"
  },
  "abilities": {
    "release": 0,
    "double_step": 1,
    "side_shift": 1,
    "double_jump": 2,
    "freestyle": 2,
    "formation": 2,
    "position_change": 3,
    "cross_move": 3,
    "royal_rush": 5,
    "royal_command": 5,
    "wall": 4,
    "side_shift_plus": 3,
    "double_jump_plus": 3,
    "shadow_clone": 3,
    "horse_trail": 5,
    "dragon_strike": 5,
    "fusion": 5
  },
  "economy": {
    "COST_ONE": 100,
    "COST_TEN": 900,
    "REFUND": {
      "N": 20,
      "R": 50,
      "SR": 120,
      "SSR": 300
    }
  },
  "rewards": {
    "cpu:beginner:win": 30,
    "cpu:beginner:draw": 20,
    "cpu:beginner:lose": 10,
    "cpu:intermediate:win": 55,
    "cpu:intermediate:draw": 25,
    "cpu:intermediate:lose": 15,
    "cpu:advanced:win": 100,
    "cpu:advanced:draw": 30,
    "cpu:advanced:lose": 20,
    "online:beginner:win": 40,
    "online:beginner:draw": 20,
    "online:beginner:lose": 15,
    "online:intermediate:win": 40,
    "online:intermediate:draw": 20,
    "online:intermediate:lose": 15,
    "online:advanced:win": 40,
    "online:advanced:draw": 20,
    "online:advanced:lose": 15,
    "local:beginner:win": 0,
    "local:beginner:draw": 0,
    "local:beginner:lose": 0,
    "local:intermediate:win": 0,
    "local:intermediate:draw": 0,
    "local:intermediate:lose": 0,
    "local:advanced:win": 0,
    "local:advanced:draw": 0,
    "local:advanced:lose": 0
  }
};

test('既存スキンのID・レアリティ・分類は変わらない（追加は可、削除・変更は不可）', () => {
  const now = Object.fromEntries(SKINS.map((s) => [s.id, `${s.rarity}:${s.cat}`]));
  for (const [id, v] of Object.entries(BASELINE.skins)) assert.equal(now[id], v, `skin ${id}`);
  assert.equal(new Set(SKINS.map((s) => s.id)).size, SKINS.length, 'ID は一意');
});

test('ガチャの価格と重複返却は変わらない', () => {
  assert.equal(COST_ONE, BASELINE.economy.COST_ONE);
  assert.equal(COST_TEN, BASELINE.economy.COST_TEN);
  assert.deepEqual(REFUND, BASELINE.economy.REFUND);
});

test('対局報酬は変わらない', () => {
  for (const [k, v] of Object.entries(BASELINE.rewards)) {
    const [m, l, o] = k.split(':');
    assert.equal(reward(m as 'cpu', l as 'beginner', o as 'win'), v, k);
  }
});

test('能力のIDとゲージコストは変わらない（ゲームルールの保護）', () => {
  const now = Object.fromEntries(ABILITIES.map((a) => [a.id, a.cost]));
  assert.deepEqual(now, BASELINE.abilities);
});
