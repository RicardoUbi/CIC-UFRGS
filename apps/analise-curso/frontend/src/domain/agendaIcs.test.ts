import { describe, expect, it } from 'vitest';
import type { BlocoAgenda } from '../api/types';
import { gerarIcsAgenda, icsEscape, primeiraOcorrencia } from './agendaIcs';

function bloco(overrides: Partial<BlocoAgenda> = {}): BlocoAgenda {
  return {
    id: 'b1',
    tipo: 'disciplina',
    dia: 1,
    inicio: '07:30',
    fim: '09:10',
    nome: 'Cálculo I',
    ...overrides,
  };
}

describe('exportação ICS da agenda', () => {
  it('escapa texto conforme RFC 5545', () => {
    expect(icsEscape('A; B, C\\D\ne')).toBe('A\\; B\\, C\\\\D\\ne');
  });

  it('calcula a primeira ocorrência do dia da semana a partir de agora', () => {
    // 2026-03-11 é quarta-feira (getDay() = 3).
    const quarta = new Date(2026, 2, 11, 15, 0);
    expect(primeiraOcorrencia(3, quarta).getDate()).toBe(11);
    expect(primeiraOcorrencia(1, quarta).getDate()).toBe(16);
    expect(primeiraOcorrencia(5, quarta).getDate()).toBe(13);
  });

  it('gera VCALENDAR com eventos semanais recorrentes e escopo local', () => {
    const ics = gerarIcsAgenda(
      [
        bloco(),
        bloco({
          id: 'b2',
          tipo: 'bolsa',
          dia: 3,
          inicio: '14:00',
          fim: '16:00',
          nome: 'Monitoria; PIBID, IC',
          local: 'Sala 101',
          responsavel: 'Prof. Ana',
          observacao: 'Levar material\nem dia',
        }),
      ],
      { agora: new Date(2026, 2, 11, 12, 0), repeticoes: 18, nomeCalendario: 'Minha agenda' },
    );

    const desdobrado = ics.replace(/\r\n /g, '');
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(desdobrado).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0');
    expect(desdobrado).toContain('X-WR-CALNAME:Minha agenda');
    expect(desdobrado).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(2);
    // Segundo bloco é quarta (dia 3) e começa na própria data de referência.
    expect(desdobrado).toContain('DTSTART:20260311T140000\r\nDTEND:20260311T160000\r\nRRULE:FREQ=WEEKLY;COUNT=18');
    // Primeiro bloco é segunda (dia 1): próxima segunda é 16/03.
    expect(desdobrado).toContain('UID:analise-curso-b1@ufrgs');
    expect(desdobrado).toContain('DTSTART:20260316T073000\r\nDTEND:20260316T091000\r\nRRULE:FREQ=WEEKLY;COUNT=18');
    expect(desdobrado).toContain('SUMMARY:Monitoria\\; PIBID\\, IC');
    expect(desdobrado).toContain('LOCATION:Sala 101');
    expect(desdobrado).toContain('DESCRIPTION:Tipo: Bolsa');
    expect(desdobrado).toContain('Observação: Levar material\\nem dia');
    expect(desdobrado).toContain('CATEGORIES:Bolsa');
    // Blocos inválidos são ignorados.
    const soInvalido = gerarIcsAgenda(
      [bloco({ inicio: '09:10', fim: '07:30' }), bloco({ id: 'x', dia: 6 })],
      { agora: new Date(2026, 2, 11) },
    );
    expect(soInvalido).not.toContain('BEGIN:VEVENT');
    expect(soInvalido).toContain('BEGIN:VCALENDAR');
  });

  it('inclui código da disciplina e dobra linhas longas', () => {
    const nome = 'Disciplina com nome muito longo '.repeat(4).trim();
    const ics = gerarIcsAgenda([bloco({ cod: 'MAT01355', nome })], {
      agora: new Date(2026, 2, 11),
    });
    const desdobrado = ics.replace(/\r\n /g, '');
    expect(desdobrado).toContain('SUMMARY:Disciplina com nome muito longo');
    expect(desdobrado).toContain('(MAT01355)');
    expect(desdobrado).toContain('Código: MAT01355');
    for (const linha of ics.split('\r\n')) {
      expect(new TextEncoder().encode(linha).length).toBeLessThanOrEqual(75);
    }
  });
});
