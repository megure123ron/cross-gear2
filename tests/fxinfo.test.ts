import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, performAbility } from '../src/engine/game/index.ts';
import type { GameCore } from '../src/engine/game/index.ts';
import { parseSfen } from '../src/engine/shogi/index.ts';
import { fxInfo, sampleInfo } from '../src/ui/fx/context.ts';
import { SKILLS } from '../src/ui/fx/skills.ts';
import { ABILITIES } from '../src/engine/game/abilities.ts';

const sf = (s: string): GameCore => createGame({ shogi: parseSfen(s), gauge: { b: 5, w: 5 }, seed: 5 });
const at = (g: GameCore, r: number, c: number) => g.shogi.board[r][c]!.id!;
const info = (g: GameCore, id: string, userId: number, input: Record<string, unknown> = {}) => fxInfo(g, performAbility(g, id, userId, input), id, userId, input);

test('fxInfo: user square for plain abilities, wall edge, shadow dest', () => {
  const p = sf('k8/9/9/9/9/9/4P4/9/4K4 b - 1');
  assert.deepEqual(info(p, 'double_step', at(p, 6, 4)).userSq, { r: 6, c: 4 });
  const w = sf('k8/9/9/9/4R4/9/9/9/+P3K4 b - 1');
  const edge = [{ r: 2, c: 4 }, { r: 3, c: 4 }];
  assert.deepEqual(info(w, 'wall', at(w, 8, 0), { a: edge[0], b: edge[1] }).edge, edge);
  const s = sf('k8/9/9/9/9/9/4+S4/9/4K4 b - 1');
  assert.deepEqual(info(s, 'shadow_clone', at(s, 6, 4), { dest: { r: 5, c: 4 } }).targets, [{ r: 5, c: 4 }]);
});

test('fxInfo: footprints (6-10), dragon row targets are only opponent pieces, fusion and sacrifice squares', () => {
  const h = sf('lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1+B5R1/LNSGKGSNL b - 1');
  const t = info(h, 'horse_trail', at(h, 7, 1)).targets;
  assert.ok(t.length >= 6 && t.length <= 10 && t.every((q) => q.r <= 3));
  const d = sf('4k4/9/ppppppppp/9/9/9/9/4+R4/4K4 b - 1');
  const di = info(d, 'dragon_strike', at(d, 7, 4), { row: 2 });
  assert.equal(di.row, 2); assert.equal(di.targets.length, 9);
  const f = sf('4k4/9/9/9/9/9/9/3+B+R4/r6K1 b - 1');
  const fi = info(f, 'fusion', at(f, 7, 3), { partnerId: at(f, 7, 4), dest: { r: 8, c: 3 } });
  assert.deepEqual(fi.targets, [{ r: 7, c: 4 }, { r: 8, c: 3 }]);
  const r = sf('k8/9/9/9/9/9/P8/9/4K4 b - 1');
  assert.deepEqual(info(r, 'royal_rush', at(r, 8, 4), { sacrificeId: at(r, 6, 0) }).targets, [{ r: 6, c: 0 }]);
});

test('every ability has an effect script or falls back to the generic one; previews have sample info', () => {
  for (const a of ABILITIES) assert.ok(sampleInfo(a.id).userSq, a.id);
  const scripted = ABILITIES.filter((a) => SKILLS[a.id]).length;
  assert.equal(scripted, ABILITIES.length, '17能力すべてに専用演出がある');
});
