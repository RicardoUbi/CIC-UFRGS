import { describe, expect, it } from 'vitest';
import { AGENDA_HORAS_FIM } from '../domain/agenda';
import { opcoesFim, rotuloCombo, rotuloDiaHora } from './agendaBlockForm';

describe('agenda block form helpers', () => {
  it('returns end options strictly after the start time', () => {
    expect(opcoesFim('07:30')[0]).toBe('08:00');
    expect(opcoesFim('07:30')).not.toContain('07:30');
    const options = opcoesFim('10:00');
    expect(options).toContain('10:30');
    expect(options).not.toContain('10:00');
    expect(options).not.toContain('09:30');
    expect(options.at(-1)).toBe('22:30');
  });

  it('has no end options after the last slot', () => {
    expect(opcoesFim('22:30')).toEqual([]);
  });

  it('returns all end options when start is invalid', () => {
    expect(opcoesFim('invalid')).toEqual(AGENDA_HORAS_FIM);
  });

  it('formats day/hour labels', () => {
    expect(rotuloDiaHora(1, '08:00', '10:00')).toBe('Seg 08:00–10:00');
    expect(rotuloDiaHora(5, '18:30', '20:00')).toBe('Sex 18:30–20:00');
    expect(rotuloDiaHora(99, '08:00', '10:00')).toBe(' 08:00–10:00');
    expect(rotuloCombo({ dia: 3, inicio: '10:00', fim: '12:00' })).toBe('Qua 10:00–12:00');
  });
});
