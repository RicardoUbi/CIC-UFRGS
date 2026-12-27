import type {
  AppState,
  Curso,
  Disciplina,
  GuiaEntry,
  HistoricoEntry,
  Perfil,
  PreferenciaProximoSemestre,
  Status,
} from '../api/types';
import { fmtSem, toIdx } from './semester';

/** Estado necessário para as regras de currículo (visão derivada do estado do servidor + histórico local). */
export interface CurriculumCtx {
  perfil: Perfil;
  curso: Curso;
  curriculo: Record<string, Disciplina>;
  eletivas: Record<string, Disciplina>;
  guia: Record<string, GuiaEntry>;
  historico: HistoricoEntry[];
  preferenciasProximoSemestre: PreferenciaProximoSemestre[];
}

export function ctxFromState(state: AppState): CurriculumCtx {
  return {
    perfil: state.perfil,
    curso: state.curso,
    curriculo: state.curriculo,
    eletivas: state.eletivas,
    guia: state.guia,
    historico: state.historico,
    preferenciasProximoSemestre: state.preferenciasProximoSemestre ?? [],
  };
}

export function discMap(ctx: CurriculumCtx): Record<string, Disciplina> {
  return { ...ctx.curriculo, ...ctx.eletivas };
}

export function isEletiva(ctx: CurriculumCtx, cod: string): boolean {
  return !!ctx.eletivas[cod];
}

export interface ResolvedDisc extends Disciplina {
  extra?: boolean;
}

/** Disciplina do currículo/eletivas ou, se não existir, uma entrada "extra" vinda do histórico. */
export function resolveDisciplina(ctx: CurriculumCtx, cod: string): ResolvedDisc | null {
  const d = discMap(ctx)[cod];
  if (d) return d;
  const h = ctx.historico.find((item) => item.cod === cod);
  if (!h) return null;
  return {
    nome: h.nome || cod,
    cred: h.cred || 0,
    sem: null,
    prereq: [],
    tipo: 'eletiva',
    extra: true,
  };
}

export interface Stats {
  aprovadas: HistoricoEntry[];
  matriculadas: HistoricoEntry[];
  reprovadas: HistoricoEntry[];
  aprovSet: Set<string>;
  matrSet: Set<string>;
  reprSet: Set<string>;
  credAprov: number;
  credMatr: number;
  credAprovObrig: number;
  credAprovElet: number;
  /** Créditos de obrigatórias aprovados + cursando (barras de progresso por categoria). */
  credObrig: number;
  /** Créditos de eletivas aprovados + cursando. */
  credElet: number;
  totalObrig: number;
  totalElet: number;
  totalCompl: number;
  totalGeral: number;
  progresso: number;
  credFaltando: number;
}

export function getStats(ctx: CurriculumCtx): Stats {
  const aprovadas = ctx.historico.filter(
    (h) => h.status === 'aprovada' || h.status === 'liberada',
  );
  const matriculadas = ctx.historico.filter((h) => h.status === 'matriculada');
  const aprovSet = new Set(aprovadas.map((h) => h.cod));
  const matrSet = new Set(matriculadas.map((h) => h.cod));

  // Reprovadas únicas que ainda não foram aprovadas nem estão cursando.
  const reprSet = new Set(
    ctx.historico
      .filter((h) => h.status === 'reprovada')
      .filter((h) => !aprovSet.has(h.cod) && !matrSet.has(h.cod))
      .map((h) => h.cod),
  );
  const reprovadas = ctx.historico.filter(
    (h) => h.status === 'reprovada' && reprSet.has(h.cod),
  );

  const credAprov = aprovadas.reduce((sum, h) => sum + (h.cred || 0), 0);
  const credMatr = matriculadas.reduce((sum, h) => sum + (h.cred || 0), 0);

  // Créditos aprovados por caráter (base dos gates credMin e do breakdown).
  const credAprovObrig = aprovadas
    .filter((h) => ctx.curriculo[h.cod])
    .reduce((sum, h) => sum + (h.cred || 0), 0);
  const credAprovElet = aprovadas
    .filter((h) => ctx.eletivas[h.cod])
    .reduce((sum, h) => sum + (h.cred || 0), 0);

  const somaCurriculo = Object.values(ctx.curriculo).reduce((sum, d) => sum + (d.cred || 0), 0);
  const totalObrig = ctx.curso.totais.obrig > 0 ? ctx.curso.totais.obrig : somaCurriculo;
  const totalElet = ctx.curso.totais.elet;
  const totalCompl = ctx.curso.totais.compl;
  const totalGeral = totalObrig + totalElet + totalCompl;

  const credObrig =
    aprovadas.filter((h) => ctx.curriculo[h.cod]).reduce((sum, h) => sum + (h.cred || 0), 0) +
    matriculadas.filter((h) => ctx.curriculo[h.cod]).reduce((sum, h) => sum + (h.cred || 0), 0);
  const credElet =
    aprovadas.filter((h) => ctx.eletivas[h.cod]).reduce((sum, h) => sum + (h.cred || 0), 0) +
    matriculadas.filter((h) => ctx.eletivas[h.cod]).reduce((sum, h) => sum + (h.cred || 0), 0);

  // Progresso conta apenas aprovadas (inclui liberadas); "cursando" é exibido à parte.
  const progresso =
    totalGeral > 0 ? Math.min(100, (credAprov / totalGeral) * 100) : 0;

  return {
    aprovadas,
    matriculadas,
    reprovadas,
    aprovSet,
    matrSet,
    reprSet,
    credAprov,
    credMatr,
    credAprovObrig,
    credAprovElet,
    credObrig,
    credElet,
    totalObrig,
    totalElet,
    totalCompl,
    totalGeral,
    progresso,
    credFaltando: Math.max(0, totalGeral - credAprov),
  };
}

export interface GraduationEstimate {
  /** Semestres restantes descontando o que já está cursando, na média de créditos/semestre do perfil. */
  semestresRestantes: number;
  /** Índice monotônico do semestre estimado de formatura. */
  idxFinal: number;
  /** Semestre estimado formatado (ex.: "2028/1"). */
  label: string;
  credPerSem: number;
}

export function estimateGraduation(
  ctx: Pick<CurriculumCtx, 'perfil'>,
  stats: Pick<Stats, 'credFaltando' | 'credMatr'>,
): GraduationEstimate {
  const credRestantePosAtual = Math.max(0, stats.credFaltando - stats.credMatr);
  const credPerSem = Math.max(1, ctx.perfil.creditosPorSemestre);
  const semestresRestantes = Math.ceil(credRestantePosAtual / credPerSem);
  const idxFinal = toIdx(ctx.perfil.semestreAtual.ano, ctx.perfil.semestreAtual.per) + semestresRestantes;
  return { semestresRestantes, idxFinal, label: fmtSem(idxFinal), credPerSem };
}

/** Códigos de disciplinas do currículo já liberadas (sem cursar/aprovar) segundo `liberadaPara`. */
export function listLiberadas(ctx: CurriculumCtx, stats: Stats): string[] {
  return Object.entries(ctx.curriculo)
    .filter(
      ([cod, d]) =>
        !stats.aprovSet.has(cod) &&
        !stats.matrSet.has(cod) &&
        liberadaPara(d, stats.aprovSet, stats.credAprovObrig, stats.credAprovElet),
    )
    .map(([cod]) => cod);
}

/** Gates de crédito mínimos (credMin.obrig / credMin.elet). */
export function credMinOk(
  d: Pick<Disciplina, 'credMin'>,
  credObrig: number,
  credElet: number,
): boolean {
  const m = d.credMin || {};
  return (m.obrig || 0) <= credObrig && (m.elet || 0) <= credElet;
}

/**
 * Regra única de desbloqueio: pré-requisitos por código APROVADOS + gates de
 * crédito (credMin). "Cursando" não desbloqueia.
 */
export function liberadaPara(
  d: Pick<Disciplina, 'prereq' | 'credMin'>,
  aprovSet: Set<string>,
  credObrig: number,
  credElet: number,
): boolean {
  return (d.prereq || []).every((p) => aprovSet.has(p)) && credMinOk(d, credObrig, credElet);
}

export function countDependents(ctx: CurriculumCtx): Record<string, number> {
  const map = discMap(ctx);
  const count: Record<string, number> = {};
  for (const d of Object.values(map)) {
    for (const p of d.prereq || []) {
      count[p] = (count[p] || 0) + 1;
    }
  }
  return count;
}

export function computeDepth(ctx: CurriculumCtx, stats: Stats): Record<string, number> {
  const map = discMap(ctx);
  const depth: Record<string, number> = {};
  const visiting = new Set<string>();

  function calc(cod: string): number {
    if (depth[cod] !== undefined) return depth[cod];
    if (visiting.has(cod)) return 0;
    visiting.add(cod);
    const children = Object.entries(map)
      .filter(([c, d]) => (d.prereq || []).includes(cod) && !stats.aprovSet.has(c))
      .map(([c]) => c);
    if (children.length === 0) {
      depth[cod] = 1;
    } else {
      depth[cod] = 1 + Math.max(...children.map(calc));
    }
    visiting.delete(cod);
    return depth[cod];
  }

  Object.keys(map).forEach(calc);
  return depth;
}

export type DiscStatus = 'aprovada' | 'liberada' | 'matriculada' | 'reprovada' | 'pendente';

export interface DisciplineStatus {
  status: DiscStatus;
  conceito: string;
}

/**
 * Status de exibição de uma disciplina: aprovada (com conceito), liberada,
 * cursando, reprovada (pendente de refazer) ou pendente.
 */
export function getDisciplineStatus(
  ctx: CurriculumCtx,
  stats: Stats,
  cod: string,
): DisciplineStatus {
  if (stats.aprovSet.has(cod)) {
    const h0 = ctx.historico.find(
      (h) => h.cod === cod && (h.status === 'aprovada' || h.status === 'liberada'),
    );
    return {
      status: h0?.status === 'liberada' ? 'liberada' : 'aprovada',
      conceito: stats.aprovadas.find((h) => h.cod === cod)?.conceito || '',
    };
  }
  if (stats.matrSet.has(cod)) {
    return { status: 'matriculada', conceito: '' };
  }
  if (stats.reprSet.has(cod)) {
    return {
      status: 'reprovada',
      conceito: stats.reprovadas.find((h) => h.cod === cod)?.conceito || '',
    };
  }
  return { status: 'pendente', conceito: '' };
}

export function statusLabel(status: Status): string {
  switch (status) {
    case 'aprovada':
      return 'Aprovada';
    case 'liberada':
      return 'Liberada';
    case 'matriculada':
      return 'Cursando';
    case 'reprovada':
      return 'Reprovada';
    default:
      return status;
  }
}
