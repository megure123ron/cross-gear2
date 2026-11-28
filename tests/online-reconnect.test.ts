import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';

function connectWs(url: string): Promise<{ ws: WebSocket; next: () => Promise<Record<string, unknown>> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const q: Record<string, unknown>[] = [];
    let waiter: ((m: Record<string, unknown>) => void) | null = null;
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw)) as Record<string, unknown>;
      if (waiter) { const w = waiter; waiter = null; w(m); } else q.push(m);
    });
    ws.on('open', () => resolve({
      ws,
      next: () => q.length ? Promise.resolve(q.shift()!) : new Promise((r) => { waiter = r; }),
    }));
    ws.on('error', reject);
  });
}

function closeWs(ws: WebSocket): Promise<void> {
  if (ws.readyState === WebSocket.CLOSED) return Promise.resolve();
  return new Promise((resolve) => {
    ws.once('close', () => resolve());
    ws.close();
  });
}

async function startRelay(port: number, extraEnv: Record<string, string> = {}) {
  const srv = spawn(process.execPath, ['server/relay.mjs'], {
    env: { ...process.env, PORT: String(port), ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise<void>((resolve, reject) => {
    srv.stdout.on('data', (d) => { if (String(d).includes('listening')) resolve(); });
    srv.stderr.on('data', (d) => reject(new Error(String(d))));
    setTimeout(() => reject(new Error('relay startup timeout')), 5000);
  });
  return srv;
}

test('relay: disconnect grace, repeated rejoin, guest disconnect, stale socket rejection, explicit leave', async () => {
  const port = 21000 + Math.floor(Math.random() * 5000);
  const url = `ws://127.0.0.1:${port}`;
  const srv = await startRelay(port);
  const sockets: WebSocket[] = [];
  try {
    const host = await connectWs(url); sockets.push(host.ws);
    host.ws.send(JSON.stringify({ t: 'create' }));
    const created = await host.next();
    assert.equal(created.t, 'created');
    const code = String(created.code);

    const guest = await connectWs(url); sockets.push(guest.ws);
    guest.ws.send(JSON.stringify({ t: 'join', code }));
    const [hStart, gStart] = await Promise.all([host.next(), guest.next()]);
    assert.equal(hStart.t, 'start');
    assert.equal(gStart.t, 'start');
    assert.equal(hStart.seed, gStart.seed);
    assert.ok(typeof hStart.token === 'string' && hStart.token.length > 0);
    assert.ok(typeof gStart.token === 'string' && gStart.token.length > 0);

    // 1手目を送信
    host.ws.send(JSON.stringify({ t: 'act', step: { kind: 'stop' } }));
    assert.deepEqual(await guest.next(), { t: 'act', step: { kind: 'stop' } });

    // host1 がまだ開いている状態で host2 が二重接続（rejoin）→ host1 からの操作は無視・切断される
    const host2 = await connectWs(url); sockets.push(host2.ws);
    host2.ws.send(JSON.stringify({ t: 'rejoin', code, token: hStart.token, after: 1 }));
    const [r1, b1] = await Promise.all([host2.next(), guest.next()]);
    assert.equal(r1.t, 'rejoined');
    assert.equal(b1.t, 'peer_back');
    if (host.ws.readyState === WebSocket.OPEN) {
      host.ws.send(JSON.stringify({ t: 'act', step: { kind: 'stale' } }));
      host.ws.send(JSON.stringify({ t: 'leave' }));
    }
    await new Promise((r) => setTimeout(r, 30));

    // 連続切断: host2 切断 → guest に peer_lost → host3 再接続 → guest に peer_back
    await closeWs(host2.ws);
    assert.equal((await guest.next()).t, 'peer_lost');
    guest.ws.send(JSON.stringify({ t: 'act', step: { kind: 'move', n: 2 } }));

    // 不正トークン拒否
    const bad = await connectWs(url); sockets.push(bad.ws);
    bad.ws.send(JSON.stringify({ t: 'rejoin', code, token: 'wrong', after: 1 }));
    assert.deepEqual(await bad.next(), { t: 'error', reason: 'no-room' });

    const host3 = await connectWs(url); sockets.push(host3.ws);
    host3.ws.send(JSON.stringify({ t: 'rejoin', code, token: hStart.token, after: 1 }));
    const [r2, b2] = await Promise.all([host3.next(), guest.next()]);
    assert.equal(r2.t, 'rejoined');
    assert.deepEqual(r2.steps, [{ kind: 'move', n: 2 }]);
    assert.equal(b2.t, 'peer_back');

    // ゲスト側切断 → ホストに peer_lost → ゲスト再接続 → ホストに peer_back
    await closeWs(guest.ws);
    assert.equal((await host3.next()).t, 'peer_lost');
    const guest2 = await connectWs(url); sockets.push(guest2.ws);
    guest2.ws.send(JSON.stringify({ t: 'rejoin', code, token: gStart.token, after: 2 }));
    const [gr, hb] = await Promise.all([guest2.next(), host3.next()]);
    assert.equal(gr.t, 'rejoined');
    assert.equal(hb.t, 'peer_back');

    // 明示退出（leave）→ guest2 に left が届く
    host3.ws.send(JSON.stringify({ t: 'leave' }));
    assert.equal((await guest2.next()).t, 'left');
  } finally {
    for (const s of sockets) try { s.close(); } catch {}
    srv.kill();
  }
});

test('relay: grace timeout rejects late rejoin, simultaneous disconnect cleans room, and MAX_STEPS caps history', async () => {
  const port = 26000 + Math.floor(Math.random() * 5000);
  const url = `ws://127.0.0.1:${port}`;
  const srv = await startRelay(port, { GRACE_MS: '500', MAX_STEPS: '3' });
  const sockets: WebSocket[] = [];
  try {
    // 1. 猶予期限切れ後の再接続拒否
    const h1 = await connectWs(url); sockets.push(h1.ws);
    h1.ws.send(JSON.stringify({ t: 'create' }));
    const code1 = String((await h1.next()).code);
    const g1 = await connectWs(url); sockets.push(g1.ws);
    g1.ws.send(JSON.stringify({ t: 'join', code: code1 }));
    const [hs1] = await Promise.all([h1.next(), g1.next()]);
    await closeWs(h1.ws);
    assert.equal((await g1.next()).t, 'peer_lost');
    assert.equal((await g1.next()).t, 'left');

    const late = await connectWs(url); sockets.push(late.ws);
    late.ws.send(JSON.stringify({ t: 'rejoin', code: code1, token: hs1.token, after: 0 }));
    assert.deepEqual(await late.next(), { t: 'error', reason: 'no-room' });

    // 2. MAX_STEPS=3 上限確認と双方同時切断時の部屋破棄
    const h2 = await connectWs(url); sockets.push(h2.ws);
    h2.ws.send(JSON.stringify({ t: 'create' }));
    const code2 = String((await h2.next()).code);
    const g2 = await connectWs(url); sockets.push(g2.ws);
    g2.ws.send(JSON.stringify({ t: 'join', code: code2 }));
    const [hs2] = await Promise.all([h2.next(), g2.next()]);

    for (let i = 1; i <= 4; i++) {
      h2.ws.send(JSON.stringify({ t: 'act', step: { n: i } }));
      await g2.next();
    }
    await closeWs(h2.ws);
    assert.equal((await g2.next()).t, 'peer_lost');
    const h2b = await connectWs(url); sockets.push(h2b.ws);
    h2b.ws.send(JSON.stringify({ t: 'rejoin', code: code2, token: hs2.token, after: 5 }));
    const [rejCap] = await Promise.all([h2b.next(), g2.next()]);
    assert.equal(rejCap.t, 'rejoined');
    assert.deepEqual(rejCap.steps, []); // after=5 でも上限3にクランプされ安全に空配列

    // 双方切断 → 部屋即破棄
    await Promise.all([closeWs(h2b.ws), closeWs(g2.ws)]);
    await new Promise((r) => setTimeout(r, 150));
    const afterBoth = await connectWs(url); sockets.push(afterBoth.ws);
    afterBoth.ws.send(JSON.stringify({ t: 'rejoin', code: code2, token: hs2.token, after: 0 }));
    assert.deepEqual(await afterBoth.next(), { t: 'error', reason: 'no-room' });
  } finally {
    for (const s of sockets) try { s.close(); } catch {}
    srv.kill();
  }
});
