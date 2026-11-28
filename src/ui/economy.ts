// コインの獲得（ログイン・ミッション・初回達成・コレクション）とガチャptの処理。
// すべて純粋関数（時刻は引数で受け取る）。画面とは分離しており、`npm test` で検証できる。
import type { CpuLevel } from '../engine/ai/index.ts';
import { ABILITIES } from '../engine/game/abilities.ts';
import type { Profile } from './profile.ts';
import { reward } from './rewards.ts';
import { SKINS } from './skins.ts';

export interface EcoState {
  login?: { last: string; idx: number };
  daily?: { date: string; p: Record<string, number>; claimed: string[] };
  weekly?: { week: string; p: Record<string, number>; claimed: string[]; abil: string[] };
  /** 一度きりの達成（初回の能力使用・初勝利・初SSR・コレクション率）の受取済みID */
  once?: string[];
  pts?: number;
  cpu?: { date: string; n: number };
}

export const LOGIN_REWARDS = [30, 30, 40, 40, 50, 50, 150];
export const DAILY = [
  { id: 'd_play', name: '1局遊ぶ', reward: 20, target: 1 },
  { id: 'd_win', name: '1勝する', reward: 30, target: 1 },
  { id: 'd_abil', name: '能力を3回使う', reward: 20, target: 3 },
] as const;
export const DAILY_ALL = 20;
export const WEEKLY = [
  { id: 'w_win', name: '5勝する', reward: 100, target: 5 },
  { id: 'w_online', name: 'オンライン対戦を1局', reward: 100, target: 1 },
  { id: 'w_abil', name: '異なる能力を5種類使う', reward: 50, target: 5 },
  { id: 'w_skin', name: '新しいスキンを2つ獲得', reward: 50, target: 2 },
] as const;
export const FIRST_ABILITY = 20;
export const FIRST_WIN: Record<CpuLevel, number> = { beginner: 50, intermediate: 100, advanced: 200 };
export const FIRST_SSR = 300;
export const MILESTONES: [number, number][] = [[25, 200], [50, 400], [75, 800], [100, 1500]];
/** CPU戦の報酬は、1日にこの局数を超えた分から半分になる */
export const SOFT_CAP = 15;
export const PT_COST = 300;

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** その週の月曜日の日付をキーにする */
export function weekKey(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dayKey(x);
}

const eco = (p: Profile): EcoState => p.eco ?? {};
const withEco = (p: Profile, e: EcoState, coins = 0): Profile => ({ ...p, coins: p.coins + coins, eco: e });
const nameOfAbility = (id: string) => ABILITIES.find((a) => a.id === id)?.name ?? id;
export interface Result { p: Profile; notes: string[] }

/** 日付・週が変わっていればデイリー／ウィークリーを作り直す（端末の時計が巻き戻っても過去には戻さない） */
export function refresh(p: Profile, now: Date): Profile {
  const e = { ...eco(p) };
  const today = dayKey(now), wk = weekKey(now);
  if (!e.daily || today > e.daily.date) e.daily = { date: today, p: {}, claimed: [] };
  if (!e.weekly || wk > e.weekly.week) e.weekly = { week: wk, p: {}, claimed: [], abil: [] };
  return withEco(p, e);
}

// ---- ログイン ----
export const canClaimLogin = (p: Profile, now: Date): boolean => !eco(p).login || dayKey(now) > eco(p).login!.last;
export function claimLogin(p: Profile, now: Date): { p: Profile; coins: number; idx: number } | null {
  if (!canClaimLogin(p, now)) return null;
  const e = eco(p);
  const idx = e.login ? (e.login.idx + 1) % LOGIN_REWARDS.length : 0; // 休んだ日があっても続きから（リセットしない）
  const coins = LOGIN_REWARDS[idx];
  return { p: withEco(p, { ...e, login: { last: dayKey(now), idx } }, coins), coins, idx };
}

// ---- 一度きりの達成 ----
function award(p: Profile, id: string, coins: number, note: string): Result {
  const e = eco(p);
  if (e.once?.includes(id)) return { p, notes: [] };
  return { p: withEco(p, { ...e, once: [...(e.once ?? []), id] }, coins), notes: [`${note} +${coins}`] };
}
function merge(r: Result, next: Result): Result { return { p: next.p, notes: [...r.notes, ...next.notes] }; }

/** 所持数に応じたコレクション達成と、初SSRの報酬 */
function collection(p: Profile, gotSSR: boolean): Result {
  let r: Result = { p, notes: [] };
  if (gotSSR) r = merge(r, award(r.p, 'ssr', FIRST_SSR, '初めてのSSR獲得'));
  const pct = (r.p.owned.length / SKINS.length) * 100;
  for (const [m, c] of MILESTONES) if (pct >= m) r = merge(r, award(r.p, `col_${m}`, c, `コレクション${m}%達成`));
  return r;
}

// ---- イベント ----
export function onAbilityUsed(p0: Profile, abilityId: string, mode: 'cpu' | 'local' | 'online', now: Date): Result {
  if (mode === 'local') return { p: p0, notes: [] };
  const p = refresh(p0, now), e = eco(p);
  const daily = { ...e.daily!, p: { ...e.daily!.p, d_abil: (e.daily!.p.d_abil ?? 0) + 1 } };
  const abil = e.weekly!.abil.includes(abilityId) ? e.weekly!.abil : [...e.weekly!.abil, abilityId];
  const weekly = { ...e.weekly!, abil, p: { ...e.weekly!.p, w_abil: abil.length } };
  return award(withEco(p, { ...e, daily, weekly }), `a_${abilityId}`, FIRST_ABILITY, `「${nameOfAbility(abilityId)}」を初めて使った`);
}

export function onGameFinished(
  p0: Profile, ev: { mode: 'cpu' | 'local' | 'online'; level: CpuLevel; outcome: 'win' | 'lose' | 'draw' }, now: Date,
): Result & { coins: number } {
  const win = ev.outcome === 'win';
  const base: Profile = { ...p0, games: p0.games + 1, wins: p0.wins + (win ? 1 : 0) };
  if (ev.mode === 'local') return { p: base, notes: [], coins: 0 };
  const p = refresh(base, now), e = eco(p);
  const today = dayKey(now);
  let coins = reward(ev.mode, ev.level, ev.outcome);
  const notes: string[] = [];
  let cpu = e.cpu;
  if (ev.mode === 'cpu') {
    cpu = e.cpu?.date === today ? e.cpu : { date: today, n: 0 };
    if (cpu.n >= SOFT_CAP) { coins = Math.floor(coins / 2); notes.push(`今日${SOFT_CAP}局を超えたので報酬は半分です`); }
    cpu = { ...cpu, n: cpu.n + 1 };
  }
  const dp = { ...e.daily!.p, d_play: (e.daily!.p.d_play ?? 0) + 1, d_win: (e.daily!.p.d_win ?? 0) + (win ? 1 : 0) };
  const wp = { ...e.weekly!.p, w_win: (e.weekly!.p.w_win ?? 0) + (win ? 1 : 0), w_online: (e.weekly!.p.w_online ?? 0) + (ev.mode === 'online' ? 1 : 0) };
  let r: Result = { p: withEco(p, { ...e, daily: { ...e.daily!, p: dp }, weekly: { ...e.weekly!, p: wp }, cpu }, coins), notes };
  if (win && ev.mode === 'cpu') r = merge(r, award(r.p, `w_${ev.level}`, FIRST_WIN[ev.level], '初めて勝利（この強さ）'));
  const bonus = r.p.coins - p.coins - coins;
  return { ...r, coins: coins + bonus };
}

/** ガチャを引いた後の処理（ptの加算・週ミッション・初SSR・コレクション達成）。コインと所持の更新は呼び出し側で済ませておく。 */
export function settlePull(p0: Profile, results: { id: string; rarity: string; isNew: boolean }[], now: Date): Result {
  const p = refresh(p0, now), e = eco(p);
  const gotNew = results.filter((r) => r.isNew).length;
  const weekly = { ...e.weekly!, p: { ...e.weekly!.p, w_skin: (e.weekly!.p.w_skin ?? 0) + gotNew } };
  const next = withEco(p, { ...e, weekly, pts: (e.pts ?? 0) + results.length });
  return collection(next, results.some((r) => r.isNew && r.rarity === 'SSR'));
}

/** ガチャpt交換: 300ptで未所持のSSRを1つ選んで獲得 */
export function exchangeSSR(p0: Profile, skinId: string, now: Date): Result | null {
  const skin = SKINS.find((s) => s.id === skinId);
  const e = eco(p0);
  if (!skin || skin.rarity !== 'SSR' || p0.owned.includes(skinId) || (e.pts ?? 0) < PT_COST) return null;
  const p = refresh({ ...p0, owned: [...p0.owned, skinId] }, now);
  const weekly = { ...eco(p).weekly!, p: { ...eco(p).weekly!.p, w_skin: (eco(p).weekly!.p.w_skin ?? 0) + 1 } };
  const next = withEco(p, { ...eco(p), weekly, pts: (e.pts ?? 0) - PT_COST });
  const r = collection(next, true);
  return { p: r.p, notes: [`「${skin.name}」と交換しました`, ...r.notes] };
}

// ---- ミッション ----
export interface MissionRow { id: string; name: string; reward: number; progress: number; target: number; claimed: boolean; done: boolean }
export function missions(p0: Profile, now: Date): { daily: MissionRow[]; weekly: MissionRow[]; dailyAll: { reward: number; claimed: boolean; ready: boolean } } {
  const e = eco(refresh(p0, now));
  const row = (d: { id: string; name: string; reward: number; target: number }, prog: Record<string, number>, claimed: string[]): MissionRow => {
    const progress = Math.min(prog[d.id] ?? 0, d.target);
    return { ...d, progress, claimed: claimed.includes(d.id), done: progress >= d.target };
  };
  const daily = DAILY.map((d) => row(d, e.daily!.p, e.daily!.claimed));
  return {
    daily, weekly: WEEKLY.map((d) => row(d, e.weekly!.p, e.weekly!.claimed)),
    dailyAll: { reward: DAILY_ALL, claimed: e.daily!.claimed.includes('d_all'), ready: daily.every((m) => m.claimed) },
  };
}

export function claimMission(p0: Profile, id: string, now: Date): Result | null {
  const p = refresh(p0, now), e = eco(p);
  const d = DAILY.find((m) => m.id === id), w = WEEKLY.find((m) => m.id === id);
  if (d) {
    if ((e.daily!.p[id] ?? 0) < d.target || e.daily!.claimed.includes(id)) return null;
    let claimed = [...e.daily!.claimed, id], coins = d.reward;
    const notes = [`${d.name} +${d.reward}`];
    if (DAILY.every((m) => claimed.includes(m.id)) && !claimed.includes('d_all')) { claimed = [...claimed, 'd_all']; coins += DAILY_ALL; notes.push(`全達成ボーナス +${DAILY_ALL}`); }
    return { p: withEco(p, { ...e, daily: { ...e.daily!, claimed } }, coins), notes };
  }
  if (w) {
    if ((e.weekly!.p[id] ?? 0) < w.target || e.weekly!.claimed.includes(id)) return null;
    return { p: withEco(p, { ...e, weekly: { ...e.weekly!, claimed: [...e.weekly!.claimed, id] } }, w.reward), notes: [`${w.name} +${w.reward}`] };
  }
  return null;
}

/** 受け取れるミッションの数（ホームのバッジ用） */
export function claimableCount(p: Profile, now: Date): number {
  const m = missions(p, now);
  return [...m.daily, ...m.weekly].filter((x) => x.done && !x.claimed).length;
}
