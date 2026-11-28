import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ABILITIES, abilityInputs, buildModifiers, createGame, findPiece, listAbilities, performAbility, playMove,
  stopSequence, turnLegalMoves,
} from '../engine/game/index.ts';
import type { AbilityInput, AbilityStatus, GameCore } from '../engine/game/index.ts';
import { applyCpuStep } from '../engine/ai/index.ts';
import { thinkCpuStep } from './cpuClient.ts';
import type { CpuLevel, CpuStep } from '../engine/ai/index.ts';
import { isKingAttacked, opponent } from '../engine/shogi/index.ts';
import type { Color, HandKind, Move, Piece, Square } from '../engine/shogi/index.ts';
import { Board, Gauge, HandView, key } from './Board.tsx';
import type { Mark } from './Board.tsx';
import type { FxEvent } from './Fx.tsx';
import { fxInfo } from './fx/context.ts';
import type { Quality } from './fx/engine.ts';
import { fxModeLabel, qualityLabel } from './fx/quality.ts';
import { playAbilitySe, playSe } from './audio.ts';
import type { SoundMode } from './audio.ts';
import type { FxMode, QualitySetting } from './fx/quality.ts';

const FxPlayer = lazy(() => import('./fx/FxCanvas.tsx').then((m) => ({ default: m.FxPlayer })));
import { REASON, describeMove } from './labels.ts';
import { connect } from './net.ts';
import type { Net, ServerMsg } from './net.ts';
import { AbilityList } from './Rules.tsx';

type Flow =
  | { id: string; step: 'user'; userIds: number[] }
  | { id: string; step: 'input'; userId: number; options: AbilityInput[]; first?: Square };
type Sel = { t: 'sq'; r: number; c: number } | { t: 'hand'; kind: HandKind } | null;

export interface GameConfig {
  mode: 'cpu' | 'local' | 'online'; level: CpuLevel; side: Color; initialCore?: GameCore;
  /** オンライン対戦: 通信、両端末で共通の乱数の種、受信済みの未処理メッセージ */
  net?: Net; seed?: number; pending?: ServerMsg[]; roomCode?: string; roomToken?: string;
}

const same = (a: unknown, b: Square | undefined): boolean => !!a && !!b && (a as Square).r === b.r && (a as Square).c === b.c;
const nameOf = (id: string) => ABILITIES.find((a) => a.id === id)?.name ?? id;

const PROMPT: Record<string, string> = {
  wall: '壁を置く場所：隣り合う2マスを順にタップ', dragon_strike: '龍が走る横列：その列のマスをタップ',
  formation: '金の動きを与える味方をタップ', position_change: '交換する味方をタップ',
  royal_rush: '生け贄にする味方をタップ', fusion: '合体先のマスをタップ', shadow_clone: '影銀を召喚するマスをタップ',
};

export default function Game({ config, fxMode, onCycleFx, quality, qualitySetting = 'auto', onCycleQuality, sound = 'on', onCycleSound, onRematch, onExit, onFinish, onAbilityUsed }: {
  config: GameConfig; fxMode: FxMode; onCycleFx: () => void;
  quality?: Quality; qualitySetting?: QualitySetting; onCycleQuality?: () => void; sound?: SoundMode; onCycleSound?: () => void; onRematch?: () => void; onExit: () => void;
  onFinish: (outcome: 'win' | 'lose' | 'draw') => number;
  /** 自分が能力を使ったときの通知（ミッション・初回達成の集計用） */
  onAbilityUsed?: (abilityId: string) => void;
}) {
  const { mode, level, side, net } = config;
  const cpuSide: Color | null = mode === 'cpu' ? opponent(side) : null;
  const bottom: Color = mode === 'local' ? 'b' : side;
  const sideName = (c: Color) => (mode === 'local' ? (c === 'b' ? '先手' : '後手') : c === side ? 'あなた' : mode === 'cpu' ? 'CPU' : '相手');

  const [core, setCore] = useState<GameCore>(() => config.initialCore ?? createGame({ seed: config.seed ?? Math.floor(Math.random() * 2 ** 31) }));
  const [earned, setEarned] = useState<number | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [lastTo, setLastTo] = useState<string | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [fx, setFx] = useState<{ events: FxEvent[]; next: GameCore } | null>(null);
  const [promo, setPromo] = useState<Move[] | null>(null);
  const [msg, setMsg] = useState('');
  const [log, setLog] = useState('');
  const [thinking, setThinking] = useState(false);
  const [info, setInfo] = useState(false);
  const [peerLeft, setPeerLeft] = useState(false);
  const [peerLost, setPeerLost] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [desync, setDesync] = useState(false);
  const [resigned, setResigned] = useState<Color | null>(null);
  const [askResign, setAskResign] = useState(false);
  const netRef = useRef<Net | undefined>(net);
  const leavingRef = useRef(false);
  const stepCountRef = useRef(0);
  const queue = useRef<CpuStep[]>([]);
  const [tick, setTick] = useState(0);

  const me: Color = core.turn.player; // いま操作しているプレイヤー（対人では交互に変わる）
  const isHuman = !core.result && !resigned && (mode === 'local' || me === side);
  const busy = !!fx || thinking || reconnecting || peerLost;
  const moves = useMemo(() => (isHuman ? turnLegalMoves(core) : []), [core]);
  const abilities = useMemo(() => (isHuman ? listAbilities(core) : []), [core]);
  const selPiece: Piece | null = useMemo(() => {
    if (!isHuman || sel?.t !== 'sq') return null;
    const p = core.shogi.board[sel.r][sel.c];
    return p && p.owner === me && p.id !== undefined ? p : null;
  }, [isHuman, sel, core, me]);
  const visibleAbilities = useMemo(() => {
    if (!isHuman) return [];
    if (flow) return abilities.filter((s) => s.id === flow.id);
    if (!selPiece) return [];
    return abilities.filter((s, idx) =>
      s.userPieceIds.includes(selPiece.id!)
      || ABILITIES[idx].users.some((u) => u.kind === selPiece.kind && u.promoted === selPiece.promoted));
  }, [isHuman, flow, selPiece, abilities]);

  const commit = (next: GameCore, events: FxEvent[], movedTo?: Square | null) => {
    setSel(null); setFlow(null); setPromo(null);
    if (movedTo !== undefined) setLastTo(movedTo ? key(movedTo.r, movedTo.c) : null);
    if (events.length) {
      playAbilitySe(events[0].abilityId);
    } else if (movedTo) {
      const prevTarget = core.shogi.board[movedTo.r][movedTo.c];
      const nextTarget = next.shogi.board[movedTo.r][movedTo.c];
      if (prevTarget && prevTarget.owner !== core.turn.player) playSe('capture');
      else if (nextTarget?.promoted && core.shogi.board[movedTo.r][movedTo.c]?.promoted !== true) playSe('promote');
      else playSe('place');
    }
    if (!next.result && isKingAttacked(next.shogi.board, next.turn.player, buildModifiers(next))) {
      setTimeout(() => playSe('check'), 90);
    }
    if (fxMode !== 'off' && events.length) setFx({ events, next }); else setCore(next);
  };
  const finishFx = () => { if (fx) setCore(fx.next); setFx(null); };

  // CPU のターン: 1回につき1ステップ（能力・移動・途中終了）を Web Worker で非同期に実行し、演出が終わるとまた呼ばれる
  useEffect(() => {
    if (core.result || resigned || fx || core.turn.player !== cpuSide) return;
    setThinking(true);
    const ac = new AbortController();
    let cancelled = false;
    const wait = new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 450);
      ac.signal.addEventListener('abort', () => clearTimeout(t), { once: true });
    });
    Promise.all([wait, thinkCpuStep(core, level, ac.signal)])
      .then(([, step]) => {
        if (cancelled) return;
        const next = applyCpuStep(core, step);
        setLog(step.kind === 'move' ? `CPU ${describeMove(core.shogi, step.move, core.turn.player)}`
          : step.kind === 'ability' ? `CPU：${nameOf(step.abilityId)}` : 'CPU：移動を終了');
        setThinking(false);
        commit(next, step.kind === 'ability' ? [{ abilityId: step.abilityId, owner: core.turn.player, bottom, info: fxInfo(core, next, step.abilityId, step.userId, step.input) }] : [], step.kind === 'move' ? step.move.to : null);
      })
      .catch(() => {
        if (!cancelled) setThinking(false);
      });
    return () => { cancelled = true; ac.abort(); };
  }, [core, fx]);

  // オンライン: 相手の操作を受け取り、切断時は再接続を試みる
  useEffect(() => {
    if (!netRef.current) return;
    let alive = true;
    const bind = (conn: Net) => {
      const handle = (m: ServerMsg) => {
        if (!alive) return;
        if (m.t === 'act') { queue.current.push(m.step as CpuStep); setTick((t) => t + 1); }
        else if (m.t === 'rejoined') {
          setReconnecting(false);
          if (m.steps.length) { for (const s of m.steps) queue.current.push(s as CpuStep); setTick((t) => t + 1); }
        }
        else if (m.t === 'peer_lost') setPeerLost(true);
        else if (m.t === 'peer_back') setPeerLost(false);
        else if (m.t === 'error' && m.reason === 'no-room') { setReconnecting(false); setPeerLeft(true); }
        else if (m.t === 'resign') { setResigned(opponent(side)); }
        else if (m.t === 'left') { setReconnecting(false); setPeerLost(false); setPeerLeft(true); }
      };
      conn.setHandler(handle);
      conn.setOnClose(() => {
        if (!alive || leavingRef.current) return;
        if (!config.roomCode || !config.roomToken) { setPeerLeft(true); return; }
        setReconnecting(true);
        const tryReconnect = async () => {
          for (const waitMs of [1200, 2500, 4000]) {
            await new Promise((r) => setTimeout(r, waitMs));
            if (!alive || leavingRef.current) return;
            try {
              const nextNet = await connect(conn.url);
              if (!alive || leavingRef.current) { nextNet.close(); return; }
              conn.setHandler(() => {});
              conn.setOnClose(() => {});
              netRef.current = nextNet;
              bind(nextNet);
              nextNet.send({ t: 'rejoin', code: config.roomCode, token: config.roomToken, after: stepCountRef.current });
              return;
            } catch { /* 再試行 */ }
          }
          if (alive && !leavingRef.current) { setReconnecting(false); setPeerLeft(true); }
        };
        void tryReconnect();
      });
    };
    bind(netRef.current);
    for (const m of config.pending ?? []) {
      if (m.t === 'act') { queue.current.push(m.step as CpuStep); setTick((t) => t + 1); }
      else if (m.t === 'left') setPeerLeft(true);
    }
    return () => { alive = false; netRef.current?.setHandler(() => {}); netRef.current?.setOnClose(() => {}); };
  }, []);
  useEffect(() => {
    if (mode !== 'online' || fx || core.result || core.turn.player === side) return;
    const step = queue.current.shift();
    if (!step) return;
    try {
      const next = applyCpuStep(core, step);
      stepCountRef.current += 1;
      setLog(step.kind === 'move' ? `相手 ${describeMove(core.shogi, step.move, core.turn.player)}`
        : step.kind === 'ability' ? `相手：${nameOf(step.abilityId)}` : '相手：移動を終了');
      commit(next, step.kind === 'ability' ? [{ abilityId: step.abilityId, owner: core.turn.player, bottom, info: fxInfo(core, next, step.abilityId, step.userId, step.input) }] : [], step.kind === 'move' ? step.move.to : null);
    } catch { setDesync(true); }
  }, [core, fx, tick]);
  const sendStep = (step: CpuStep) => { if (mode === 'online') { stepCountRef.current += 1; netRef.current?.send({ t: 'act', step }); } };
  const leave = () => { leavingRef.current = true; if (netRef.current) { netRef.current.send({ t: 'leave' }); netRef.current.close(); } onExit(); };

  // 対局が終わったらコインを受け取る（1回だけ）
  useEffect(() => {
    if ((!core.result && !resigned) || fx || earned !== null) return;
    const outcome = resigned
      ? (mode === 'local' ? 'win' : resigned === side ? 'lose' : 'win')
      : core.result!.type === 'draw' ? 'draw' : mode === 'local' ? 'win' : core.result!.winner === side ? 'win' : 'lose';
    playSe(outcome);
    setEarned(onFinish(outcome));
  }, [core.result, resigned, fx]);

  const marks = useMemo(() => {
    const m: Record<string, Mark> = {};
    if (flow?.step === 'user') {
      for (const id of flow.userIds) { const f = findPiece(core, id); if (f) m[key(f.sq.r, f.sq.c)] = 'pick'; }
    } else if (flow?.step === 'input') {
      for (const o of flow.options) {
        const id = (o.targetId ?? o.sacrificeId) as number | undefined;
        if (id !== undefined) { const f = findPiece(core, id); if (f) m[key(f.sq.r, f.sq.c)] = 'target'; }
        else if (o.dest) m[key((o.dest as Square).r, (o.dest as Square).c)] = 'target';
        else if (o.a && o.b) {
          const a = o.a as Square, b = o.b as Square;
          if (!flow.first) { m[key(a.r, a.c)] = 'target'; m[key(b.r, b.c)] = 'target'; }
          else if (same(a, flow.first)) m[key(b.r, b.c)] = 'target';
          else if (same(b, flow.first)) m[key(a.r, a.c)] = 'target';
        }
      }
      if (flow.first) m[key(flow.first.r, flow.first.c)] = 'first';
    } else if (sel) {
      for (const mv of moves) {
        if (sel.t === 'sq' ? mv.type === 'move' && mv.from.r === sel.r && mv.from.c === sel.c : mv.type === 'drop' && mv.kind === sel.kind)
          m[key(mv.to.r, mv.to.c)] = 'dest';
      }
    }
    return m;
  }, [core, flow, sel, moves]);

  const run = (id: string, userId: number, input: AbilityInput) => {
    try {
      const next = performAbility(core, id, userId, input);
      sendStep({ kind: 'ability', abilityId: id, userId, input });
      onAbilityUsed?.(id);
      setLog(`${sideName(me)}：${nameOf(id)}`); setMsg('');
      commit(next, [{ abilityId: id, owner: me, bottom, info: fxInfo(core, next, id, userId, input) }]);
    } catch (e) { setMsg(String((e as Error).message)); setFlow(null); }
  };
  const beginInput = (id: string, userId: number) => {
    const options = abilityInputs(core, id, userId);
    if (options.length === 0) { setFlow(null); setMsg('使える対象がありません'); return; }
    if (options.length === 1 && Object.keys(options[0]).length === 0) { run(id, userId, {}); return; }
    setFlow({ id, step: 'input', userId, options });
    setMsg(PROMPT[id] ?? '対象を選んでください');
  };
  const onAbility = (s: AbilityStatus) => {
    if (busy || !isHuman) return;
    if (!s.usable) { setMsg(`${s.name}：${REASON[s.reason ?? ''] ?? '使えません'}`); return; }
    const pickedId = selPiece?.id !== undefined && s.userPieceIds.includes(selPiece.id) ? selPiece.id : undefined;
    setSel(null);
    if (pickedId !== undefined) beginInput(s.id, pickedId);
    else if (s.userPieceIds.length > 1) { setFlow({ id: s.id, step: 'user', userIds: s.userPieceIds }); setMsg('能力を使う駒をタップ'); }
    else beginInput(s.id, s.userPieceIds[0]);
  };
  const doMove = (m: Move) => {
    sendStep({ kind: 'move', move: m });
    setLog(`${sideName(me)} ${describeMove(core.shogi, m, me)}`); setMsg('');
    commit(playMove(core, m), [], m.to);
  };

  const onCell = (r: number, c: number) => {
    if (busy || !isHuman) return;
    const here = { r, c };
    if (flow?.step === 'user') {
      const p = core.shogi.board[r][c];
      if (p?.id !== undefined && flow.userIds.includes(p.id)) beginInput(flow.id, p.id);
      return;
    }
    if (flow?.step === 'input') {
      if (flow.options[0]?.a) { // 壁: 隣り合う2マスを順に選ぶ
        if (!flow.first) {
          if (flow.options.some((o) => same(o.a, here) || same(o.b, here))) setFlow({ ...flow, first: here });
        } else if (same(flow.first, here)) setFlow({ ...flow, first: undefined });
        else {
          const o = flow.options.find((x) => (same(x.a, flow.first) && same(x.b, here)) || (same(x.b, flow.first) && same(x.a, here)));
          if (o) run(flow.id, flow.userId, o);
        }
        return;
      }
      const o = flow.options.find((x) => {
        const id = (x.targetId ?? x.sacrificeId) as number | undefined;
        if (id !== undefined) return same(findPiece(core, id)?.sq, here);
        if (x.dest) return same(x.dest, here);
        return x.row === r;
      });
      if (o) run(flow.id, flow.userId, o);
      return;
    }
    if (sel) {
      const cand = moves.filter((m) =>
        (sel.t === 'sq' ? m.type === 'move' && m.from.r === sel.r && m.from.c === sel.c : m.type === 'drop' && m.kind === sel.kind)
        && m.to.r === r && m.to.c === c);
      if (cand.length === 1) { doMove(cand[0]); return; }
      if (cand.length > 1) { setPromo(cand); return; }
    }
    const p = core.shogi.board[r][c];
    if (p && p.owner === me && moves.some((m) => m.type === 'move' && m.from.r === r && m.from.c === c)) setSel({ t: 'sq', r, c });
    else setSel(null);
  };
  const onHand = (kind: HandKind) => {
    if (busy || !isHuman || flow) return;
    if (moves.some((m) => m.type === 'drop' && m.kind === kind)) setSel({ t: 'hand', kind });
  };

  const seq = core.turn.sequence;
  const canStop = isHuman && !busy && !!seq && seq.made >= 1;
  const inCheck = isHuman && isKingAttacked(core.shogi.board, me, buildModifiers(core));
  const status = core.result ? '対局終了' : thinking ? 'CPU考え中…' : !isHuman ? (mode === 'online' ? '相手のターンです' : 'CPUのターン')
    : seq?.kind === 'royal_command' ? (seq.made === 0 ? '玉を1回動かしてください' : `追加移動 ${seq.made}/2（駒取り不可・玉は動かせません）`)
    : seq && seq.made >= 1 ? '2回目の移動（駒取り不可）。ここで終了もできます'
    : inCheck ? '王手されています！' : `${sideName(me)}のターン`;

  const r = core.result;
  const winnerAfterResign = resigned ? opponent(resigned) : null;
  const headline = resigned
    ? (mode === 'local' ? `${sideName(winnerAfterResign!)}の勝ち！` : winnerAfterResign === side ? '相手の投了！あなたの勝ち！' : '投了しました')
    : !r ? null : r.type === 'draw' ? '千日手　引き分け'
    : mode === 'local' ? `${sideName(r.winner)}の勝ち！` : r.winner === side ? 'あなたの勝ち！' : `${sideName(r.winner)}の勝ち`;
  const top = opponent(bottom);

  return (
    <div className="app game">
      <header>
        <button className="back" onClick={leave} aria-label="ホームへ">‹</button>
        <h1>CROSS<span>GEAR</span></h1>
        <div className="hbtns">
          <button onClick={() => setInfo(true)}>能力</button>
          <button onClick={onCycleFx}>演出 {fxModeLabel(fxMode)}</button>
          {onCycleQuality && <button onClick={onCycleQuality} aria-label="描画品質">画質 {qualityLabel(qualitySetting)}</button>}
          {onCycleSound && <button className="sbtn" onClick={onCycleSound} aria-label="サウンド">音 {sound === 'off' ? 'OFF' : 'ON'}</button>}
        </div>
      </header>

      <section className="side">
        <HandView core={core} owner={top} title={sideName(top)} selected={null} onPick={() => {}} enabled={false} />
        <Gauge value={core.gauge[top]} label={sideName(top)} />
      </section>
      <Board core={core} bottom={bottom} marks={marks} selected={sel?.t === 'sq' ? key(sel.r, sel.c) : null} lastTo={lastTo} onCell={onCell} />
      <section className="side">
        <HandView core={core} owner={bottom} title={sideName(bottom)} selected={sel?.t === 'hand' && me === bottom ? sel.kind : null}
          onPick={onHand} enabled={isHuman && !busy && !flow && me === bottom} />
        <Gauge value={core.gauge[bottom]} label={sideName(bottom)} />
      </section>
      {mode === 'local' && isHuman && me !== bottom && (
        <section className="side"><HandView core={core} owner={me} title={`${sideName(me)}（操作中）`} selected={sel?.t === 'hand' ? sel.kind : null} onPick={onHand} enabled={!busy && !flow} /></section>
      )}
      <div className={`status ${inCheck ? 'check' : ''}`}>{msg || status}</div>
      <div className="log">{log}</div>
      <div className="actions">
        {canStop && <button className="stop" onClick={() => { sendStep({ kind: 'stop' }); commit(stopSequence(core), []); }}>ここで終了</button>}
        {flow && <button onClick={() => { setFlow(null); setMsg(''); }}>能力をやめる</button>}
        {!core.result && !resigned && !fx && <button onClick={() => setAskResign(true)}>投了</button>}
      </div>
      <nav className="abilities">
        {!isHuman ? <span className="wait">{core.result ? '対局は終了しました' : mode === 'online' ? '相手のターンです' : 'CPUのターンです'}</span>
          : visibleAbilities.length > 0 ? visibleAbilities.map((s) => (
            <button key={s.id} className={`ab ${s.usable ? '' : 'off'} ${flow?.id === s.id ? 'on' : ''}`} onClick={() => onAbility(s)}>
              <span>{s.name}</span><b>{s.cost}</b>
            </button>
          ))
          : <span className="wait">{selPiece ? 'この駒に使える能力はありません' : '駒をタップすると使える能力が表示されます'}</span>}
      </nav>

      {fx && <Suspense fallback={null}><FxPlayer events={fx.events} mode={fxMode} quality={quality} onDone={finishFx} /></Suspense>}
      {promo && (
        <div className="modal"><div className="card">
          <p>成りますか？</p>
          <button onClick={() => doMove(promo.find((m) => m.type === 'move' && m.promote)!)}>成る</button>
          <button onClick={() => doMove(promo.find((m) => m.type === 'move' && !m.promote)!)}>成らない</button>
        </div></div>
      )}
      {headline && !fx && (
        <div className="modal"><div className="card result">
          <h2>{headline}</h2>
          {r?.type === 'win' && <p>{r.reason === 'checkmate' ? '詰み' : '指せる手なし'}</p>}
          {earned !== null && earned > 0 && <p className="coin-get">コイン +{earned}</p>}
          {onRematch && <button onClick={() => { playSe('tap'); onRematch(); }}>もう1局</button>}
          <button className={onRematch ? 'plain' : ''} onClick={leave}>ホームへ</button>
        </div></div>
      )}
      {askResign && !core.result && !resigned && (
        <div className="modal" onClick={() => setAskResign(false)}><div className="card" onClick={(e) => e.stopPropagation()}>
          <p>投了しますか？</p>
          <button onClick={() => { setAskResign(false); const loser = mode === 'local' ? me : side; if (mode === 'online') netRef.current?.send({ t: 'resign' }); setResigned(loser); }}>投了する</button>
          <button className="plain" onClick={() => setAskResign(false)}>続ける</button>
        </div></div>
      )}
      {(peerLeft || desync) && !core.result && (
        <div className="modal"><div className="card result">
          <h2>{desync ? '同期エラー' : '相手が退出しました'}</h2>
          <p>{desync ? '盤面がずれたため対局を終了します。' : '対局を終了します。'}</p>
          <button onClick={leave}>ホームへ</button>
        </div></div>
      )}
      {!peerLeft && !desync && !core.result && (reconnecting || peerLost) && (
        <div className="modal"><div className="card result">
          <h2>{reconnecting ? '再接続中…' : '相手の接続が切れました'}</h2>
          <p>{reconnecting ? 'サーバーへ再接続しています。' : '相手の再接続を待っています（最大30秒）。'}</p>
          <button onClick={leave}>ホームへ</button>
        </div></div>
      )}
      {info && (
        <div className="modal" onClick={() => setInfo(false)}><div className="card info" onClick={(e) => e.stopPropagation()}>
          <h2>能力一覧</h2>
          <AbilityList />
          <button className="close" onClick={() => setInfo(false)}>閉じる</button>
        </div></div>
      )}
    </div>
  );
}
