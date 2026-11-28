import { useEffect, useRef, useState } from 'react';
import type { CpuLevel } from '../engine/ai/index.ts';
import type { Color } from '../engine/shogi/index.ts';
import titleUrl from '../assets/title.jpg';
import { QUALITY_ORDER, fxModeLabel, qualityLabel } from './fx/quality.ts';
import type { FxMode, QualitySetting } from './fx/quality.ts';
import { BGM_STYLES, SOUND_ORDER, soundLabel } from './audio.ts';
import type { BgmStyle, SoundMode } from './audio.ts';
import { connect } from './net.ts';
import type { Net, ServerMsg } from './net.ts';

export function Home({ coins, games = 0, wins = 0, ownedCount = 0, totalSkins = 100, fxMode, onCycleFx, quality = 'auto', onSetQuality, sound = 'on', onSetSound, bgmVol = 70, seVol = 80, bgmStyle = 'auto', onSetBgmVol, onSetSeVol, onSetBgmStyle, go, badge }: {
  coins: number; games?: number; wins?: number; ownedCount?: number; totalSkins?: number;
  fxMode: FxMode; onCycleFx: () => void;
  quality?: QualitySetting; onSetQuality?: (q: QualitySetting) => void;
  sound?: SoundMode; onSetSound?: (s: SoundMode) => void;
  bgmVol?: number; seVol?: number; bgmStyle?: BgmStyle;
  onSetBgmVol?: (v: number) => void; onSetSeVol?: (v: number) => void; onSetBgmStyle?: (s: BgmStyle) => void;
  go: (s: 'solo' | 'versus' | 'rules' | 'shop' | 'missions') => void; badge: number;
}) {
  const [soundModal, setSoundModal] = useState(false);
  const winRate = games > 0 ? Math.round((wins / games) * 100) : 0;
  return (
    <div className="app home">
      <div className="hero">
        <img src={titleUrl} alt="クロス棋ア CROSS GEAR" />
        <div className="coinbar">◎ {coins}</div>
      </div>
      <div className="statsbar">
        <span>戦績 <b>{games}</b>戦 <b>{wins}</b>勝（勝率 <b>{winRate}%</b>）</span>
        <span>スキン <b>{ownedCount}</b>/{totalSkins}</span>
      </div>
      <div className="modes">
        <button className="mode solo" onClick={() => go('solo')}><b>個人プレー</b><small>CPUと対戦（強さ・先後を選べます）</small></button>
        <button className="mode versus" onClick={() => go('versus')}><b>対人プレー</b><small>ふたりで対戦</small></button>
      </div>
      <div className="subs">
        <button onClick={() => go('rules')}><span>📖</span>ルール・駒と能力</button>
        <button onClick={() => go('shop')}><span>◎</span>スキン・ガチャ</button>
        <button onClick={() => go('missions')}><span>★</span>ミッション{badge > 0 && <i className="badge">{badge}</i>}</button>
        <button onClick={onCycleFx}><span>✦</span>演出 {fxModeLabel(fxMode)}</button>
      </div>
      {(onSetQuality || onSetSound) && (
        <div className="qbars">
          {onSetQuality && (
            <div className="qbar" role="group" aria-label="描画品質">
              <span>画質</span>
              {QUALITY_ORDER.map((q) => (
                <button key={q} className={quality === q ? 'on' : ''} onClick={() => onSetQuality(q)}>{qualityLabel(q)}</button>
              ))}
            </div>
          )}
          {onSetSound && (
            <div className="qbar" role="group" aria-label="サウンド">
              <span>音</span>
              {SOUND_ORDER.map((s) => (
                <button key={s} className={sound === s ? 'on' : ''} onClick={() => onSetSound(s)}>{soundLabel(s)}</button>
              ))}
              <button onClick={() => setSoundModal(true)}>詳細</button>
            </div>
          )}
        </div>
      )}
      <p className="foot">将棋 × 特殊能力 ── ゲージをためて、盤をひっくり返せ。</p>
      {soundModal && (
        <div className="modal" onClick={() => setSoundModal(false)}><div className="card sset" onClick={(e) => e.stopPropagation()}>
          <h2>サウンド設定</h2>
          <div className="qbar">
            <span>再生</span>
            {SOUND_ORDER.map((s) => (
              <button key={s} className={sound === s ? 'on' : ''} onClick={() => onSetSound?.(s)}>{soundLabel(s)}</button>
            ))}
          </div>
          <label className="volrow"><span>BGM 音量 <b>{bgmVol}%</b></span>
            <input type="range" min={0} max={100} value={bgmVol} onChange={(e) => onSetBgmVol?.(Number(e.target.value))} />
          </label>
          <label className="volrow"><span>効果音 音量 <b>{seVol}%</b></span>
            <input type="range" min={0} max={100} value={seVol} onChange={(e) => onSetSeVol?.(Number(e.target.value))} />
          </label>
          <div className="sstyles">
            <span>BGM の曲</span>
            <div className="sstyle-grid">
              {BGM_STYLES.map((b) => (
                <button key={b.id} className={bgmStyle === b.id ? 'on' : ''} onClick={() => onSetBgmStyle?.(b.id)}>{b.label}</button>
              ))}
            </div>
          </div>
          <button onClick={() => setSoundModal(false)}>閉じる</button>
        </div></div>
      )}
    </div>
  );
}

export type SideChoice = Color | 'random';

const LEVELS: { id: CpuLevel; label: string; note: string }[] = [
  { id: 'beginner', label: '初級', note: 'のんびり対局' },
  { id: 'intermediate', label: '中級', note: '駒の損得と能力を考える' },
  { id: 'advanced', label: '上級', note: '先を読み、詰みを狙う' },
];

export function SoloSetup({ onBack, onStart, initialLevel }: {
  onBack: () => void; onStart: (level: CpuLevel, side: SideChoice) => void; initialLevel: CpuLevel;
}) {
  const [level, setLevel] = useState<CpuLevel>(initialLevel);
  const [side, setSide] = useState<SideChoice>('b');
  return (
    <div className="app page">
      <header><button className="back" onClick={onBack} aria-label="ホームへ">‹</button><h1>個人<span>プレー</span></h1><span /></header>
      <div className="scroll setup">
        <h3>CPUの強さ</h3>
        <div className="choices">
          {LEVELS.map((l) => (
            <button key={l.id} className={l.id === level ? 'on' : ''} onClick={() => setLevel(l.id)}><b>{l.label}</b><small>{l.note}</small></button>
          ))}
        </div>
        <h3>あなたの手番</h3>
        <div className="choices">
          <button className={side === 'b' ? 'on' : ''} onClick={() => setSide('b')}><b>先手</b><small>先に指す</small></button>
          <button className={side === 'w' ? 'on' : ''} onClick={() => setSide('w')}><b>後手</b><small>あとに指す</small></button>
          <button className={side === 'random' ? 'on' : ''} onClick={() => setSide('random')}><b>ランダム</b><small>おまかせ</small></button>
        </div>
        <button className="start" onClick={() => onStart(level, side)}>対局開始</button>
      </div>
    </div>
  );
}

const defaultServer = (): string => {
  try {
    const { protocol, host } = location;
    if (protocol === 'http:' || protocol === 'https:') return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}`;
  } catch { /* 無視 */ }
  return 'ws://localhost:8787';
};
const serverStore = {
  get: (): string => { try { return localStorage.getItem('cg.server') || defaultServer(); } catch { return defaultServer(); } },
  set: (v: string): void => { try { localStorage.setItem('cg.server', v); } catch { /* 無視 */ } },
};

export function VersusSetup({ onBack, onStartLocal, onStartOnline }: {
  onBack: () => void; onStartLocal: () => void;
  onStartOnline: (net: Net, seed: number, side: Color, pending: ServerMsg[], room?: { code?: string; token?: string }) => void;
}) {
  const [server, setServer] = useState(serverStore.get);
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const netRef = useRef<Net | null>(null);
  const started = useRef(false);
  useEffect(() => () => { if (!started.current) netRef.current?.close(); }, []);

  const reset = (text: string) => { netRef.current?.close(); netRef.current = null; setRoom(null); setBusy(false); setStatus(text); };
  const open = async (action: 'create' | 'join') => {
    if (action === 'join' && !/^\d{4}$/.test(code.trim())) { setStatus('4けたの部屋番号を入力してください'); return; }
    setBusy(true); setStatus('接続中…');
    try {
      const rawUrl = server.trim().replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://').replace(/\/+$/, '');
      if (rawUrl !== server) setServer(rawUrl);
      const net = await connect(rawUrl);
      netRef.current = net; serverStore.set(rawUrl);
      net.setOnClose(() => { if (!started.current) reset('接続が切れました'); });
      net.setHandler((m) => {
        if (m.t === 'created') { setRoom(m.code); setStatus('友だちの参加を待っています…'); }
        else if (m.t === 'start') {
          started.current = true;
          const buffered: ServerMsg[] = [];
          net.setHandler((x) => { buffered.push(x); }); // 画面が切り替わるまでに届いた手を取りこぼさない
          onStartOnline(net, m.seed, m.you, buffered, { code: m.code, token: m.token });
        } else if (m.t === 'error') {
          reset(m.reason === 'no-room' ? 'その番号の部屋がありません' : m.reason === 'full' ? 'その部屋はすでに満員です' : 'エラーが発生しました');
        }
      });
      net.send(action === 'create' ? { t: 'create' } : { t: 'join', code: code.trim() });
    } catch (e) { reset((e as Error).message); }
  };
  const cancel = () => { netRef.current?.send({ t: 'leave' }); reset(''); };

  return (
    <div className="app page">
      <header><button className="back" onClick={onBack} aria-label="ホームへ">‹</button><h1>対人<span>プレー</span></h1><span /></header>
      <div className="scroll setup">
        <div className="venue">
          <b>オンライン部屋</b>
          <small>部屋を作って番号を友だちに伝えると、別々の端末で対戦できます。先手・後手は自動で決まります。</small>
          {room ? (
            <>
              <div className="roomcode">{room}</div>
              <small>{status}</small>
              <button className="plain" onClick={cancel}>部屋を閉じる</button>
            </>
          ) : (
            <>
              <div className="row"><button disabled={busy} onClick={() => open('create')}>部屋を作る</button></div>
              <div className="row">
                <input inputMode="numeric" maxLength={4} placeholder="部屋番号（4けた）" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                <button disabled={busy} onClick={() => open('join')}>入る</button>
              </div>
              {status && <small className="warn">{status}</small>}
              <details>
                <summary>サーバーの設定</summary>
                <input className="url" value={server} onChange={(e) => setServer(e.target.value)} spellCheck={false} />
                <small>対戦用の中継サーバー（server/relay.mjs）の wss:// アドレスを入力してください。GitHub Pages 単体では中継サーバーが動いていないため接続できません。</small>
              </details>
            </>
          )}
        </div>
        <button className="venue" onClick={onStartLocal}>
          <b>同じ端末でふたり</b><small>1台のスマホを交互に操作して対戦します。先手が下側、後手が上側です。（コインは増えません）</small>
        </button>
      </div>
    </div>
  );
}
