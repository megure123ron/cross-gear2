import { Suspense, lazy, useState } from 'react';
import { ABILITIES } from '../engine/game/index.ts';
import { orientedDef } from '../engine/shogi/index.ts';
import type { BaseKind } from '../engine/shogi/index.ts';
import { sampleInfo } from './fx/context.ts';
import type { Quality } from './fx/engine.ts';

const FxPlayer = lazy(() => import('./fx/FxCanvas.tsx').then((m) => ({ default: m.FxPlayer })));
import { ABILITY_DESC, pieceLabel } from './labels.ts';

const usersText = (a: (typeof ABILITIES)[number]) =>
  a.users.map((u) => pieceLabel({ kind: u.kind, promoted: u.promoted, owner: 'b' })).join('・');

export function AbilityList() {
  return (
    <ul className="alist">
      {ABILITIES.map((a) => (
        <li key={a.id}>
          <b>{a.name}</b><em>ゲージ{a.cost}</em><span className="who">{usersText(a)}</span>
          <small>{ABILITY_DESC[a.id]}</small>
        </li>
      ))}
    </ul>
  );
}

/** 先手視点（上が前）の動き方の図。大きく動ける方向は端まで線で示す */
export function MoveDiagram({ kind, promoted }: { kind: BaseKind; promoted: boolean }) {
  const N = 7, C = 3;
  const mark = Array.from({ length: N }, () => Array<'' | 'step' | 'slide' | 'jump'>(N).fill(''));
  const def = orientedDef({ owner: 'b', kind, promoted });
  for (const [dr, dc] of def.steps) mark[C + dr][C + dc] = 'step';
  for (const [dr, dc] of def.jumps) if (C + dr >= 0 && C + dr < N && C + dc >= 0 && C + dc < N) mark[C + dr][C + dc] = 'jump';
  for (const [dr, dc] of def.slides)
    for (let k = 1; k < N; k++) {
      const r = C + dr * k, c = C + dc * k;
      if (r < 0 || r >= N || c < 0 || c >= N) break;
      mark[r][c] = 'slide';
    }
  return (
    <div className="diagram">
      {mark.map((row, r) => row.map((m, c) => (
        <i key={`${r},${c}`} className={`${m} ${r === C && c === C ? 'me' : ''}`}>{r === C && c === C ? pieceLabel({ kind, promoted, owner: 'b' }) : ''}</i>
      )))}
    </div>
  );
}

const PIECES: { kind: BaseKind; promoted: boolean; note: string }[] = [
  { kind: 'P', promoted: false, note: '前に1マス。' },
  { kind: 'L', promoted: false, note: '前にまっすぐ何マスでも。' },
  { kind: 'N', promoted: false, note: '前に2マス＋横に1マスへ跳ぶ（駒を飛び越せる）。' },
  { kind: 'S', promoted: false, note: '前3方向と、斜め後ろに1マス。' },
  { kind: 'G', promoted: false, note: '前3方向と、横、後ろに1マス。' },
  { kind: 'B', promoted: false, note: '斜めに何マスでも。' },
  { kind: 'R', promoted: false, note: '縦横に何マスでも。' },
  { kind: 'K', promoted: false, note: '全方向に1マス。' },
  { kind: 'P', promoted: true, note: 'と金。金と同じ動き。' },
  { kind: 'L', promoted: true, note: '成香。金と同じ動き。' },
  { kind: 'N', promoted: true, note: '成桂。金と同じ動き。' },
  { kind: 'S', promoted: true, note: '成銀。金と同じ動き。' },
  { kind: 'B', promoted: true, note: '馬。角の動き＋縦横に1マス。' },
  { kind: 'R', promoted: true, note: '龍。飛車の動き＋斜めに1マス。' },
  { kind: 'U', promoted: false, note: '馬龍。馬と龍の合体駒。飛車＋角の動き。成らない・分離できない。取られると相手は飛車と角を持ち駒にする。' },
  { kind: 'Z', promoted: false, note: '影銀。成銀が召喚する。銀と同じ動きだが駒を取れず、取られると消える（持ち駒にならない）。能力は使えず、対象にもできない。' },
];

export function PieceGuide() {
  return (
    <div className="pguide">
      {PIECES.map((p) => {
        const abs = ABILITIES.filter((a) => a.users.some((u) => u.kind === p.kind && u.promoted === p.promoted));
        return (
          <div className="pcard" key={`${p.kind}${p.promoted}`}>
            <MoveDiagram kind={p.kind} promoted={p.promoted} />
            <div className="pinfo">
              <h4>{pieceLabel({ kind: p.kind, promoted: p.promoted, owner: 'b' })}<small>{p.kind === 'K' ? '玉／王' : ''}</small></h4>
              <p>{p.note}</p>
              {abs.map((a) => (
                <div className="pab" key={a.id}><b>{a.name}</b><em>ゲージ{a.cost}</em><small>{ABILITY_DESC[a.id]}</small></div>
              ))}
              {p.kind === 'R' && p.promoted && <div className="pab"><b>馬龍への融合</b><small>隣接する馬と合体できます（馬側の能力）。</small></div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const RULES: { h: string; items: string[] }[] = [
  { h: '基本', items: [
    '9×9の盤で、初期配置・駒の動き・成り・持ち駒・王手・詰みは通常の将棋と同じです。',
    '二歩・打ち歩詰めは反則。同じ局面（盤面・持ち駒・ゲージ・効果が同じ）が4回出たら引き分けです。',
    '詰みで勝ちです。ただし「能力を使って王手を逃れられる」ときは詰みになりません。',
  ] },
  { h: 'ゲージと能力', items: [
    'ゲージは最初2、最大5。各自の2ターン目から、自分のターン開始時に+1されます。',
    '能力にはコスト（ゲージ）があり、足りないと使えません。盤上にその駒がいれば使えます。',
    '能力は原則1ターンに1回。リリース（コスト0）だけは別枠で併用できます。',
    '能力は「動かす前」に使います。使ったあと、ルールに従って駒を動かします。',
  ] },
  { h: '能力のタイプ', items: [
    '強化型：そのターンだけ、選んだ駒の動きを強くします（動かせるのはその駒だけ）。',
    '移動型：能力自体が移動になるもの（ポジションチェンジ・融合・ロイヤル系）。',
    '場に残る型：壁・足跡・封印。壁と足跡は使った人の次のターン開始まで、封印は相手の次の1ターンの間だけ残ります。',
  ] },
  { h: '壁・足跡・封印', items: [
    '壁：隣り合う2マスの間に1枚。両者の駒が通れません（桂の跳躍は別）。斜め移動は、角を挟む2辺が両方壁のときだけ遮られます。',
    '足跡：足跡のマスには駒が入れず、足跡の上の駒は動けません（玉は例外）。',
    '封印：封印された駒は能力を使えません（移動と駒取りは普通にできます）。',
  ] },
  { h: '複数回動く能力', items: [
    'ダブルジャンプ・ロイヤルラッシュ・ロイヤルコマンドは、途中で「ここで終了」できます。2回目以降は駒を取れません。',
  ] },
];

export function RuleText() {
  return (
    <div className="rules">
      {RULES.map((s) => (
        <section key={s.h}><h3>{s.h}</h3><ul>{s.items.map((t) => <li key={t}>{t}</li>)}</ul></section>
      ))}
    </div>
  );
}

const PREVIEW = ABILITIES.map((a) => a.id);

export function RulesPage({ onBack, quality }: { onBack: () => void; quality?: Quality }) {
  const [tab, setTab] = useState<'rule' | 'piece' | 'ability' | 'fx'>('rule');
  const [fx, setFx] = useState<string | null>(null);
  const tabs: [typeof tab, string][] = [['rule', 'ルール'], ['piece', '駒と動き'], ['ability', '能力一覧'], ['fx', '演出']];
  return (
    <div className="app page">
      <header><button className="back" onClick={onBack} aria-label="ホームへ">‹</button><h1>ルール<span>と駒・能力</span></h1><span /></header>
      <div className="tabs">{tabs.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}</div>
      <div className="scroll">
        {tab === 'rule' && <RuleText />}
        {tab === 'piece' && <PieceGuide />}
        {tab === 'ability' && <AbilityList />}
        {tab === 'fx' && (
          <div className="previews">
            <p className="hint">タップすると演出を再生します。</p>
            {PREVIEW.map((id) => <button key={id} onClick={() => setFx(id)}>{ABILITIES.find((a) => a.id === id)?.name}</button>)}
          </div>
        )}
      </div>
      {fx && <Suspense fallback={null}><FxPlayer events={[{ abilityId: fx, owner: 'b', bottom: 'b', info: sampleInfo(fx) }]} mode="full" quality={quality} onDone={() => setFx(null)} /></Suspense>}
    </div>
  );
}
