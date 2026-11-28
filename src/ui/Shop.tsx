import { Suspense, lazy, useState } from 'react';
import { PT_COST } from './economy.ts';
import { MAT_LABEL } from './skins.ts';
import { COST_ONE, COST_TEN, REFUND, RARITY_COLOR, SKINS, CAT_LABEL, rollSkin, skinById, skinVars } from './skins.ts';
import type { Cat, Skin } from './skins.ts';
import type { Profile } from './profile.ts';
import { PieceView } from './Board.tsx';
import { playSe } from './audio.ts';
import type { Quality } from './fx/engine.ts';
import type { FxMode } from './fx/quality.ts';

const GachaFx = lazy(() => import('./fx/GachaFx.tsx').then((m) => ({ default: m.GachaFx })));

/** 盤＋駒のミニ見本。実際の対局と同じ CSS 変数で描く */
export function SkinPreview({ board, piece, label }: { board: Skin; piece: Skin; label?: string }) {
  const pv = (kind: 'P' | 'S' | 'K', owner: 'b' | 'w', promoted = false) => <PieceView piece={{ owner, kind, promoted }} bottom="b" />;
  return (
    <div className="mini-wrap" style={skinVars(board, piece)}>
      <div className="board-wrap mini-board">
        <div className="board">
          <div className="grid">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div className="cell" key={i}>{i === 1 ? pv('P', 'w') : i === 4 ? pv('S', 'b', true) : i === 7 ? pv('K', 'b') : null}</div>
            ))}
          </div>
          <i className="orn" />
        </div>
      </div>
      {label && <span className="mini-label">{label}</span>}
    </div>
  );
}

interface Pull { skin: Skin; isNew: boolean }

export function ShopPage({ profile, update, onBack, onPull, onExchange, fxMode, quality }: {
  profile: Profile; update: (f: (p: Profile) => Profile) => void; onBack: () => void; fxMode: FxMode; quality?: Quality;
  /** 引いた後の状態と結果を渡す（pt・ミッション・達成報酬の精算はApp側） */
  onPull: (next: Profile, results: { id: string; rarity: string; isNew: boolean }[]) => void;
  onExchange: (skinId: string) => void;
}) {
  const [tab, setTab] = useState<'gacha' | 'collection'>('gacha');
  const [results, setResults] = useState<Pull[] | null>(null);
  /** 演出を再生中の結果（演出が終わってから一覧を見せる） */
  const [pending, setPending] = useState<Pull[] | null>(null);
  const [cat, setCat] = useState<Cat | 'all'>('all');
  const [sort, setSort] = useState<'default' | 'rarity' | 'owned'>('default');
  const [detail, setDetail] = useState<Skin | null>(null);
  const [exch, setExch] = useState(false);
  const pts = profile.eco?.pts ?? 0;

  const pull = (n: 1 | 10) => {
    const cost = n === 1 ? COST_ONE : COST_TEN;
    if (profile.coins < cost) return;
    const owned = new Set(profile.owned);
    const out: Pull[] = [];
    let refund = 0;
    for (let i = 0; i < n; i++) {
      const skin = rollSkin(Math.random, n === 10 && i === 9 ? 'SR' : undefined); // 10連の最後はSR以上確定
      const isNew = !owned.has(skin.id);
      if (isNew) owned.add(skin.id); else refund += REFUND[skin.rarity];
      out.push({ skin, isNew });
    }
    onPull({ ...profile, coins: profile.coins - cost + refund, owned: [...owned] }, out.map((r) => ({ id: r.skin.id, rarity: r.skin.rarity, isNew: r.isNew })));
    if (fxMode === 'off') setResults(out); else setPending(out);
  };
  const equip = (slot: 'board' | 'piece' | 'both', id: string) => {
    playSe('tap');
    update((p) => ({ ...p, board: slot === 'piece' ? p.board : id, piece: slot === 'board' ? p.piece : id }));
  };

  const rRank = { SSR: 0, SR: 1, R: 2, N: 3 } as const;
  const list = SKINS
    .filter((s) => (cat === 'all' || s.cat === cat) && (sort !== 'owned' || profile.owned.includes(s.id)))
    .sort((a, b) => sort === 'rarity' ? rRank[a.rarity] - rRank[b.rarity] : 0);
  const cur = { board: skinById(profile.board), piece: skinById(profile.piece) };

  return (
    <div className="app page">
      <header><button className="back" onClick={onBack} aria-label="ホームへ">‹</button><h1>スキン<span>・ガチャ</span></h1><div className="coins">◎ {profile.coins}</div></header>
      <div className="tabs">
        <button className={tab === 'gacha' ? 'on' : ''} onClick={() => setTab('gacha')}>ガチャ</button>
        <button className={tab === 'collection' ? 'on' : ''} onClick={() => setTab('collection')}>コレクション {profile.owned.length}/{SKINS.length}</button>
      </div>
      <div className="scroll">
        {tab === 'gacha' ? (
          <div className="gacha">
            <div className="gacha-box"><div className="gear" /><p>盤面と駒のスキンが出ます</p><small>N 55% / R 28% / SR 13% / SSR 4%（持っているものはコインに戻ります）</small></div>
            <div className="pulls">
              <button disabled={profile.coins < COST_ONE} onClick={() => pull(1)}>1回 <b>◎{COST_ONE}</b></button>
              <button disabled={profile.coins < COST_TEN} onClick={() => pull(10)}>10連 <b>◎{COST_TEN}</b><small>最後はSR以上確定</small></button>
            </div>
            <div className="ptbox">
              <span>ガチャpt <b>{pts}</b> / {PT_COST}</span>
              <button disabled={pts < PT_COST} onClick={() => setExch(true)}>未所持のSSRと交換</button>
            </div>
            <p className="hint">1回引くごとに1pt。{PT_COST}ptで、持っていないSSRを好きなものと交換できます。<br />コインは対局・ログイン・ミッションでもらえます。</p>
          </div>
        ) : (
          <>
            <div className="cats">
              {(['all', 'jp', 'cool', 'future', 'cute', 'nature', 'fantasy', 'pop', 'special'] as const).map((c) => (
                <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c === 'all' ? 'すべて' : CAT_LABEL[c]}</button>
              ))}
            </div>
            <div className="sorts" role="group" aria-label="並べ替え・絞り込み">
              {([['default', '標準'], ['rarity', 'レア度順'], ['owned', '所持のみ']] as const).map(([k, lb]) => (
                <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{lb}</button>
              ))}
            </div>
            <div className="equipped" key={`${profile.board}-${profile.piece}`}><SkinPreview board={cur.board} piece={cur.piece} /><div><b>いまの設定</b><small>盤：{cur.board.name}</small><small>駒：{cur.piece.name}</small></div></div>
            <div className="skin-grid">
              {list.map((s) => {
                const has = profile.owned.includes(s.id);
                return (
                  <button key={s.id} className={`skin ${has ? '' : 'locked'}`} onClick={() => has && setDetail(s)}>
                    <SkinPreview board={s} piece={s} />
                    <span className="sname">{has ? s.name : '？？？'}</span>
                    <em style={{ color: RARITY_COLOR[s.rarity] }}>{s.rarity}</em>
                    {has && (profile.board === s.id || profile.piece === s.id) && <i className="eq">{profile.board === s.id && profile.piece === s.id ? '使用中' : profile.board === s.id ? '盤' : '駒'}</i>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {pending && (() => {
        const order = ['N', 'R', 'SR', 'SSR'] as const;
        const best = pending.reduce((m, r) => (order.indexOf(r.skin.rarity) > order.indexOf(m) ? r.skin.rarity : m), 'N' as (typeof order)[number]);
        return <Suspense fallback={null}><GachaFx best={best} mode={fxMode} quality={quality} onDone={() => { setResults(pending); setPending(null); }} /></Suspense>;
      })()}
      {results && (
        <div className="modal" onClick={() => setResults(null)}><div className="card pullres" onClick={(e) => e.stopPropagation()}>
          <h2>獲得！</h2>
          <div className="pull-grid">
            {results.map((r, i) => (
              <div key={i} className={`pull r-${r.skin.rarity}`} style={{ animationDelay: `${i * 90}ms` }}>
                <SkinPreview board={r.skin} piece={r.skin} />
                <b>{r.skin.name}</b><em style={{ color: RARITY_COLOR[r.skin.rarity] }}>{r.skin.rarity}</em>
                <small>{r.isNew ? 'NEW!' : `重複 +${REFUND[r.skin.rarity]}`}</small>
              </div>
            ))}
          </div>
          <button onClick={() => setResults(null)}>OK</button>
        </div></div>
      )}
      {exch && (
        <div className="modal" onClick={() => setExch(false)}><div className="card pullres" onClick={(e) => e.stopPropagation()}>
          <h2>SSRと交換（{PT_COST}pt）</h2>
          <div className="pull-grid">
            {SKINS.filter((s) => s.rarity === 'SSR').map((s) => {
              const has = profile.owned.includes(s.id);
              return (
                <button key={s.id} className="pull" disabled={has} style={{ opacity: has ? 0.4 : 1 }} onClick={() => { onExchange(s.id); setExch(false); }}>
                  <SkinPreview board={s} piece={s} /><b>{s.name}</b><small>{has ? '所持済み' : '交換する'}</small>
                </button>
              );
            })}
          </div>
          <button onClick={() => setExch(false)}>閉じる</button>
        </div></div>
      )}
      {detail && (
        <div className="modal" onClick={() => setDetail(null)}><div className="card" onClick={(e) => e.stopPropagation()}>
          <h2>{detail.name}</h2>
          <small>{CAT_LABEL[detail.cat]} ／ <span style={{ color: RARITY_COLOR[detail.rarity] }}>{detail.rarity}</span> ／ 素材：{MAT_LABEL[detail.ext.mat]}</small>
          <div className="bigprev">
            <SkinPreview board={detail} piece={detail} />
            <div className="row">
              <div className="opt"><SkinPreview board={detail} piece={cur.piece} />盤だけ変える</div>
              <div className="opt"><SkinPreview board={cur.board} piece={detail} />駒だけ変える</div>
            </div>
          </div>
          <button onClick={() => { equip('both', detail.id); setDetail(null); }}>盤と駒の両方に使う</button>
          <button onClick={() => { equip('board', detail.id); setDetail(null); }}>盤だけに使う</button>
          <button onClick={() => { equip('piece', detail.id); setDetail(null); }}>駒だけに使う</button>
          <button className="plain" onClick={() => setDetail(null)}>閉じる</button>
        </div></div>
      )}
    </div>
  );
}
