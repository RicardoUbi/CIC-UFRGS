import type { CredMin, PreferenciaProximoSemestre } from '../api/types';
import type { CurriculumCtx, Stats } from './curriculum';
import { countDependents, discMap } from './curriculum';
import {
  elegivelNoProximoSemestre,
  nextSemesterProjection,
  normalizeCod,
  normalizeProfessor,
} from './preferences';
import { toIdx } from './semester';

export interface PlanDisc {
  cod: string;
  nome: string;
  cred: number;
  sem: number | null;
  credMin?: CredMin;
  marco?: boolean;
  eletiva?: boolean;
  prereq?: string[];
  /** Disciplina fixada pelo aluno para o próximo semestre. */
  fixada?: boolean;
  /** Professor desejado (texto livre; não é verificação de oferta). */
  professor?: string;
}

export interface PlanBlock {
  idx: number;
  disc: PlanDisc[];
  /** Soma dos créditos de todas as disciplinas do bloco (inclui marco). */
  cred: number;
  /** Carga considerada no limite de créditos (não conta disciplinas marco). */
  carga: number;
  current: boolean;
}

/**
 * Simula os próximos semestres. Regras:
 * - Bloco atual = disciplinas matriculadas.
 * - Elegível = pré-requisitos satisfeitos por aprovadas + já simuladas e
 *   gates de crédito (credMin) satisfeitos pelos créditos projetados.
 * - `marco` não consome carga de créditos no semestre.
 * - Ordenação: mais dependentes primeiro, depois semestre ideal.
 * - Preferências do próximo semestre (`preferencias`): disciplinas pendentes e
 *   elegíveis entram PRIMEIRO no bloco `idxAtual + 1`, mesmo acima do limite
 *   de créditos e mesmo sendo eletivas com `includeElet = false`. Elas não
 *   desbloqueiam dependentes no mesmo bloco. Preferências inválidas, já
 *   cumpridas/cursando ou ainda inelegíveis são ignoradas (voltam ao fluxo
 *   normal), sem quebrar o plano.
 */
export function buildPlan(
  ctx: CurriculumCtx,
  stats: Stats,
  credPerSem: number,
  includeElet: boolean,
  preferencias: PreferenciaProximoSemestre[] = ctx.preferenciasProximoSemestre ?? [],
): PlanBlock[] {
  const map = discMap(ctx);
  const deps = countDependents(ctx);
  const cap = Math.max(1, credPerSem);

  const proj = nextSemesterProjection(ctx, stats);
  const passed = new Set<string>(proj.passed);
  let simObrig = proj.simObrig;
  let simElet = proj.simElet;

  const pendentes = new Map<string, PlanDisc>();
  for (const [cod, d] of Object.entries(ctx.curriculo)) {
    if (!passed.has(cod)) pendentes.set(cod, { ...d, cod });
  }
  if (includeElet) {
    for (const [cod, d] of Object.entries(ctx.eletivas)) {
      if (!passed.has(cod)) pendentes.set(cod, { ...d, cod, eletiva: true });
    }
  }

  // Fixadas: únicas, normalizadas e apenas códigos conhecidos no curso do perfil.
  const pinadas = new Map<string, PreferenciaProximoSemestre>();
  for (const pref of preferencias || []) {
    const cod = normalizeCod(pref.cod);
    if (!cod || pinadas.has(cod)) continue;
    if (!ctx.curriculo[cod] && !ctx.eletivas[cod]) continue;
    const professor = normalizeProfessor(pref.professor || '');
    pinadas.set(cod, professor ? { cod, professor } : { cod });
  }

  const idxAtual = toIdx(ctx.perfil.semestreAtual.ano, ctx.perfil.semestreAtual.per);
  const cursando: PlanDisc[] = stats.matriculadas.map((h) => {
    const d = map[h.cod];
    return {
      cod: h.cod,
      nome: d?.nome || h.nome || h.cod,
      cred: d?.cred ?? h.cred ?? 0,
      sem: d?.sem ?? null,
      marco: d?.marco,
    };
  });

  const blocos: PlanBlock[] = [];
  if (cursando.length) {
    blocos.push({
      idx: idxAtual,
      disc: cursando,
      cred: cursando.reduce((sum, d) => sum + d.cred, 0),
      carga: cursando.reduce((sum, d) => sum + (d.marco ? 0 : d.cred), 0),
      current: true,
    });
  }

  let idx = idxAtual + 1;
  let safety = 0;
  let pinsPendentes = pinadas.size > 0;

  while ((pendentes.size > 0 || pinsPendentes) && safety < 40) {
    safety += 1;

    // Elegíveis no INÍCIO do bloco: disciplinas simuladas neste mesmo bloco não
    // desbloqueiam dependentes nem gates de crédito dentro dele.
    const elegiveis = Array.from(pendentes.values())
      .filter((d) => elegivelNoProximoSemestre(d, passed, simObrig, simElet))
      .sort((a, b) => {
        const da = deps[a.cod] || 0;
        const db = deps[b.cod] || 0;
        if (da !== db) return db - da;
        return (a.sem || 99) - (b.sem || 99);
      });

    let cred = 0;
    let carga = 0;
    const disc: PlanDisc[] = [];
    const colocadas = new Set<string>();

    if (pinsPendentes) {
      pinsPendentes = false;
      // Elegibilidade das fixadas olha só para a projeção do início do bloco:
      // duas fixadas não desbloqueiam uma à outra dentro do mesmo semestre
      // (mesma regra das disciplinas normais e do painel de preferências).
      const passedInicio = new Set<string>(passed);
      const obrigInicio = simObrig;
      const eletInicio = simElet;
      for (const pref of pinadas.values()) {
        if (passedInicio.has(pref.cod)) continue; // já cumprida/cursando
        const known = ctx.curriculo[pref.cod] ?? ctx.eletivas[pref.cod];
        if (!known) continue;
        if (!elegivelNoProximoSemestre(known, passedInicio, obrigInicio, eletInicio)) continue;

        const pendente = pendentes.get(pref.cod);
        const d: PlanDisc = pendente
          ? { ...pendente }
          : { ...known, cod: pref.cod, eletiva: !!ctx.eletivas[pref.cod] };
        d.fixada = true;
        if (pref.professor) d.professor = pref.professor;

        // Fixadas entram primeiro e podem ultrapassar a carga (com aviso na UI).
        disc.push(d);
        colocadas.add(d.cod);
        cred += d.cred || 0;
        if (!d.marco) carga += d.cred || 0;
        pendentes.delete(d.cod);
        passed.add(d.cod);
        if (d.eletiva) simElet += d.cred || 0;
        else simObrig += d.cred || 0;
      }
    }

    for (const d of elegiveis) {
      if (colocadas.has(d.cod)) continue;
      if (!d.marco && carga + (d.cred || 0) > cap) continue;
      disc.push(d);
      colocadas.add(d.cod);
      cred += d.cred || 0;
      if (!d.marco) carga += d.cred || 0;
      pendentes.delete(d.cod);
      passed.add(d.cod);
      if (d.eletiva) simElet += d.cred || 0;
      else simObrig += d.cred || 0;
    }

    if (!disc.length) break;

    blocos.push({ idx, disc, cred, carga, current: false });
    idx += 1;
  }

  return blocos;
}
