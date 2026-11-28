/** 対人戦の通信。サーバーは「部屋を作る・入る・手を相手に中継する」だけで、ゲームの判定は両端末のエンジンが行う。 */
export type ServerMsg =
  | { t: 'created'; code: string }
  | { t: 'start'; seed: number; you: 'b' | 'w'; code?: string; token?: string }
  | { t: 'act'; step: unknown }
  | { t: 'rejoined'; steps: unknown[] }
  | { t: 'peer_lost'; graceMs?: number }
  | { t: 'peer_back' }
  | { t: 'resign' }
  | { t: 'error'; reason: string }
  | { t: 'left' };

export interface Net {
  readonly url: string;
  send(msg: Record<string, unknown>): void;
  close(): void;
  /** 設定した時点で、それまでに届いていたメッセージも順に渡す */
  setHandler(h: (m: ServerMsg) => void): void;
  setOnClose(h: () => void): void;
}

export function connect(url: string, timeoutMs = 6000): Promise<Net> {
  return new Promise((resolve, reject) => {
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { reject(new Error('サーバーのURLが正しくありません')); return; }
    const buffer: ServerMsg[] = [];
    let handler: ((m: ServerMsg) => void) | null = null;
    let onClose: (() => void) | null = null;
    let opened = false;
    const timer = setTimeout(() => { if (!opened) { ws.close(); reject(new Error('サーバーに接続できません')); } }, timeoutMs);
    ws.onopen = () => {
      opened = true; clearTimeout(timer);
      resolve({
        url,
        send: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); },
        close: () => ws.close(),
        setHandler: (h) => { handler = h; while (buffer.length) h(buffer.shift()!); },
        setOnClose: (h) => { onClose = h; },
      });
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try { m = JSON.parse(String(e.data)) as ServerMsg; } catch { return; }
      if (handler) handler(m); else buffer.push(m);
    };
    ws.onerror = () => { if (!opened) { clearTimeout(timer); reject(new Error('サーバーに接続できません')); } };
    ws.onclose = () => { clearTimeout(timer); if (!opened) reject(new Error('サーバーに接続できません')); else onClose?.(); };
  });
}
