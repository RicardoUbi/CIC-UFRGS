import type {
  AppState,
  CredMin,
  PreferenciaProximoSemestre,
} from '../api/types';
import type { CurriculumCtx, DiscStatus, Stats } from './curriculum';
import { credMinOk, getDisciplineStatus } from './curriculum';
import { applyMutable, mutableFromState } from './history';
import { fmtSem, toIdx } from './semester';

export const MAX_PREFERENCIAS = 20;
export const PROFESSOR_MAX = 80;

export type EstadoPreferencia =
  | 'aplicada'
  | 'cumprida'
  | 'cursando'
  | 'inelegivel'
  | 'desconhecida';

export interface PreferenciaAvaliada {
  cod: string;
  nome: string;
  cred: number;
  eletiva: boolean;
  professor?: string;
  estado: EstadoPreferencia;
  /** Explicações legíveis (vazio quando aplicada). */
  motivos: string[];
}

export interface ProjecaoProximoSemestre {
  passed: Set<string>;
  simObrig: number;
  simElet: number;
}

export function normalizeCod(cod: string): string {
  return String(cod ?? '').trim().toUpperCase();
}

function stripControlChars(value: string): string {
  let result = '';
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    const isControl =
      code === 0x7f || (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d);
    result += isControl ? ' ' : char;
  }
  return result;
}

export function normalizeProfessor(value: string): string {
  return stripControlChars(String(value ?? ''))
    .trim()
    .slice(0, PROFESSOR_MAX);
}

/** Índice monotônico do próximo semestre em relação ao semestre atual do perfil. */
export function nextSemesterIdx(ctx: Pick<CurriculumCtx, 'perfil'>): number {
  return toIdx(ctx.perfil.semestreAtual.ano, ctx.perfil.semestreAtual.per) + 1;
}

export function nextSemesterLabel(ctx: Pick<CurriculumCtx, 'perfil'>): string {
  return fmtSem(nextSemesterIdx(ctx));
}

/**
 * Projeção de partida do próximo semestre: aprovadas + liberadas + cursando
 * (que devem ser concluídas até lá) e créditos projetados por caráter.
 */
export function nextSemesterProjection(ctx: CurriculumCtx, stats: Stats): ProjecaoProximoSemestre {
  const passed = new Set<string>([...stats.aprovSet, ...stats.matrSet]);
  let simObrig = stats.credAprovObrig;
  let simElet = stats.credAprovElet;
  for (const h of stats.matriculadas) {
    if (ctx.curriculo[h.cod]) simObrig += h.cred || 0;
    else if (ctx.eletivas[h.cod]) simElet += h.cred || 0;
  }
  return { passed, simObrig, simElet };
}

/** Pré-requisitos satisfeitos e gates credMin atingidos pela projeção informada. */
export function elegivelNoProximoSemestre(
  disc: { prereq?: string[]; credMin?: CredMin },
  passed: Set<string>,
  simObrig: number,
  simElet: number,
): boolean {
  return (disc.prereq || []).every((p) => passed.has(p)) && credMinOk(disc, simObrig, simElet);
}

function motivosInelegivel(
  disc: { prereq?: string[]; credMin?: CredMin },
  passed: Set<string>,
  simObrig: number,
  simElet: number,
): string[] {
  const motivos: string[] = [];
  const faltando = (disc.prereq || []).filter((p) => !passed.has(p));
  if (faltando.length) {
    motivos.push(`Pré-requisito pendente: ${faltando.join(', ')}.`);
  }
  const m = disc.credMin || {};
  if ((m.obrig || 0) > simObrig) {
    motivos.push(`Exige ${m.obrig} créditos obrigatórios (projeção: ${simObrig}).`);
  }
  if ((m.elet || 0) > simElet) {
    motivos.push(`Exige ${m.elet} créditos eletivos (projeção: ${simElet}).`);
  }
  if (!motivos.length) motivos.push('Ainda não elegível para o próximo semestre.');
  return motivos;
}

/** Avalia uma disciplina (do currículo ou eletiva) como candidata a fixação. */
export function avaliarDisciplinaParaFixar(
  ctx: CurriculumCtx,
  stats: Stats,
  cod: string,
  professor?: string,
): PreferenciaAvaliada {
  const upper = normalizeCod(cod);
  const prof = normalizeProfessor(professor || '');
  const base = {
    cod: upper,
    ...(prof ? { professor: prof } : {}),
  };
  const known = ctx.curriculo[upper] ?? ctx.eletivas[upper];
  if (!known) {
    return {
      ...base,
      nome: upper,
      cred: 0,
      eletiva: false,
      estado: 'desconhecida',
      motivos: ['Disciplina não está no currículo nem nas eletivas deste perfil.'],
    };
  }
  const eletiva = !!ctx.eletivas[upper];
  const status: DiscStatus = getDisciplineStatus(ctx, stats, upper).status;
  const common = { ...base, nome: known.nome, cred: known.cred || 0, eletiva };

  if (status === 'aprovada' || status === 'liberada') {
    return { ...common, estado: 'cumprida', motivos: ['Já cumprida no histórico.'] };
  }
  if (status === 'matriculada') {
    return { ...common, estado: 'cursando', motivos: ['Já está cursando neste semestre.'] };
  }

  const proj = nextSemesterProjection(ctx, stats);
  if (!elegivelNoProximoSemestre(known, proj.passed, proj.simObrig, proj.simElet)) {
    return {
      ...common,
      estado: 'inelegivel',
      motivos: motivosInelegivel(known, proj.passed, proj.simObrig, proj.simElet),
    };
  }
  return { ...common, estado: 'aplicada', motivos: [] };
}

/** Avalia as preferências salvas, sem duplicar códigos. */
export function avaliarPreferencias(ctx: CurriculumCtx, stats: Stats): PreferenciaAvaliada[] {
  const seen = new Set<string>();
  const out: PreferenciaAvaliada[] = [];
  for (const pref of ctx.preferenciasProximoSemestre || []) {
    const cod = normalizeCod(pref.cod);
    if (!cod || seen.has(cod)) continue;
    seen.add(cod);
    out.push(avaliarDisciplinaParaFixar(ctx, stats, cod, pref.professor));
  }
  return out;
}

/**
 * Cria/atualiza uma preferência no estado local (ainda não sincronizado).
 * Retorna o próprio `state` quando nada muda.
 */
export function setPreferenceInState(state: AppState, cod: string, professor = ''): AppState {
  const normalizedCod = normalizeCod(cod);
  if (!normalizedCod) return state;
  const prof = normalizeProfessor(professor);
  const mutable = mutableFromState(state);
  const list = mutable.preferenciasProximoSemestre;
  const index = list.findIndex((p) => normalizeCod(p.cod) === normalizedCod);
  if (index >= 0) {
    const current = list[index];
    if ((current.professor || '') === prof && current.cod === normalizedCod) return state;
    list[index] = prof ? { cod: normalizedCod, professor: prof } : { cod: normalizedCod };
  } else {
    if (list.length >= MAX_PREFERENCIAS) return state;
    list.push(prof ? { cod: normalizedCod, professor: prof } : { cod: normalizedCod });
  }
  return applyMutable(state, mutable);
}

/** Remove a preferência do estado local. Retorna o próprio `state` se não existia. */
export function removePreferenceInState(state: AppState, cod: string): AppState {
  const normalizedCod = normalizeCod(cod);
  const mutable = mutableFromState(state);
  const next = mutable.preferenciasProximoSemestre.filter(
    (p) => normalizeCod(p.cod) !== normalizedCod,
  );
  if (next.length === mutable.preferenciasProximoSemestre.length) return state;
  mutable.preferenciasProximoSemestre = next;
  return applyMutable(state, mutable);
}

/** Lista de preferências sem duplicatas (para exibição/efeito no plano). */
export function normalizePreferencias(
  preferencias: PreferenciaProximoSemestre[] | undefined,
): PreferenciaProximoSemestre[] {
  const seen = new Set<string>();
  const out: PreferenciaProximoSemestre[] = [];
  for (const pref of preferencias || []) {
    const cod = normalizeCod(pref.cod);
    if (!cod || seen.has(cod)) continue;
    seen.add(cod);
    const professor = normalizeProfessor(pref.professor || '');
    out.push(professor ? { cod, professor } : { cod });
  }
  return out;
}
