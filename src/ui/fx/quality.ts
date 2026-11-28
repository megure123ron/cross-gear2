import type { Quality } from './engine.ts';

/** 豪華＝Canvasの専用演出、簡易＝名前だけ0.65秒、OFF＝演出なし */
export type FxMode = 'full' | 'lite' | 'off';
export const nextFxMode = (m: FxMode): FxMode => (m === 'full' ? 'lite' : m === 'lite' ? 'off' : 'full');
export const fxModeLabel = (m: FxMode): string => (m === 'full' ? '豪華' : m === 'lite' ? '簡易' : 'OFF');

/** 描画品質の手動設定（自動＝端末性能と視差軽減設定から決定） */
export type QualitySetting = 'auto' | Quality;
export const QUALITY_ORDER: QualitySetting[] = ['auto', 'high', 'mid', 'low'];
export const nextQualitySetting = (q: QualitySetting): QualitySetting =>
  QUALITY_ORDER[(QUALITY_ORDER.indexOf(q) + 1) % QUALITY_ORDER.length];
export const qualityLabel = (q: QualitySetting): string =>
  q === 'auto' ? '自動' : q === 'high' ? '高' : q === 'mid' ? '中' : '低';
export const parseQualitySetting = (raw: string | null | undefined): QualitySetting =>
  raw === 'low' || raw === 'mid' || raw === 'high' || raw === 'auto' ? raw : 'auto';

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function autoQuality(env?: { cores?: number; memory?: number; reducedMotion?: boolean }): Quality {
  if (env?.reducedMotion ?? prefersReducedMotion()) return 'low';
  const cores = env?.cores ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined) ?? 4;
  const mem = env?.memory ?? (typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory : undefined);
  if (cores <= 3 || (mem !== undefined && mem <= 2)) return 'low';
  return cores >= 6 ? 'high' : 'mid';
}

export function resolveQuality(setting: QualitySetting, env?: { cores?: number; memory?: number; reducedMotion?: boolean }): Quality {
  return setting === 'auto' ? autoQuality(env) : setting;
}
