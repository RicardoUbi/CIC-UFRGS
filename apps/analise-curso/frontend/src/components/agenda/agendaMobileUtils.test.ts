import { describe, expect, it } from 'vitest';
import type { BlocoAgenda } from '../../api/types';
import { posicionarBlocosDia } from '../../domain/agenda';
import {
  MOBILE_SCROLL_OFFSET,
  MOBILE_SLOT_HEIGHT,
  diaUtilAtual,
  metaBloco,
  posicaoInicialDia,
} from './agendaMobileUtils';

function bloco(overrides: Partial<BlocoAgenda> = {}): BlocoAgenda {
  return {
    id: 'b1',
    tipo: 'disciplina',
    dia: 1,
    inicio: '08:00',
    fim: '10:00',
    nome: 'Cálculo',
    cod: 'MAT001',
    responsavel: 'Profa. Fulana',
    local: 'Sala 101',
    observacao: '',
    ...overrides,
  };
}

describe('agendaMobileUtils', () => {
  it('maps weekdays and returns null on weekends', () => {
    expect(diaUtilAtual(new Date(2026, 0, 5))).toBe(1); // segunda
    expect(diaUtilAtual(new Date(2026, 0, 9))).toBe(5); // sexta
    expect(diaUtilAtual(new Date(2026, 0, 10))).toBeNull(); // sábado
    expect(diaUtilAtual(new Date(2026, 0, 11))).toBeNull(); // domingo
  });

  it('builds metadata according to block type', () => {
    expect(metaBloco(bloco())).toBe('MAT001 · Profa. Fulana');
    expect(metaBloco(bloco({ cod: undefined }))).toBe('Profa. Fulana');
    expect(metaBloco(bloco({ tipo: 'bolsa', cod: undefined, local: 'Lab' }))).toBe(
      'Profa. Fulana · Lab',
    );
    expect(metaBloco(bloco({ tipo: 'bolsa', responsavel: undefined, local: 'Lab' }))).toBe('Lab');
  });

  it('scrolls to the first block when the selected day is not today', () => {
    // 2026-01-10 é sábado: nenhum dia útil é "hoje".
    const agora = new Date(2026, 0, 10, 14, 0);
    const posicionados = posicionarBlocosDia([bloco({ inicio: '10:00', fim: '12:00' })]);
    const expected = ((10 * 60 - 7 * 60 - 30) / 30) * MOBILE_SLOT_HEIGHT - MOBILE_SCROLL_OFFSET;
    expect(posicaoInicialDia(1, agora, posicionados)).toBe(expected);
  });

  it('defaults to 08:00 (clamped to the top) when the day has no blocks', () => {
    const agora = new Date(2026, 0, 10, 14, 0);
    const semOffset = ((8 * 60 - 7 * 60 - 30) / 30) * MOBILE_SLOT_HEIGHT;
    expect(semOffset).toBeLessThan(MOBILE_SCROLL_OFFSET);
    expect(posicaoInicialDia(2, agora, [])).toBe(0);
  });

  it('uses the current time on the current weekday', () => {
    // 2026-01-05 é segunda-feira (dia 1).
    const agora = new Date(2026, 0, 5, 10, 0);
    const expected = ((10 * 60 - 7 * 60 - 30) / 30) * MOBILE_SLOT_HEIGHT - MOBILE_SCROLL_OFFSET;
    expect(posicaoInicialDia(1, agora, [])).toBe(expected);
  });

  it('clamps to zero before the agenda start', () => {
    // 2026-01-05 segunda-feira, 06:00: fora do intervalo, usa 08:00.
    const agora = new Date(2026, 0, 5, 6, 0);
    expect(posicaoInicialDia(1, agora, [])).toBeGreaterThanOrEqual(0);
    // Bloco no primeiro slot: 07:30 - offset = 0 - 80 => 0.
    const primeiro = posicionarBlocosDia([bloco({ inicio: '07:30', fim: '08:30' })]);
    expect(posicaoInicialDia(2, agora, primeiro)).toBe(0);
  });
});
