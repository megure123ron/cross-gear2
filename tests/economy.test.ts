import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGIN_REWARDS, PT_COST, SOFT_CAP, canClaimLogin, claimLogin, claimMission, claimableCount, exchangeSSR, missions,
  onAbilityUsed, onGameFinished, settlePull, weekKey,
} from '../src/ui/economy.ts';
import { SKINS } from '../src/ui/skins.ts';
import type { Profile } from '../src/ui/profile.ts';

const P0: Profile = { coins: 100, owned: ['cg', 'kaya', 'ebony'], board: 'cg', piece: 'cg', games: 0, wins: 0 };
const D = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

test('login: 7-day cycle 30/30/40/40/50/50/150, once a day, no reset after skipping, clock rollback ignored', () => {
  let p = P0, got: number[] = [];
  for (const day of [1, 2, 3, 5, 6, 7, 8, 9]) { // 4日は休み
    const r = claimLogin(p, D(2026, 12, day))!;
    assert.ok(r); got.push(r.coins); p = r.p;
    assert.equal(canClaimLogin(p, D(2026, 12, day)), false); // 同じ日は2回受け取れない
  }
  assert.deepEqual(got, [30, 30, 40, 40, 50, 50, 150, 30]);
  assert.equal(claimLogin(p, D(2026, 12, 2)), null); // 時計を戻しても受け取れない
  assert.equal(LOGIN_REWARDS.reduce((a, b) => a + b), 390);
});

test('daily missions: progress, claim, all-clear bonus, reset next day', () => {
  const day = D(2026, 12, 10);
  let p = onAbilityUsed(P0, 'double_step', 'cpu', day).p;
  p = onAbilityUsed(p, 'wall', 'cpu', day).p;
  p = onAbilityUsed(p, 'release', 'cpu', day).p;
  p = onGameFinished(p, { mode: 'cpu', level: 'intermediate', outcome: 'win' }, day).p;
  let m = missions(p, day);
  assert.ok(m.daily.every((x) => x.done));
  assert.equal(claimableCount(p, day), 3);
  let coins = p.coins;
  for (const id of ['d_play', 'd_win', 'd_abil']) { const r = claimMission(p, id, day)!; assert.ok(r); p = r.p; assert.equal(claimMission(p, id, day), null); }
  assert.equal(p.coins - coins, 20 + 30 + 20 + 20); // 全達成ボーナス込み
  m = missions(p, D(2026, 12, 11));
  assert.ok(m.daily.every((x) => x.progress === 0 && !x.claimed)); // 翌日にリセット
});

test('weekly missions reset on Monday; distinct abilities counted once', () => {
  assert.equal(weekKey(D(2026, 12, 13)), weekKey(D(2026, 12, 7))); // 日曜は同じ週
  assert.notEqual(weekKey(D(2026, 12, 14)), weekKey(D(2026, 12, 13)));
  let p = P0;
  for (const id of ['wall', 'wall', 'double_step', 'cross_move']) p = onAbilityUsed(p, id, 'online', D(2026, 12, 8)).p;
  assert.equal(missions(p, D(2026, 12, 9)).weekly.find((x) => x.id === 'w_abil')!.progress, 3);
  assert.equal(missions(p, D(2026, 12, 15)).weekly.find((x) => x.id === 'w_abil')!.progress, 0);
  p = onGameFinished(p, { mode: 'online', level: 'beginner', outcome: 'lose' }, D(2026, 12, 8)).p;
  assert.equal(missions(p, D(2026, 12, 8)).weekly.find((x) => x.id === 'w_online')!.done, true);
});

test('one-time awards: first use of each ability, first win per level, only once', () => {
  const day = D(2026, 12, 10);
  const a = onAbilityUsed(P0, 'wall', 'cpu', day);
  assert.equal(a.p.coins - P0.coins, 20);
  assert.equal(onAbilityUsed(a.p, 'wall', 'cpu', day).p.coins, a.p.coins); // 2回目は出ない
  assert.equal(onAbilityUsed(P0, 'wall', 'local', day).p.coins, P0.coins); // 同じ端末の対人では対象外
  const w = onGameFinished(P0, { mode: 'cpu', level: 'advanced', outcome: 'win' }, day);
  assert.equal(w.coins, 100 + 200); // 上級の勝ち100＋初勝利200
  assert.equal(onGameFinished(w.p, { mode: 'cpu', level: 'advanced', outcome: 'win' }, day).coins, 100);
  assert.equal(w.p.games, 1); assert.equal(w.p.wins, 1);
  const l = onGameFinished(P0, { mode: 'local', level: 'beginner', outcome: 'win' }, day);
  assert.equal(l.coins, 0); assert.equal(l.p.coins, P0.coins);
});

test('soft cap: CPU rewards halve after 15 games a day (not on the next day)', () => {
  let p = P0;
  const day = D(2026, 12, 10);
  const coins: number[] = [];
  for (let i = 0; i < SOFT_CAP + 2; i++) { const r = onGameFinished(p, { mode: 'cpu', level: 'beginner', outcome: 'lose' }, day); coins.push(r.coins); p = r.p; }
  assert.deepEqual([coins[0], coins[SOFT_CAP - 1], coins[SOFT_CAP], coins[SOFT_CAP + 1]], [10, 10, 5, 5]);
  assert.equal(onGameFinished(p, { mode: 'cpu', level: 'beginner', outcome: 'lose' }, D(2026, 12, 11)).coins, 10);
});

test('gacha settle: points, weekly skin mission, first SSR, collection milestones; exchange with points', () => {
  const day = D(2026, 12, 10);
  const ssr = SKINS.filter((s) => s.rarity === 'SSR');
  const owned = [...P0.owned, ssr[0].id];
  let r = settlePull({ ...P0, owned }, [{ id: ssr[0].id, rarity: 'SSR', isNew: true }, { id: 'cg', rarity: 'N', isNew: false }], day);
  assert.equal(r.p.eco!.pts, 2);
  assert.equal(r.p.coins - P0.coins, 300); // 初SSR
  assert.equal(r.p.eco!.weekly!.p.w_skin, 1);
  const quarter = SKINS.slice(0, Math.ceil(SKINS.length * 0.25)).map((s) => s.id);
  r = settlePull({ ...r.p, owned: quarter }, [{ id: 'x', rarity: 'N', isNew: true }], day);
  assert.ok(r.notes.some((n) => n.includes('25%')));
  const rich = { ...r.p, eco: { ...r.p.eco, pts: PT_COST } };
  const ex = exchangeSSR(rich, ssr[1].id, day)!;
  assert.ok(ex.p.owned.includes(ssr[1].id));
  assert.equal(ex.p.eco!.pts, 0);
  assert.equal(exchangeSSR(ex.p, ssr[2].id, day), null); // pt不足
  assert.equal(exchangeSSR(rich, 'cg', day), null); // SSR以外は不可
});
