import type {
  AppState,
  Conceito,
  HistoricoEntry,
  MutableState,
  Status,
} from '../api/types';
import { semIdxOf } from './semester';

export const STATUS_OPTIONS: Status[] = ['aprovada', 'matriculada', 'reprovada', 'liberada'];
export const CONCEITO_OPTIONS: Conceito[] = ['-', 'A', 'B', 'C', 'D', 'FF'];

/** Parte mutável do estado (o que o aluno pode editar e sincronizar). */
export function mutableFromState(state: AppState): MutableState {
  return {
    perfil: {
      nome: state.perfil.nome,
      semestreAtual: { ...state.perfil.semestreAtual },
      creditosPorSemestre: state.perfil.creditosPorSemestre,
    },
    historico: state.historico.map((h) => ({ ...h })),
    preferenciasProximoSemestre: (state.preferenciasProximoSemestre ?? []).map((p) => ({
      ...p,
    })),
    agendaSemanal: (state.agendaSemanal ?? []).map((b) => ({ ...b })),
  };
}

/** Mescla a parte mutável (local) com as partes fixas do estado do servidor. */
export function applyMutable(state: AppState, mutable: MutableState): AppState {
  return {
    ...state,
    perfil: {
      ...state.perfil,
      nome: mutable.perfil.nome,
      semestreAtual: { ...mutable.perfil.semestreAtual },
      creditosPorSemestre: mutable.perfil.creditosPorSemestre,
    },
    historico: mutable.historico.map((h) => ({ ...h })),
    preferenciasProximoSemestre: (mutable.preferenciasProximoSemestre ?? []).map((p) => ({
      ...p,
    })),
    agendaSemanal: (mutable.agendaSemanal ?? []).map((b) => ({ ...b })),
  };
}

/** Ordena por semestre e depois por código (estável). */
export function sortHistorico(historico: HistoricoEntry[]): HistoricoEntry[] {
  return [...historico].sort((a, b) => {
    const bySem = semIdxOf(a.sem) - semIdxOf(b.sem);
    if (bySem !== 0) return bySem;
    return a.cod.localeCompare(b.cod);
  });
}

export function makeHistoricoEntry(
  base: { cod: string; nome: string; cred: number },
  input: { sem: string; conceito: Conceito; status: Status },
): HistoricoEntry {
  return {
    cod: base.cod.toUpperCase(),
    nome: base.nome,
    cred: base.cred,
    sem: input.sem.trim(),
    conceito: input.conceito,
    status: input.status,
  };
}

export function sameMutable(a: MutableState, b: MutableState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
