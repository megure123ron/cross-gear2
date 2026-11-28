// クロス棋ア 対人戦サーバー（中継のみ）。使い方: npm i ws && node server/relay.mjs
// 環境変数 PORT（既定 8787）。公開時は wss:// で配信できるホスティングに置いてください。
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8787);
const GRACE_MS = Number(process.env.GRACE_MS || 30_000);
const MAX_STEPS = Number(process.env.MAX_STEPS || 2000);
const server = createServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); });
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
/** @type {Map<string, {host: any, guest: any, hostToken?: string, guestToken?: string, started: boolean, steps: unknown[], hostGrace?: any, guestGrace?: any}>} */
const rooms = new Map();
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const mkToken = () => randomBytes(8).toString('hex');
const newCode = () => {
  for (let i = 0; i < 200; i++) {
    const c = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(c)) return c;
  }
  return null;
};
const clearTimers = (room) => {
  if (room.hostGrace) { clearTimeout(room.hostGrace); room.hostGrace = null; }
  if (room.guestGrace) { clearTimeout(room.guestGrace); room.guestGrace = null; }
};
const leave = (ws) => {
  const room = rooms.get(ws.room);
  if (!room) return;
  clearTimers(room);
  const peer = room.host === ws ? room.guest : room.host;
  if (peer) send(peer, { t: 'left' });
  rooms.delete(ws.room);
  ws.room = null;
};
const disconnect = (ws) => {
  const code = ws.room;
  const room = rooms.get(code);
  if (!room) return;
  if (!room.started) { leave(ws); return; }
  const role = room.host === ws ? 'host' : room.guest === ws ? 'guest' : null;
  if (!role) return;
  room[role] = null;
  ws.room = null;
  const peer = role === 'host' ? room.guest : room.host;
  if (!peer) { clearTimers(room); rooms.delete(code); return; }
  send(peer, { t: 'peer_lost', graceMs: GRACE_MS });
  const key = role === 'host' ? 'hostGrace' : 'guestGrace';
  if (room[key]) clearTimeout(room[key]);
  room[key] = setTimeout(() => {
    room[key] = null;
    if (room[role]) return;
    const other = role === 'host' ? room.guest : room.host;
    if (other) send(other, { t: 'left' });
    clearTimers(room);
    rooms.delete(code);
  }, GRACE_MS);
};

wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'create') {
      if (ws.room) leave(ws);
      const code = newCode();
      if (!code) return send(ws, { t: 'error', reason: 'busy' });
      rooms.set(code, { host: ws, guest: null, started: false, steps: [] });
      ws.room = code;
      send(ws, { t: 'created', code });
    } else if (m.t === 'join') {
      const code = String(m.code ?? '');
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'error', reason: 'no-room' });
      if (room.guest || room.host === ws) return send(ws, { t: 'error', reason: 'full' });
      room.guest = ws;
      room.started = true;
      room.hostToken = mkToken();
      room.guestToken = mkToken();
      ws.room = code;
      const seed = Math.floor(Math.random() * 2 ** 31);
      const hostColor = Math.random() < 0.5 ? 'b' : 'w';
      send(room.host, { t: 'start', seed, you: hostColor, code, token: room.hostToken });
      send(room.guest, { t: 'start', seed, you: hostColor === 'b' ? 'w' : 'b', code, token: room.guestToken });
    } else if (m.t === 'rejoin') {
      const code = String(m.code ?? '');
      const token = String(m.token ?? '');
      const room = rooms.get(code);
      if (!room || !room.started) return send(ws, { t: 'error', reason: 'no-room' });
      const role = token && token === room.hostToken ? 'host' : token && token === room.guestToken ? 'guest' : null;
      if (!role) return send(ws, { t: 'error', reason: 'no-room' });
      const key = role === 'host' ? 'hostGrace' : 'guestGrace';
      if (room[key]) { clearTimeout(room[key]); room[key] = null; }
      const prev = room[role];
      if (prev && prev !== ws) { prev.room = null; try { prev.close(); } catch {} }
      room[role] = ws;
      ws.room = code;
      const after = Math.max(0, Math.min(room.steps.length, Number(m.after) || 0));
      send(ws, { t: 'rejoined', steps: room.steps.slice(after) });
      const peer = role === 'host' ? room.guest : room.host;
      if (peer) send(peer, { t: 'peer_back' });
    } else if (m.t === 'act') {
      const room = rooms.get(ws.room);
      if (!room || (room.host !== ws && room.guest !== ws)) return;
      if (room.steps.length < MAX_STEPS) room.steps.push(m.step);
      send(room.host === ws ? room.guest : room.host, { t: 'act', step: m.step });
    } else if (m.t === 'resign') {
      const room = rooms.get(ws.room);
      if (!room || (room.host !== ws && room.guest !== ws)) return;
      send(room.host === ws ? room.guest : room.host, { t: 'resign' });
    } else if (m.t === 'leave') {
      const room = rooms.get(ws.room);
      if (room && (room.host === ws || room.guest === ws)) leave(ws);
    }
  });
  ws.on('close', () => disconnect(ws));
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 30000);

server.listen(PORT, () => console.log(`CROSS GEAR relay listening on :${PORT}`));
