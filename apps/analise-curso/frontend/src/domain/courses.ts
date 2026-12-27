import type { Disciplina } from '../api/types';
import type { CurriculumCtx, DiscStatus } from './curriculum';

/** Status de exibição na aba Cadeiras: status do histórico ou "eletiva" (pendente). */
export type DisplayStatus = DiscStatus | 'eletiva';

export interface CadeiraBase {
  cod: string;
  nome: string;
  cred: number;
  sem: number | null;
  tipo?: Disciplina['tipo'];
}

export interface FlagsCadeira {
  /** Já concluída: aprovada ou com crédito liberado no histórico. */
  concluida: boolean;
  /** Ainda não concluída/cursando e com pré-requisitos e créditos mínimos suficientes. */
  liberadaParaCursar: boolean;
  /** Pendente e sem pré-requisitos/gates suficientes (mostra cadeado). */
  bloqueada: boolean;
}

/**
 * Flags exibidas nos cards das cadeiras.
 * "liberada" aqui é a elegibilidade para cursar (pré-requisitos + gates de
 * crédito), diferente do status histórico `liberada` (crédito já liberado).
 */
export function flagsCadeira(status: DisplayStatus, liberada: boolean): FlagsCadeira {
  const concluida = status === 'aprovada' || status === 'liberada';
  return {
    concluida,
    liberadaParaCursar: !concluida && status !== 'matriculada' && liberada,
    bloqueada: status === 'pendente' && !liberada,
  };
}

export interface EtapaGrupo<T> {
  id: string;
  titulo: string;
  subtitulo: string;
  tipo: 'etapa' | 'outras' | 'eletivas';
  sem: number | null;
  items: T[];
}

export interface ResumoEtapa {
  total: number;
  creditos: number;
  concluidas: number;
  liberadas: number;
}

export function resumirEtapa<
  T extends { cred: number; concluida: boolean; liberadaParaCursar: boolean },
>(items: T[]): ResumoEtapa {
  return items.reduce<ResumoEtapa>(
    (acc, item) => ({
      total: acc.total + 1,
      creditos: acc.creditos + (item.cred || 0),
      concluidas: acc.concluidas + (item.concluida ? 1 : 0),
      liberadas: acc.liberadas + (item.liberadaParaCursar ? 1 : 0),
    }),
    { total: 0, creditos: 0, concluidas: 0, liberadas: 0 },
  );
}

function semValido(sem: number | null | undefined): number | null {
  if (typeof sem !== 'number' || !Number.isFinite(sem) || sem <= 0) return null;
  return Math.trunc(sem);
}

/**
 * Agrupa as cadeiras por etapa (campo `sem` das obrigatórias). Disciplinas
 * eletivas (presentes em `ctx.eletivas` ou com `tipo === 'eletiva'`) ficam
 * sempre no último grupo, mesmo que tenham `sem` preenchido. Obrigatórias sem
 * etapa válida ficam em "Outras obrigatórias", antes das eletivas.
 */
export function agruparCadeiras<T extends CadeiraBase>(
  ctx: Pick<CurriculumCtx, 'eletivas'>,
  items: T[],
): EtapaGrupo<T>[] {
  const porEtapa = new Map<number, T[]>();
  const outras: T[] = [];
  const eletivas: T[] = [];

  for (const item of items) {
    if (ctx.eletivas[item.cod] || item.tipo === 'eletiva') {
      eletivas.push(item);
      continue;
    }
    const sem = semValido(item.sem);
    if (sem === null) {
      outras.push(item);
    } else {
      const lista = porEtapa.get(sem);
      if (lista) lista.push(item);
      else porEtapa.set(sem, [item]);
    }
  }

  const porNome = (a: T, b: T) => a.nome.localeCompare(b.nome, 'pt-BR');
  const grupos: EtapaGrupo<T>[] = [];

  for (const sem of [...porEtapa.keys()].sort((a, b) => a - b)) {
    grupos.push({
      id: `etapa-${sem}`,
      titulo: `Etapa ${sem}`,
      subtitulo: `${sem}º semestre do currículo`,
      tipo: 'etapa',
      sem,
      items: [...(porEtapa.get(sem) ?? [])].sort(porNome),
    });
  }

  if (outras.length) {
    grupos.push({
      id: 'outras',
      titulo: 'Outras obrigatórias',
      subtitulo: 'Disciplinas obrigatórias sem etapa definida',
      tipo: 'outras',
      sem: null,
      items: [...outras].sort(porNome),
    });
  }

  if (eletivas.length) {
    grupos.push({
      id: 'eletivas',
      titulo: 'Eletivas',
      subtitulo: 'Disciplinas eletivas do curso',
      tipo: 'eletivas',
      sem: null,
      items: [...eletivas].sort(porNome),
    });
  }

  return grupos;
}
