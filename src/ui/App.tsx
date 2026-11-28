import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { CpuLevel } from '../engine/ai/index.ts';
import type { GameCore } from '../engine/game/index.ts';
import type { Color } from '../engine/shogi/index.ts';
import type { Net, ServerMsg } from './net.ts';
import Game from './Game.tsx';
import type { GameConfig } from './Game.tsx';
import { nextFxMode, nextQualitySetting, parseQualitySetting, resolveQuality } from './fx/quality.ts';
import { getBgmStyle, getBgmVol, getSeVol, getSoundMode, playSe, setBgmScene, setBgmStyle, setBgmVol, setSeVol, setSoundMode } from './audio.ts';
import type { BgmStyle, SoundMode } from './audio.ts';
import type { FxMode, QualitySetting } from './fx/quality.ts';
import { Home, SoloSetup, VersusSetup } from './Home.tsx';
import type { SideChoice } from './Home.tsx';
import { useProfile } from './profile.ts';
import type { Profile } from './profile.ts';
import { canClaimLogin, claimLogin, claimMission, claimableCount, exchangeSSR, onAbilityUsed, onGameFinished, settlePull } from './economy.ts';
import type { Result } from './economy.ts';
import { LoginCard } from './Missions.tsx';
import { SKINS, skinById, skinVars } from './skins.ts';

const MissionsPage = lazy(() => import('./Missions.tsx').then((m) => ({ default: m.MissionsPage })));
const RulesPage = lazy(() => import('./Rules.tsx').then((m) => ({ default: m.RulesPage })));
const ShopPage = lazy(() => import('./Shop.tsx').then((m) => ({ default: m.ShopPage })));

type Screen = 'home' | 'solo' | 'versus' | 'rules' | 'shop' | 'missions' | 'game';
const store = {
  get: (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* 保存できなくても遊べる */ } },
};

export default function App({ initialCore }: { initialCore?: GameCore }) {
  const [profile, update] = useProfile();
  const profileRef = useRef<Profile>(profile);
  profileRef.current = profile;
  const [toasts, setToasts] = useState<string[]>([]);
  const [login, setLogin] = useState<{ idx: number; coins: number } | null>(null);
  const now = () => new Date();
  const notify = (notes: string[]) => {
    if (!notes.length) return;
    setToasts((t) => [...t, ...notes]);
    setTimeout(() => setToasts((t) => t.slice(notes.length)), 3200);
  };
  /** 最新の保存データに対して計算し、結果を保存・通知する（古い状態で上書きしない） */
  const apply = <T extends Result>(fn: (p: Profile) => T | null): T | null => {
    const r = fn(profileRef.current);
    if (!r) return null;
    profileRef.current = r.p;
    update(() => r.p);
    notify(r.notes);
    return r;
  };
  // 1日1回のログインボーナス（起動時に受け取り画面を出す）
  useEffect(() => {
    if (initialCore || !canClaimLogin(profileRef.current, now())) return;
    const r = claimLogin(profileRef.current, now());
    if (r) { profileRef.current = r.p; update(() => r.p); setLogin({ idx: r.idx, coins: r.coins }); }
  }, []);
  const [screen, setScreen] = useState<Screen>(initialCore ? 'game' : 'home');
  const [config, setConfig] = useState<GameConfig | null>(initialCore ? { mode: 'cpu', level: 'intermediate', side: 'b', initialCore } : null);
  const [gameKey, setGameKey] = useState(0);
  const [fxMode, setFxMode] = useState<FxMode>(() => {
    const m = store.get('cg.fxmode');
    return m === 'full' || m === 'lite' || m === 'off' ? m : store.get('cg.fx') === '0' ? 'off' : 'full'; // 旧設定（ON/OFF）を引き継ぐ
  });
  const cycleFx = () => { const n = nextFxMode(fxMode); setFxMode(n); store.set('cg.fxmode', n); };
  const [qualitySetting, setQualitySetting] = useState<QualitySetting>(() => parseQualitySetting(store.get('cg.quality')));
  const setQuality = (q: QualitySetting) => { setQualitySetting(q); store.set('cg.quality', q); };
  const cycleQuality = () => setQuality(nextQualitySetting(qualitySetting));
  const quality = resolveQuality(qualitySetting);
  const [soundMode, setSound] = useState<SoundMode>(getSoundMode);
  const [bgmVol, setBgmV] = useState<number>(getBgmVol);
  const [seVol, setSeV] = useState<number>(getSeVol);
  const [bgmStyle, setBgmSt] = useState<BgmStyle>(getBgmStyle);
  const updateBgmVol = (v: number) => { setBgmV(v); setBgmVol(v); };
  const updateSeVol = (v: number) => { setSeV(v); setSeVol(v); };
  const updateBgmStyle = (s: BgmStyle) => { setBgmSt(s); setBgmStyle(s); playSe('tap'); };
  const changeSound = (s: SoundMode) => { setSound(s); setSoundMode(s); if (s !== 'off') playSe('tap'); };
  const toggleBattleSound = () => changeSound(soundMode === 'off' ? 'on' : 'off');
  useEffect(() => { setBgmScene(screen === 'game' ? 'battle' : 'menu'); }, [screen]);

  const startCpu = (level: CpuLevel, choice: SideChoice) => {
    const side: Color = choice === 'random' ? (Math.random() < 0.5 ? 'b' : 'w') : choice;
    store.set('cg.level', level);
    setConfig({ mode: 'cpu', level, side });
    setGameKey((k) => k + 1);
    setScreen('game');
  };
  const startOnline = (net: Net, seed: number, side: Color, pending: ServerMsg[], room?: { code?: string; token?: string }) => {
    setConfig({ mode: 'online', level: 'intermediate', side, net, seed, pending, roomCode: room?.code, roomToken: room?.token });
    setGameKey((k) => k + 1);
    setScreen('game');
  };
  const startLocal = () => { setConfig({ mode: 'local', level: 'intermediate', side: 'b' }); setGameKey((k) => k + 1); setScreen('game'); };
  const rematch = () => { if (!config || config.mode === 'online') return; setConfig({ ...config, initialCore: undefined, seed: Math.floor(Math.random() * 2 ** 31) }); setGameKey((k) => k + 1); };

  const onFinish = (outcome: 'win' | 'lose' | 'draw'): number =>
    apply((p) => onGameFinished(p, { mode: config?.mode ?? 'cpu', level: config?.level ?? 'beginner', outcome }, now()))?.coins ?? 0;
  const onAbilityUsedCb = (id: string) => { apply((p) => onAbilityUsed(p, id, config?.mode ?? 'cpu', now())); };

  const vars = skinVars(skinById(profile.board), skinById(profile.piece));
  return (
    <div className="skin-root" data-quality={quality} style={vars}>
      <div className="screen" key={screen}>
        <Suspense fallback={<div className="app loading" />}>
          {screen === 'home' && <Home coins={profile.coins} fxMode={fxMode} onCycleFx={cycleFx} quality={qualitySetting} onSetQuality={setQuality} games={profile.games} wins={profile.wins} ownedCount={profile.owned.length} totalSkins={SKINS.length} sound={soundMode} onSetSound={changeSound} bgmVol={bgmVol} seVol={seVol} bgmStyle={bgmStyle} onSetBgmVol={updateBgmVol} onSetSeVol={updateSeVol} onSetBgmStyle={updateBgmStyle} go={setScreen} badge={claimableCount(profile, now())} />}
          {screen === 'solo' && <SoloSetup onBack={() => setScreen('home')} onStart={startCpu} initialLevel={(store.get('cg.level') as CpuLevel) || 'intermediate'} />}
          {screen === 'versus' && <VersusSetup onBack={() => setScreen('home')} onStartLocal={startLocal} onStartOnline={startOnline} />}
          {screen === 'rules' && <RulesPage onBack={() => setScreen('home')} quality={quality} />}
          {screen === 'shop' && (
            <ShopPage profile={profile} update={update} onBack={() => setScreen('home')} fxMode={fxMode} quality={quality}
              onPull={(next, results) => { apply((p) => { void p; return settlePull(next, results, now()); }); }}
              onExchange={(id) => { apply((p) => exchangeSSR(p, id, now())); }} />
          )}
          {screen === 'missions' && <MissionsPage profile={profile} now={now()} onClaim={(id) => { apply((p) => claimMission(p, id, now())); }} onBack={() => setScreen('home')} />}
          {screen === 'game' && config && (
            <Game key={gameKey} config={config} fxMode={fxMode} onCycleFx={cycleFx} quality={quality} qualitySetting={qualitySetting} onCycleQuality={cycleQuality} sound={soundMode} onCycleSound={toggleBattleSound} onRematch={config.mode !== 'online' ? rematch : undefined} onExit={() => setScreen('home')} onFinish={onFinish} onAbilityUsed={onAbilityUsedCb} />
          )}
        </Suspense>
      </div>
      {login && <LoginCard idx={login.idx} coins={login.coins} onClose={() => setLogin(null)} />}
      {toasts.length > 0 && <div className="toasts">{toasts.map((t, i) => <div key={i} className="toast">{t}</div>)}</div>}
    </div>
  );
}
