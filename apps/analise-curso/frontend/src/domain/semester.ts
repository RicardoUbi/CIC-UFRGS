import type { SemPer, Semestre } from '../api/types';

/** Semestre como número monotônico: 2026/2 -> 2026*2 + 1 = 4053. */
export function toIdx(ano: number, per: number): number {
  return ano * 2 + (per - 1);
}

export function fromIdx(i: number): Semestre {
  return { ano: Math.floor(i / 2), per: ((i % 2) + 1) as SemPer };
}

export function fmtSem(i: number): string {
  const s = fromIdx(i);
  return `${s.ano}/${s.per}`;
}

export const SEM_PATTERN = /^\d{4}\/[12]$/;

export function isValidSem(value: string): boolean {
  return SEM_PATTERN.test(value.trim());
}

/** '2025/2' -> índice. Retorna NaN se inválido. */
export function parseSem(str: string): number {
  const [a, p] = String(str).trim().split('/').map(Number);
  if (!Number.isInteger(a) || (p !== 1 && p !== 2)) return Number.NaN;
  return toIdx(a, p);
}

export function semIdxOf(str: string): number {
  const idx = parseSem(str);
  return Number.isFinite(idx) ? idx : Number.MAX_SAFE_INTEGER;
}
