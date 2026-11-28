import type { CpuLevel } from '../engine/ai/index.ts';

/** 対局終了時にもらえるコイン（CPU戦は強さに応じて、オンライン対戦は勝敗に応じて） */
export function reward(mode: 'cpu' | 'local' | 'online', level: CpuLevel, outcome: 'win' | 'lose' | 'draw'): number {
  if (mode === 'local') return 0; // 同じ端末での対戦では増やせない（周回防止）
  if (mode === 'online') return outcome === 'win' ? 40 : outcome === 'draw' ? 20 : 15;
  const base = { beginner: 10, intermediate: 15, advanced: 20 }[level];
  const bonus = { beginner: 20, intermediate: 40, advanced: 80 }[level];
  return outcome === 'win' ? base + bonus : outcome === 'draw' ? base + 10 : base;
}
