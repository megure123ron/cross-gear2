import { chooseCpuStep } from './cpu.ts';
import type { CpuLevel, CpuStep } from './cpu.ts';
import type { GameCore } from '../game/index.ts';

export interface CpuWorkerReq { id: number; core: GameCore; level: CpuLevel }
export interface CpuWorkerRes { id: number; step?: CpuStep; error?: string }

self.onmessage = (e: MessageEvent) => {
  const { id, core, level } = e.data as CpuWorkerReq;
  try {
    const step = chooseCpuStep(core, level);
    (self as unknown as Worker).postMessage({ id, step } satisfies CpuWorkerRes);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : String(err) } satisfies CpuWorkerRes);
  }
};
