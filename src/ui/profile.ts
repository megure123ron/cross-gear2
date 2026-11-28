import { useEffect, useState } from 'react';

import type { EcoState } from './economy.ts';

export interface Profile { coins: number; owned: string[]; board: string; piece: string; games: number; wins: number; eco?: EcoState }
const KEY = 'cg.profile';
const DEFAULT: Profile = { coins: 300, owned: ['cg', 'kaya', 'ebony'], board: 'cg', piece: 'cg', games: 0, wins: 0 };

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT, ...(JSON.parse(raw) as Partial<Profile>) };
  } catch { /* 読めなければ初期値 */ }
  return DEFAULT;
}

export function useProfile(): [Profile, (f: (p: Profile) => Profile) => void] {
  const [p, setP] = useState<Profile>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 保存できなくても遊べる */ } }, [p]);
  return [p, (f) => setP((cur) => f(cur))];
}

export { reward } from './rewards.ts';
