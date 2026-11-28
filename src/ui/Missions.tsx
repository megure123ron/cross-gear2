import { useState } from 'react';
import { ABILITIES } from '../engine/game/abilities.ts';
import { FIRST_ABILITY, FIRST_SSR, FIRST_WIN, LOGIN_REWARDS, MILESTONES, missions } from './economy.ts';
import type { MissionRow } from './economy.ts';
import type { Profile } from './profile.ts';

function Row({ m, onClaim }: { m: MissionRow; onClaim: () => void }) {
  return (
    <div className={`mrow ${m.claimed ? 'done' : ''}`}>
      <div className="minfo"><b>{m.name}</b><div className="bar"><i style={{ width: `${(m.progress / m.target) * 100}%` }} /></div><small>{m.progress}/{m.target}</small></div>
      <button disabled={!m.done || m.claimed} onClick={onClaim}>{m.claimed ? '受取済' : `◎${m.reward}`}</button>
    </div>
  );
}

export function LoginCard({ idx, coins, onClose }: { idx: number; coins: number; onClose: () => void }) {
  return (
    <div className="modal"><div className="card">
      <h2>ログインボーナス</h2>
      <div className="week">{LOGIN_REWARDS.map((c, i) => <div key={i} className={`day ${i === idx ? 'now' : i < idx ? 'past' : ''}`}><small>{i + 1}日目</small><b>{c}</b></div>)}</div>
      <p className="coin-get">コイン +{coins}</p>
      <button onClick={onClose}>OK</button>
    </div></div>
  );
}

export function MissionsPage({ profile, now, onClaim, onBack }: {
  profile: Profile; now: Date; onClaim: (id: string) => void; onBack: () => void;
}) {
  const [tab, setTab] = useState<'daily' | 'weekly' | 'once'>('daily');
  const m = missions(profile, now);
  const once = new Set(profile.eco?.once ?? []);
  const abilDone = ABILITIES.filter((a) => once.has(`a_${a.id}`)).length;
  return (
    <div className="app page">
      <header><button className="back" onClick={onBack} aria-label="ホームへ">‹</button><h1>ミッション<span>・実績</span></h1><div className="coins">◎ {profile.coins}</div></header>
      <div className="tabs">
        {([['daily', 'デイリー'], ['weekly', 'ウィークリー'], ['once', '実績']] as const).map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      <div className="scroll">
        {tab === 'daily' && (<>
          {m.daily.map((x) => <Row key={x.id} m={x} onClaim={() => onClaim(x.id)} />)}
          <div className={`mrow ${m.dailyAll.claimed ? 'done' : ''}`}><div className="minfo"><b>全部受け取るとボーナス</b><small>3つすべて受け取ると自動でもらえます</small></div><span className="bonus">{m.dailyAll.claimed ? '受取済' : `◎${m.dailyAll.reward}`}</span></div>
          <p className="hint">毎日0時（端末の時計）に新しくなります。</p>
        </>)}
        {tab === 'weekly' && (<>{m.weekly.map((x) => <Row key={x.id} m={x} onClaim={() => onClaim(x.id)} />)}<p className="hint">毎週月曜に新しくなります。</p></>)}
        {tab === 'once' && (
          <div className="ach">
            <div className="mrow"><div className="minfo"><b>能力を初めて使う</b><div className="bar"><i style={{ width: `${(abilD(abilDone))}%` }} /></div><small>{abilDone}/{ABILITIES.length}（1つにつき◎{FIRST_ABILITY}）</small></div></div>
            {(['beginner', 'intermediate', 'advanced'] as const).map((l) => (
              <div key={l} className="mrow"><div className="minfo"><b>{{ beginner: '初級', intermediate: '中級', advanced: '上級' }[l]}CPUに初勝利</b><small>◎{FIRST_WIN[l]}</small></div><span className="bonus">{once.has(`w_${l}`) ? '達成' : '—'}</span></div>
            ))}
            <div className="mrow"><div className="minfo"><b>初めてのSSR</b><small>◎{FIRST_SSR}</small></div><span className="bonus">{once.has('ssr') ? '達成' : '—'}</span></div>
            {MILESTONES.map(([pct, c]) => (
              <div key={pct} className="mrow"><div className="minfo"><b>コレクション{pct}%</b><small>◎{c}</small></div><span className="bonus">{once.has(`col_${pct}`) ? '達成' : '—'}</span></div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
const abilD = (n: number): number => (n / ABILITIES.length) * 100;
