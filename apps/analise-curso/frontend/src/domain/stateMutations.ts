import type { AppState, Conceito, HistoricoEntry, SemPer, Status } from '../api/types';
import type { HistoryInput, HistoryPatch } from '../components/HistoryEditor';
import { ctxFromState, resolveDisciplina } from './curriculum';
import { applyMutable, makeHistoricoEntry, mutableFromState, sortHistorico } from './history';

export interface ConfigPatch {
  nome: string;
  semestreAtual: { ano: number; per: SemPer };
  creditosPorSemestre: number;
}

export function addHistoryToState(state: AppState, cod: string, input: HistoryInput): AppState {
  const ctx = ctxFromState(state);
  const disc = resolveDisciplina(ctx, cod);
  if (!disc) return state;
  const entry = makeHistoricoEntry(
    { cod, nome: disc.nome, cred: disc.cred || 0 },
    { sem: input.sem, conceito: input.conceito as Conceito, status: input.status as Status },
  );
  const mutable = mutableFromState(state);
  mutable.historico = sortHistorico([...mutable.historico, entry]);
  return applyMutable(state, mutable);
}

export function updateHistoryInState(
  state: AppState,
  index: number,
  patch: HistoryPatch,
): AppState {
  const current = state.historico[index];
  if (!current) return state;
  const patchKeys = Object.keys(patch) as (keyof HistoryPatch)[];
  const changed = patchKeys.some((key) => patch[key] !== undefined && patch[key] !== current[key]);
  if (!changed) return state;

  const mutable = mutableFromState(state);
  const next: HistoricoEntry = { ...mutable.historico[index], ...patch };
  mutable.historico[index] = next;
  mutable.historico = sortHistorico(mutable.historico);
  return applyMutable(state, mutable);
}

export function removeHistoryFromState(state: AppState, index: number): AppState {
  if (!state.historico[index]) return state;
  const mutable = mutableFromState(state);
  mutable.historico.splice(index, 1);
  return applyMutable(state, mutable);
}

export function applyConfigToState(state: AppState, patch: ConfigPatch): AppState {
  const mutable = mutableFromState(state);
  mutable.perfil = {
    nome: patch.nome,
    semestreAtual: { ...patch.semestreAtual },
    creditosPorSemestre: patch.creditosPorSemestre,
  };
  return applyMutable(state, mutable);
}
