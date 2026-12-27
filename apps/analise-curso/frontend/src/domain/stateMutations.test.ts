import { describe, expect, it } from 'vitest';
import type { AppState, HistoricoEntry } from '../api/types';
import {
  addHistoryToState,
  applyConfigToState,
  removeHistoryFromState,
  updateHistoryInState,
} from './stateMutations';

function entry(overrides: Partial<HistoricoEntry> & { cod: string }): HistoricoEntry {
  return {
    nome: overrides.cod,
    cred: 4,
    sem: '2025/1',
    conceito: 'A',
    status: 'aprovada',
    ...overrides,
  };
}

function baseState(): AppState {
  return {
    perfil: {
      id: 'ru',
      nome: 'Aluno Teste',
      cursoId: 'CIC',
      semestreAtual: { ano: 2026, per: 2 },
      creditosPorSemestre: 20,
    },
    curso: {
      id: 'CIC',
      nome: 'Ciência da Computação',
      universidade: 'UFRGS',
      totais: { obrig: 8, elet: 4, compl: 0 },
    },
    curriculo: {
      A: { nome: 'Base', cred: 4, sem: 1, prereq: [], tipo: 'obrig' },
      B: { nome: 'Dependente', cred: 4, sem: 2, prereq: ['A'], tipo: 'obrig' },
    },
    eletivas: {
      E1: { nome: 'Eletiva 1', cred: 2, sem: null, prereq: [], tipo: 'eletiva' },
    },
    guia: {},
    historico: [entry({ cod: 'B', sem: '2025/2', status: 'matriculada', conceito: '-' })],
    preferenciasProximoSemestre: [{ cod: 'A', professor: 'Profa. Teste' }],
    agendaSemanal: [],
  };
}

describe('state mutations', () => {
  it('adds a known discipline sorted into history without mutating the original', () => {
    const state = baseState();
    const next = addHistoryToState(state, 'A', { sem: '2025/1', conceito: 'A', status: 'aprovada' });
    expect(next).not.toBe(state);
    expect(next.historico.map((h) => h.cod)).toEqual(['A', 'B']);
    expect(next.historico[0]).toMatchObject({ cod: 'A', nome: 'Base', cred: 4, sem: '2025/1' });
    expect(next.preferenciasProximoSemestre).toEqual(state.preferenciasProximoSemestre);
    expect(state.historico.map((h) => h.cod)).toEqual(['B']);
  });

  it('resolves elective codes when adding history', () => {
    const state = baseState();
    const next = addHistoryToState(state, 'E1', {
      sem: '2026/1',
      conceito: '-',
      status: 'matriculada',
    });
    expect(next.historico.map((h) => h.cod)).toEqual(['B', 'E1']);
    expect(next.historico[1]).toMatchObject({ nome: 'Eletiva 1', cred: 2, status: 'matriculada' });
  });

  it('returns the same state when the discipline does not exist', () => {
    const state = baseState();
    expect(
      addHistoryToState(state, 'ZZZ', { sem: '2025/1', conceito: 'A', status: 'aprovada' }),
    ).toBe(state);
  });

  it('updates history only when something actually changes', () => {
    const state = baseState();
    expect(updateHistoryInState(state, 0, { conceito: '-' })).toBe(state);
    expect(updateHistoryInState(state, 99, { conceito: 'B' })).toBe(state);

    const next = updateHistoryInState(state, 0, { conceito: 'B', status: 'aprovada' });
    expect(next.historico[0]).toMatchObject({ cod: 'B', conceito: 'B', status: 'aprovada' });
    expect(state.historico[0].conceito).toBe('-');
  });

  it('re-sorts history after an update changes the semester', () => {
    const state: AppState = {
      ...baseState(),
      historico: [
        entry({ cod: 'A', sem: '2025/1' }),
        entry({ cod: 'B', sem: '2025/2', status: 'matriculada', conceito: '-' }),
      ],
    };
    const next = updateHistoryInState(state, 1, { sem: '2024/2' });
    expect(next.historico.map((h) => `${h.sem}:${h.cod}`)).toEqual(['2024/2:B', '2025/1:A']);
  });

  it('removes history entries and ignores invalid indices', () => {
    const state = baseState();
    expect(removeHistoryFromState(state, 5)).toBe(state);
    const next = removeHistoryFromState(state, 0);
    expect(next.historico).toEqual([]);
    expect(state.historico).toHaveLength(1);
  });

  it('applies config patches preserving the rest of the profile', () => {
    const state = baseState();
    const next = applyConfigToState(state, {
      nome: 'Novo Nome',
      semestreAtual: { ano: 2027, per: 1 },
      creditosPorSemestre: 24,
    });
    expect(next.perfil).toEqual({
      id: 'ru',
      nome: 'Novo Nome',
      cursoId: 'CIC',
      semestreAtual: { ano: 2027, per: 1 },
      creditosPorSemestre: 24,
    });
    expect(next.historico).toEqual(state.historico);
    expect(next.agendaSemanal).toEqual(state.agendaSemanal);
    expect(state.perfil.nome).toBe('Aluno Teste');
  });
});
