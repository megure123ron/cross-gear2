import { chooseCpuStep } from '../engine/ai/index.ts';
import type { CpuLevel, CpuStep } from '../engine/ai/index.ts';
import type { CpuWorkerReq, CpuWorkerRes } from '../engine/ai/cpu.worker.ts';
import type { GameCore } from '../engine/game/index.ts';

let worker: Worker | null = null;
let workerDisabled = false;
let nextId = 1;
const pending = new Map<number, { resolve: (s: CpuStep) => void; reject: (e: unknown) => void }>();

function getWorker(): Worker | null {
  if (workerDisabled || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL('../engine/ai/cpu.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<CpuWorkerRes>) => {
      const { id, step, error } = e.data;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (step) entry.resolve(step);
      else entry.reject(new Error(error ?? 'cpu worker error'));
    };
    w.onerror = (err) => {
      workerDisabled = true;
      worker = null;
      for (const [, entry] of pending) entry.reject(err);
      pending.clear();
    };
    worker = w;
    return worker;
  } catch {
    workerDisabled = true;
    return null;
  }
}

/**
 * CPU の次の1手を非同期に計算する。
 * Web Worker が使えれば別スレッドで実行し、使えない環境（単一HTML等）ではメインスレッドへフォールバックする。
 */
export function thinkCpuStep(core: GameCore, level: CpuLevel, signal?: AbortSignal): Promise<CpuStep> {
  if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  const w = getWorker();
  if (!w) {
    return new Promise((resolve, reject) => {
      try {
        if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
        resolve(chooseCpuStep(core, level));
      } catch (e) {
        reject(e);
      }
    });
  }
  const id = nextId++;
  return new Promise<CpuStep>((resolve, reject) => {
    const onAbort = () => {
      pending.delete(id);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    pending.set(id, {
      resolve: (s) => { signal?.removeEventListener('abort', onAbort); resolve(s); },
      reject: (e) => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) { reject(e); return; }
        // Worker 実行に失敗した場合もメインスレッド計算へフォールバックする
        try { resolve(chooseCpuStep(core, level)); } catch (err) { reject(err); }
      },
    });
    w.postMessage({ id, core, level } satisfies CpuWorkerReq);
  });
}
