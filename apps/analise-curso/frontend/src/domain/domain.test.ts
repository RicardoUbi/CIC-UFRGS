import { describe, expect, it } from 'vitest';
import type { AppState, BlocoAgenda, Disciplina, HistoricoEntry } from '../api/types';
import {
  AGENDA_SLOTS,
  AGENDA_HORAS,
  addBlocosInState,
  chaveBlocoAgenda,
  chaveDiaHorario,
  combinarDiasHorarios,
  conflita,
  conflitosDoBloco,
  horaToSlot,
  isHoraValida,
  makeBlocoId,
  montarBlocosAgenda,
  normalizarBloco,
  paresConflitantes,
  posicionarBlocosDia,
  removeBlocoInState,
  resumoAgenda,
  setBlocoInState,
  slotToHora,
  sugerirFim,
  validarBloco,
  validarDiasEHorarios,
  type BlocoAgendaInput,
} from './agenda';
import { buildAnalysis } from './analysis';
import { agruparCadeiras, flagsCadeira, resumirEtapa } from './courses';
import type { CurriculumCtx } from './curriculum';
import {
  computeDepth,
  computeLongestPendingChain,
  countDependents,
  credMinOk,
  estimateGraduation,
  getDisciplineStatus,
  getStats,
  liberadaPara,
  listLiberadas,
  resolveDisciplina,
} from './curriculum';
import { applyMutable, mutableFromState, sortHistorico } from './history';
import { buildPlan } from './plan';
import {
  avaliarDisciplinaParaFixar,
  avaliarPreferencias,
  nextSemesterIdx,
  nextSemesterLabel,
  removePreferenceInState,
  setPreferenceInState,
} from './preferences';
import { fmtSem, isValidSem, parseSem, toIdx } from './semester';

function disc(partial: Partial<Disciplina> & { nome: string; cred: number }): Disciplina {
  return {
    sem: 1,
    prereq: [],
    tipo: 'obrig',
    ...partial,
  };
}

function hist(partial: Partial<HistoricoEntry> & { cod: string; status: HistoricoEntry['status'] }): HistoricoEntry {
  return {
    nome: partial.cod,
    cred: 4,
    sem: '2025/1',
    conceito: '-',
    ...partial,
  };
}

function makeCtx(overrides: Partial<CurriculumCtx> = {}): CurriculumCtx {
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
      totais: { obrig: 12, elet: 4, compl: 0 },
    },
    curriculo: {
      A: disc({ nome: 'Base', cred: 4 }),
      B: disc({ nome: 'Dependente 1', cred: 4, prereq: ['A'], sem: 2 }),
      C: disc({ nome: 'Dependente 2', cred: 4, prereq: ['B'], sem: 3 }),
      D: disc({ nome: 'Marco', cred: 4, prereq: ['A'], marco: true, sem: null }),
      E: disc({ nome: 'Gate obrig', cred: 4, credMin: { obrig: 8 }, sem: 4 }),
    },
    eletivas: {
      E1: disc({ nome: 'Eletiva 1', cred: 2, tipo: 'eletiva', sem: null }),
      E2: disc({ nome: 'Eletiva 2', cred: 4, tipo: 'eletiva', prereq: ['A'], sem: null }),
    },
    guia: {},
    historico: [],
    preferenciasProximoSemestre: [],
    ...overrides,
  };
}

describe('semester', () => {
  it('converts between semester strings and monotonic indexes', () => {
    expect(toIdx(2026, 2)).toBe(4053);
    expect(fmtSem(4053)).toBe('2026/2');
    expect(fmtSem(toIdx(2025, 1))).toBe('2025/1');
    expect(parseSem('2025/2')).toBe(toIdx(2025, 2));
    expect(Number.isNaN(parseSem('2025/3'))).toBe(true);
    expect(Number.isNaN(parseSem('abc'))).toBe(true);
    expect(isValidSem('2025/1')).toBe(true);
    expect(isValidSem('2025/3')).toBe(false);
    expect(isValidSem('25/1')).toBe(false);
  });
});

describe('getStats and statuses', () => {
  it('aprovada and liberada count as approved; cursando does not unlock', () => {
    const ctx = makeCtx({
      historico: [
        hist({ cod: 'A', status: 'aprovada', conceito: 'A', sem: '2025/1' }),
        hist({ cod: 'E', status: 'liberada', cred: 4, sem: '2025/2' }),
        hist({ cod: 'E1', status: 'matriculada', cred: 2, sem: '2026/2' }),
        hist({ cod: 'E2', status: 'reprovada', conceito: 'D', cred: 4, sem: '2025/2' }),
      ],
    });
    const stats = getStats(ctx);

    expect(stats.aprovadas.map((h) => h.cod).sort()).toEqual(['A', 'E']);
    expect(stats.credAprov).toBe(8);
    expect(stats.credMatr).toBe(2);
    expect(stats.credAprovObrig).toBe(8);
    expect(stats.credAprovElet).toBe(0);
    expect(stats.reprSet.has('E2')).toBe(true);
    expect(stats.reprovadas.map((h) => h.cod)).toEqual(['E2']);
    expect(stats.totalGeral).toBe(16);
    expect(stats.totalObrig).toBe(12);
    expect(stats.progresso).toBe(50);
    expect(stats.credFaltando).toBe(8);

    expect(getDisciplineStatus(ctx, stats, 'A')).toEqual({ status: 'aprovada', conceito: 'A' });
    expect(getDisciplineStatus(ctx, stats, 'E')).toEqual({ status: 'liberada', conceito: '-' });
    expect(getDisciplineStatus(ctx, stats, 'E1')).toEqual({ status: 'matriculada', conceito: '' });
    expect(getDisciplineStatus(ctx, stats, 'E2')).toEqual({ status: 'reprovada', conceito: 'D' });
    expect(getDisciplineStatus(ctx, stats, 'B')).toEqual({ status: 'pendente', conceito: '' });

    // Cursando E1 não desbloqueia E (que está liberada) nem conta como aprovada.
    expect(stats.aprovSet.has('E1')).toBe(false);
    expect(stats.matrSet.has('E1')).toBe(true);
    // Barra de obrigatórias soma aprovadas + cursando.
    expect(stats.credObrig).toBe(8);
    expect(stats.credElet).toBe(2);
  });

  it('ignores a reprovação that was later approved or is being retaken', () => {
    const ctx = makeCtx({
      historico: [
        hist({ cod: 'A', status: 'reprovada', sem: '2024/2' }),
        hist({ cod: 'A', status: 'aprovada', conceito: 'B', sem: '2025/1' }),
        hist({ cod: 'B', status: 'reprovada', sem: '2024/2' }),
        hist({ cod: 'B', status: 'matriculada', sem: '2026/2' }),
      ],
    });
    const stats = getStats(ctx);
    expect(stats.reprSet.size).toBe(0);
    expect(stats.reprovadas).toEqual([]);
  });

  it('falls back to the sum of the curriculum when totalObrig is zero', () => {
    const base = makeCtx();
    const ctx = makeCtx({ curso: { ...base.curso, totais: { obrig: 0, elet: 0, compl: 0 } } });
    const stats = getStats(ctx);
    expect(stats.totalObrig).toBe(20);
    expect(stats.totalGeral).toBe(20);
  });
});

describe('credMin and liberadaPara', () => {
  it('requires both credit gates', () => {
    const d = { credMin: { obrig: 8, elet: 4 } };
    expect(credMinOk(d, 8, 4)).toBe(true);
    expect(credMinOk(d, 7, 4)).toBe(false);
    expect(credMinOk(d, 8, 3)).toBe(false);
    expect(credMinOk({}, 0, 0)).toBe(true);
  });

  it('unlocks only with every prereq approved and credit gates met', () => {
    const ctx = makeCtx();
    const aprov = new Set(['A']);
    expect(liberadaPara(ctx.curriculo.B, aprov, 0, 0)).toBe(true);
    expect(liberadaPara(ctx.curriculo.C, aprov, 0, 0)).toBe(false);
    expect(liberadaPara(ctx.curriculo.E, aprov, 7, 4)).toBe(false);
    expect(liberadaPara(ctx.curriculo.E, aprov, 8, 0)).toBe(true);
    expect(liberadaPara(ctx.curriculo.D, aprov, 0, 0)).toBe(true);
    expect(liberadaPara(ctx.curriculo.B, new Set(), 0, 0)).toBe(false);
  });
});

describe('dependents, depth and resolve', () => {
  it('counts direct dependents and computes pending chains', () => {
    const ctx = makeCtx();
    const stats = getStats(ctx);
    const deps = countDependents(ctx);
    expect(deps.A).toBe(3); // B, D e E2 (eletiva)
    expect(deps.B).toBe(1); // C
    const depth = computeDepth(ctx, stats);
    expect(depth.C).toBe(1);
    expect(depth.B).toBe(2);
    expect(depth.A).toBe(3);
    expect(computeLongestPendingChain(ctx, stats)).toEqual(['A', 'B', 'C']);

    // Disciplina aprovada sai da cadeia (e deixa de ser dependente).
    const aprovandoB = getStats(
      makeCtx({
        historico: [hist({ cod: 'B', status: 'aprovada', conceito: 'A', cred: 4 })],
      }),
    );
    expect(computeLongestPendingChain(ctx, aprovandoB)).not.toContain('B');
    expect(computeLongestPendingChain(ctx, aprovandoB)[0]).not.toBe('B');
  });

  it('resolves history codes outside the curriculum as extra', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'XYZ001', nome: 'Externa', cred: 6, status: 'aprovada', conceito: 'A' })],
    });
    const resolved = resolveDisciplina(ctx, 'XYZ001');
    expect(resolved?.extra).toBe(true);
    expect(resolved?.nome).toBe('Externa');
    expect(resolved?.cred).toBe(6);
    expect(resolveDisciplina(ctx, 'NOPE')).toBeNull();
  });
});

describe('buildPlan', () => {
  it('skips marco credit load and respects prereqs, gates and approved credits', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);
    const plan = buildPlan(ctx, stats, 8, false);

    // Nada cursando: a simulação começa no semestre seguinte ao atual.
    expect(plan[0].idx).toBe(toIdx(2026, 2) + 1);
    const first = plan[0];
    const firstCods = first.disc.map((d) => d.cod);
    // B(4) + D(4, marco) = 8; E exige 8 créditos obrigatórios aprovados (só há 4).
    expect(firstCods).toContain('B');
    expect(firstCods).toContain('D');
    expect(firstCods).not.toContain('E');
    expect(firstCods).not.toContain('C');
    expect(first.cred).toBe(8);

    const second = plan[1];
    // Após B simulado: C (4) e E (gate 8 obrigatórios: 4 aprovados + 4 de B = 8).
    expect(second.disc.map((d) => d.cod).sort()).toEqual(['C', 'E']);
    expect(second.cred).toBe(8);
    expect(plan).toHaveLength(2);
  });

  it('lets marco be scheduled even when it exceeds the semester credit cap', () => {
    const curriculo = {
      M: disc({ nome: 'Marco puro', cred: 10, marco: true, sem: null }),
      X: disc({ nome: 'Normal', cred: 4, sem: 1 }),
    };
    const ctx = makeCtx({ curriculo, eletivas: {}, historico: [] });
    const stats = getStats(ctx);
    const plan = buildPlan(ctx, stats, 8, false);
    expect(plan[0].disc.map((d) => d.cod).sort()).toEqual(['M', 'X']);
    // Marco não consome carga: 10 está fora do cômputo, sobram 4 de X.
    expect(plan[0].cred).toBe(14);
  });

  it('includes pending electives only when requested and tracks projected elective credits', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);
    const semElet = buildPlan(ctx, stats, 20, false);
    expect(semElet.flatMap((b) => b.disc.map((d) => d.cod))).not.toContain('E1');

    const comElet = buildPlan(ctx, stats, 20, true);
    const cods = comElet.flatMap((b) => b.disc.map((d) => d.cod));
    expect(cods).toContain('E1');
    expect(cods).toContain('E2');
  });

  it('starts with the current semester block when there are enrolled courses', () => {
    const ctx = makeCtx({
      historico: [
        hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 }),
        hist({ cod: 'B', status: 'matriculada', cred: 4, sem: '2026/2' }),
      ],
    });
    const stats = getStats(ctx);
    const plan = buildPlan(ctx, stats, 8, false);
    expect(plan[0].current).toBe(true);
    expect(plan[0].idx).toBe(toIdx(2026, 2));
    expect(plan[0].disc.map((d) => d.cod)).toEqual(['B']);
    expect(plan[1].idx).toBe(toIdx(2026, 2) + 1);
    // B cursando projeta 4 créditos obrigatórios: 4 aprovados + 4 = 8, liberando o gate de E.
    expect(plan[1].disc.map((d) => d.cod).sort()).toEqual(['C', 'D', 'E']);
    // Marco (D) não consome carga: C(4) + E(4) = 8 e D entra mesmo excedendo o limite.
    expect(plan[1].cred).toBe(12);
  });
});

function stateOf(ctx: CurriculumCtx): AppState {
  return {
    perfil: ctx.perfil,
    curso: ctx.curso,
    curriculo: ctx.curriculo,
    eletivas: ctx.eletivas,
    guia: ctx.guia,
    historico: ctx.historico,
    preferenciasProximoSemestre: ctx.preferenciasProximoSemestre,
    agendaSemanal: [],
  };
}

describe('next-semester preferences', () => {
  it('pins eligible disciplines first in the next block, even electives and above the cap', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);

    // Sem fixações: B(4) + D(marco, 0 de carga) no próximo bloco.
    const semPreferencias = buildPlan(ctx, stats, 8, false);
    expect(semPreferencias[0].disc.map((d) => d.cod).sort()).toEqual(['B', 'D']);

    // Fixar uma eletiva faz ela entrar primeiro mesmo com "Eletivas: Não incluir".
    const comFixada = buildPlan(ctx, stats, 8, false, [
      { cod: 'E1', professor: 'Profa. Teste' },
    ]);
    const next = comFixada[0];
    expect(next.idx).toBe(toIdx(2027, 1));
    // A fixada E1 vem primeiro; B ocupa o resto da carga; D (marco) não consome carga.
    expect(next.disc.map((d) => d.cod)).toEqual(['E1', 'B', 'D']);
    expect(next.disc[0]).toMatchObject({
      cod: 'E1',
      fixada: true,
      professor: 'Profa. Teste',
      eletiva: true,
    });
    expect(next.disc[1].fixada).toBeUndefined();
    expect(next.disc[2]).toMatchObject({ cod: 'D', marco: true });
    expect(next.carga).toBe(6); // E1 (2) + B (4); marco não conta
    expect(next.cred).toBe(10);
    // Sem a fixação, B era o primeiro (e ocupava o bloco com D).
    expect(next.disc[0].fixada).toBe(true);
    // C e E ficam para os blocos seguintes; E1 não se repete.
    const rest = comFixada.slice(1).flatMap((b) => b.disc.map((d) => d.cod));
    expect(rest).toEqual(expect.arrayContaining(['C', 'E']));
    expect(rest).not.toContain('E1');
  });

  it('keeps pinned disciplines above the credit cap in preference order and recomputes the rest', () => {
    const ctx = makeCtx({
      curriculo: {
        A: disc({ nome: 'Base', cred: 4 }),
        X: disc({ nome: 'X', cred: 4, prereq: ['A'], sem: 2 }),
        Y: disc({ nome: 'Y', cred: 4, prereq: ['A'], sem: 3 }),
        Z: disc({ nome: 'Z', cred: 4, prereq: ['A'], sem: 4 }),
      },
      eletivas: {},
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);
    const plan = buildPlan(ctx, stats, 6, false, [{ cod: 'Y' }, { cod: 'X' }]);
    const first = plan[0];
    expect(first.idx).toBe(toIdx(2027, 1));
    expect(first.disc.map((d) => d.cod)).toEqual(['Y', 'X']);
    expect(first.disc.every((d) => d.fixada)).toBe(true);
    // 8 créditos fixados > 6 escolhidos: a UI mostra o aviso pela carga do bloco.
    expect(first.carga).toBe(8);
    expect(first.cred).toBe(8);
    // Z não coube no bloco 0 e foi para o seguinte.
    expect(plan[1].disc.map((d) => d.cod)).toEqual(['Z']);
  });

  it('pinned marco still consumes zero credit load', () => {
    const ctx = makeCtx({
      curriculo: {
        A: disc({ nome: 'Base', cred: 4 }),
        M: disc({ nome: 'Marco', cred: 10, prereq: ['A'], sem: null, marco: true }),
        B: disc({ nome: 'Normal', cred: 4, prereq: ['A'], sem: 2 }),
      },
      eletivas: {},
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);
    const plan = buildPlan(ctx, stats, 4, false, [{ cod: 'M' }]);
    const first = plan[0];
    expect(first.disc.map((d) => d.cod)).toEqual(['M', 'B']);
    expect(first.disc[0]).toMatchObject({ cod: 'M', fixada: true, marco: true });
    expect(first.carga).toBe(4); // só B consome carga
    expect(first.cred).toBe(14);
  });

  it('ignores ineligible, fulfilled, unknown or duplicated pins without breaking the plan', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const stats = getStats(ctx);
    // B é elegível; C e E não (prereq/gate abertos só por uma fixada no mesmo
    // bloco não valem: fixadas usam a projeção do início do semestre);
    // A já foi cumprida; NOPE não existe.
    const plan = buildPlan(ctx, stats, 6, false, [
      { cod: 'B', professor: 'Prof. X' },
      { cod: 'C' },
      { cod: 'E' },
      { cod: 'A' },
      { cod: 'NOPE' },
      { cod: 'b', professor: 'Duplicada' },
    ]);
    const first = plan[0];
    // Só B entra fixada no próximo bloco; D (marco, sem carga) entra no fluxo normal.
    expect(first.disc.map((d) => d.cod)).toEqual(['B', 'D']);
    expect(first.disc[0]).toMatchObject({ cod: 'B', fixada: true, professor: 'Prof. X' });
    expect(first.disc[1].fixada).toBeUndefined();
    expect(first.carga).toBe(4);

    const all = plan.flatMap((b) => b.disc);
    // C e E aparecem depois, no fluxo normal (sem fixada).
    const c = all.find((d) => d.cod === 'C');
    const e = all.find((d) => d.cod === 'E');
    expect(c).toBeTruthy();
    expect(e).toBeTruthy();
    expect(c?.fixada).toBeUndefined();
    expect(e?.fixada).toBeUndefined();
    // Já cumprida e desconhecida nunca entram no plano.
    expect(all.some((d) => d.cod === 'A' || d.cod === 'NOPE')).toBe(false);
    // Nenhuma disciplina repetida entre blocos.
    const cods = all.map((d) => d.cod);
    expect(new Set(cods).size).toBe(cods.length);
  });

  it('evaluates pin status and persists preferences locally', () => {
    const ctx = makeCtx({
      historico: [
        hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 }),
        hist({ cod: 'E1', status: 'liberada', cred: 2 }),
        hist({ cod: 'B', status: 'matriculada', cred: 4, sem: '2026/2' }),
      ],
      preferenciasProximoSemestre: [
        { cod: 'd' },
        { cod: 'D', professor: 'Ignorado' },
        { cod: 'NOPE' },
      ],
    });
    const stats = getStats(ctx);
    expect(nextSemesterIdx(ctx)).toBe(toIdx(2027, 1));
    expect(nextSemesterLabel(ctx)).toBe('2027/1');

    expect(avaliarDisciplinaParaFixar(ctx, stats, 'D').estado).toBe('aplicada');
    // B está cursando e deve ser concluída até o próximo semestre: C fica elegível.
    expect(avaliarDisciplinaParaFixar(ctx, stats, 'C').estado).toBe('aplicada');
    expect(avaliarDisciplinaParaFixar(ctx, stats, 'B').estado).toBe('cursando');
    expect(avaliarDisciplinaParaFixar(ctx, stats, 'A').estado).toBe('cumprida');
    expect(avaliarDisciplinaParaFixar(ctx, stats, 'E1').estado).toBe('cumprida');
    expect(avaliarDisciplinaParaFixar(ctx, stats, 'ZZZ').estado).toBe('desconhecida');

    const gateCtx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    });
    const gateStats = getStats(gateCtx);
    const gateEval = avaliarDisciplinaParaFixar(gateCtx, gateStats, 'E');
    expect(gateEval.estado).toBe('inelegivel');
    expect(gateEval.motivos.join(' ')).toContain('8 créditos obrigatórios');
    const prereqEval = avaliarDisciplinaParaFixar(gateCtx, gateStats, 'C');
    expect(prereqEval.estado).toBe('inelegivel');
    expect(prereqEval.motivos.join(' ')).toContain('Pré-requisito pendente: B');
    expect(avaliarDisciplinaParaFixar(gateCtx, gateStats, 'B').estado).toBe('aplicada');
    expect(avaliarDisciplinaParaFixar(gateCtx, gateStats, 'D').estado).toBe('aplicada');

    // avaliarPreferencias mantém a primeira ocorrência e deduplica.
    const avaliadas = avaliarPreferencias(ctx, stats);
    expect(avaliadas.map((p) => p.cod)).toEqual(['D', 'NOPE']);
    expect(avaliadas[0].estado).toBe('aplicada');
    expect(avaliadas[0].professor).toBeUndefined();
    expect(avaliadas[1].estado).toBe('desconhecida');

    // Persistência local.
    let state = stateOf(makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 4 })],
    }));
    const added = setPreferenceInState(state, ' d ', '  Profa. Teste  ');
    expect(added.preferenciasProximoSemestre).toEqual([
      { cod: 'D', professor: 'Profa. Teste' },
    ]);
    expect(added).not.toBe(state);
    expect(state.preferenciasProximoSemestre).toEqual([]);
    // Idempotente quando nada muda.
    expect(setPreferenceInState(added, 'D', 'Profa. Teste')).toBe(added);
    // Limpar professor mantém a disciplina fixada.
    const noProf = setPreferenceInState(added, 'D', '   ');
    expect(noProf.preferenciasProximoSemestre).toEqual([{ cod: 'D' }]);
    expect(setPreferenceInState(noProf, 'D', '')).toBe(noProf);
    // Remover.
    const removed = removePreferenceInState(noProf, 'd');
    expect(removed.preferenciasProximoSemestre).toEqual([]);
    expect(removed.historico).toHaveLength(1);
    expect(removePreferenceInState(removed, 'D')).toBe(removed);

    // Limite de 20 preferências.
    state = added;
    for (let i = 0; i < 20; i += 1) {
      state = setPreferenceInState(state, `P${String(i).padStart(2, '0')}`);
    }
    expect(state.preferenciasProximoSemestre).toHaveLength(20);
    const overflow = setPreferenceInState(state, 'EXTRA');
    expect(overflow).toBe(state);
    expect(overflow.preferenciasProximoSemestre).toHaveLength(20);
  });
});

describe('analysis alerts', () => {
  it('produces structured parts without raw HTML', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'B', status: 'reprovada', conceito: 'D', cred: 4 })],
    });
    const stats = getStats(ctx);
    const alerts = buildAnalysis(ctx, stats);
    expect(alerts.length).toBeGreaterThan(0);
    for (const alert of alerts) {
      expect(Array.isArray(alert.parts)).toBe(true);
      for (const part of alert.parts) {
        expect('text' in part || 'strong' in part).toBe(true);
        if ('text' in part) expect(part.text).not.toMatch(/<[a-z]/i);
      }
    }
    const reprAlert = alerts.find((a) => a.parts.some((p) => 'strong' in p && p.strong === 'B'));
    expect(reprAlert).toBeTruthy();

    // Resumo (progresso/formatura e liberadas) vive no CourseSummary, não nos alertas.
    expect(listLiberadas(ctx, stats)).toEqual(['A']);
    const est = estimateGraduation(ctx, stats);
    // Faltam 16 créditos, 0 cursando, média de 20 cr/semestre: 1 semestre a partir de 2026/2.
    expect(est.semestresRestantes).toBe(1);
    expect(est.label).toBe('2027/1');
    expect(est.credPerSem).toBe(20);
  });

  it('names the full longest pending chain in the analysis alert', () => {
    const ctx = makeCtx({
      curriculo: {
        A: disc({ nome: 'Base', cred: 4 }),
        B: disc({ nome: 'Dependente 1', cred: 4, prereq: ['A'], sem: 2 }),
        C: disc({ nome: 'Dependente 2', cred: 4, prereq: ['B'], sem: 3 }),
        F: disc({ nome: 'Dependente 3', cred: 4, prereq: ['C'], sem: 5 }),
      },
      // Eletiva que depende da última obrigatória não pode alongar a cadeia.
      eletivas: {
        OPT: disc({ nome: 'Eletiva', cred: 4, prereq: ['F'], tipo: 'eletiva', sem: null }),
      },
    });
    const stats = getStats(ctx);
    expect(computeLongestPendingChain(ctx, stats)).toEqual(['A', 'B', 'C', 'F']);

    const alerts = buildAnalysis(ctx, stats);
    const chainAlert = alerts.find((alert) => alert.icon === 'chain');
    expect(chainAlert).toBeTruthy();
    const text = chainAlert!.parts
      .map((part) => ('text' in part ? part.text : part.strong))
      .join('');
    expect(text).toContain('4 disciplinas em sequência');
    expect(text).toContain('A → B → C → F');
    expect(text).toContain('Cada uma depende da anterior');
    expect(text).toContain('pelo menos 4 semestres');
    const linked = chainAlert!.parts.flatMap((part) =>
      'cod' in part && part.cod ? [part.cod] : [],
    );
    expect(linked).toEqual(['A', 'B', 'C', 'F']);
  });

  it('does not count an elective leaf as part of the mandatory pending chain', () => {
    const ctx = makeCtx({
      curriculo: {
        A: disc({ nome: 'Base', cred: 4 }),
        B: disc({ nome: 'Dependente 1', cred: 4, prereq: ['A'], sem: 2 }),
        C: disc({ nome: 'Dependente 2', cred: 4, prereq: ['B'], sem: 3 }),
      },
      eletivas: {
        OPT: disc({ nome: 'Eletiva dependente', cred: 4, prereq: ['C'], tipo: 'eletiva', sem: null }),
      },
    });
    const stats = getStats(ctx);
    expect(computeLongestPendingChain(ctx, stats)).toEqual(['A', 'B', 'C']);
    expect(buildAnalysis(ctx, stats).some((alert) => alert.icon === 'chain')).toBe(false);
  });

  it('keeps elective prerequisites required by a mandatory course in the chain', () => {
    const ctx = makeCtx({
      curriculo: {
        A: disc({ nome: 'Base', cred: 4 }),
        B: disc({ nome: 'Dependente 1', cred: 4, prereq: ['A'], sem: 2 }),
        C: disc({ nome: 'Obrigatória que exige eletiva', cred: 4, prereq: ['OPT'], sem: 4 }),
      },
      eletivas: {
        OPT: disc({ nome: 'Pré-requisito eletivo', cred: 4, prereq: ['B'], tipo: 'eletiva', sem: null }),
      },
    });
    const stats = getStats(ctx);
    expect(computeLongestPendingChain(ctx, stats)).toEqual(['A', 'B', 'OPT', 'C']);
  });

  it('estimates graduation discounting current credits and handles empty totals', () => {
    const ctx = makeCtx({
      historico: [hist({ cod: 'A', status: 'aprovada', conceito: 'A', cred: 12 })],
    });
    const stats = getStats(ctx);
    // credFaltando = 4; com 10 créditos por semestre -> 1 semestre.
    const est = estimateGraduation(
      { perfil: { ...ctx.perfil, creditosPorSemestre: 10 } },
      stats,
    );
    expect(est.semestresRestantes).toBe(1);
    expect(est.label).toBe('2027/1');

    const vazio = makeCtx({
      curso: { ...ctx.curso, totais: { obrig: 0, elet: 0, compl: 0 } },
      curriculo: {},
      eletivas: {},
    });
    const statsVazio = getStats(vazio);
    expect(statsVazio.totalGeral).toBe(0);
    expect(estimateGraduation(vazio, statsVazio).semestresRestantes).toBe(0);
    expect(listLiberadas(vazio, statsVazio)).toEqual([]);
  });
});

describe('history helpers', () => {
  it('sorts by semester index then code and preserves mutable mapping', () => {
    const ctx = makeCtx({
      historico: [
        hist({ cod: 'Z', sem: '2026/1', status: 'matriculada' }),
        hist({ cod: 'B', sem: '2025/2', status: 'aprovada', conceito: 'B' }),
        hist({ cod: 'A', sem: '2025/2', status: 'aprovada', conceito: 'A' }),
      ],
    });
    const sorted = sortHistorico(ctx.historico);
    expect(sorted.map((h) => `${h.sem}:${h.cod}`)).toEqual([
      '2025/2:A',
      '2025/2:B',
      '2026/1:Z',
    ]);

    const state: AppState = {
      perfil: ctx.perfil,
      curso: ctx.curso,
      curriculo: ctx.curriculo,
      eletivas: ctx.eletivas,
      guia: ctx.guia,
      historico: sorted,
      preferenciasProximoSemestre: [],
      agendaSemanal: [],
    };
    const mutable = mutableFromState(state);
    mutable.perfil.nome = 'Novo Nome';
    mutable.historico = [hist({ cod: 'A', sem: '2025/2', status: 'liberada', conceito: 'A' })];
    mutable.preferenciasProximoSemestre = [{ cod: 'A', professor: 'Profa. Teste' }];

    expect('cursoTotais' in mutable).toBe(false);
    const applied = applyMutable(state, mutable);
    expect(applied.perfil.nome).toBe('Novo Nome');
    expect(applied.perfil.cursoId).toBe('CIC');
    expect(applied.curso.totais.elet).toBe(4);
    expect(applied.curso.totais.obrig).toBe(12);
    expect(applied.historico).toHaveLength(1);
    expect(applied.historico[0].status).toBe('liberada');
    expect(applied.preferenciasProximoSemestre).toEqual([
      { cod: 'A', professor: 'Profa. Teste' },
    ]);
    // Não muta o estado original.
    expect(state.perfil.nome).toBe('Aluno Teste');
    expect(state.historico).toHaveLength(3);
    expect(state.preferenciasProximoSemestre).toEqual([]);
    expect(state.agendaSemanal).toEqual([]);
  });
});

describe('weekly schedule', () => {
  function bloco(partial: Partial<BlocoAgenda> & { id: string; nome: string }): BlocoAgenda {
    return {
      tipo: 'disciplina',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      ...partial,
    };
  }

  it('handles 30-minute slots between 07:30 and 22:30', () => {
    expect(AGENDA_SLOTS).toBe(30);
    expect(AGENDA_HORAS[0]).toBe('07:30');
    expect(AGENDA_HORAS[AGENDA_SLOTS]).toBe('22:30');
    expect(isHoraValida('07:30')).toBe(true);
    expect(isHoraValida('22:30')).toBe(true);
    expect(isHoraValida('22:00')).toBe(true);
    expect(isHoraValida('07:00')).toBe(false);
    expect(isHoraValida('22:45')).toBe(false);
    expect(isHoraValida('08:15')).toBe(false);
    expect(isHoraValida('7:30')).toBe(false);
    expect(horaToSlot('07:30')).toBe(0);
    expect(horaToSlot('08:00')).toBe(1);
    expect(horaToSlot('22:30')).toBe(30);
    expect(horaToSlot('07:00')).toBe(-1);
    expect(horaToSlot('08:15')).toBe(-1);
    expect(slotToHora(0)).toBe('07:30');
    expect(slotToHora(30)).toBe('22:30');
    expect(sugerirFim('07:30')).toBe('08:30');
    expect(sugerirFim('21:30')).toBe('22:30');
    expect(sugerirFim('22:00')).toBe('22:30');
  });

  it('validates and normalizes discipline and bolsa blocks', () => {
    const input: BlocoAgendaInput = {
      tipo: 'disciplina',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      nome: '  Cálculo A  ',
      cod: ' inf01145 ',
      responsavel: '  Profa. X  ',
      local: ' Sala 101 ',
      observacao: '  Levar calculadora  ',
    };
    expect(validarBloco(input)).toEqual({});
    expect(normalizarBloco(input, 'bloco-1')).toEqual({
      id: 'bloco-1',
      tipo: 'disciplina',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      nome: 'Cálculo A',
      cod: 'INF01145',
      responsavel: 'Profa. X',
      local: 'Sala 101',
      observacao: 'Levar calculadora',
    });
    // Bolsa nunca guarda código; campos opcionais vazios são omitidos.
    expect(
      normalizarBloco(
        { ...input, tipo: 'bolsa', cod: 'INF01145', responsavel: '  ', local: '', observacao: '' },
        'bloco-2',
      ),
    ).toEqual({
      id: 'bloco-2',
      tipo: 'bolsa',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      nome: 'Cálculo A',
    });

    expect(validarBloco({ ...input, inicio: '07:00' }).inicio).toBeTruthy();
    expect(validarBloco({ ...input, fim: '09:15' }).fim).toBeTruthy();
    expect(validarBloco({ ...input, fim: '07:30' }).fim).toBeTruthy();
    expect(validarBloco({ ...input, dia: 6 }).dia).toBeTruthy();
    expect(validarBloco({ ...input, nome: '  ' }).nome).toBeTruthy();
    expect(validarBloco({ ...input, nome: 'X' }).nome).toBeTruthy();
    expect(validarBloco({ ...input, nome: 'a'.repeat(121) }).nome).toBeTruthy();
    expect(validarBloco({ ...input, cod: 'CODIGO COM ESPACO' }).cod).toBeTruthy();
    expect(validarBloco({ ...input, cod: 'X' }).cod).toBeTruthy();
    expect(validarBloco({ ...input, responsavel: 'a'.repeat(81) }).responsavel).toBeTruthy();
    expect(validarBloco({ ...input, local: 'a'.repeat(81) }).local).toBeTruthy();
    expect(validarBloco({ ...input, observacao: 'a'.repeat(301) }).observacao).toBeTruthy();
    expect(makeBlocoId()).toMatch(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/);
    expect(makeBlocoId()).not.toBe(makeBlocoId());
  });

  it('positions overlapping blocks in lanes and detects conflicts', () => {
    const a = bloco({ id: 'a', nome: 'A', inicio: '07:30', fim: '09:30' });
    const b = bloco({ id: 'b', nome: 'B', inicio: '08:30', fim: '10:30' });
    const c = bloco({ id: 'c', nome: 'C', tipo: 'bolsa', inicio: '10:30', fim: '12:30' });
    const d = bloco({ id: 'd', nome: 'D', tipo: 'bolsa', inicio: '11:00', fim: '12:00' });
    const otherDay = bloco({ id: 'e', nome: 'E', dia: 2, inicio: '08:00', fim: '10:00' });

    const layout = posicionarBlocosDia([c, b, a, d]);
    const byId = Object.fromEntries(layout.map((item) => [item.bloco.id, item]));
    // A e B se sobrepõem (2 faixas); C e D formam outro grupo (2 faixas).
    expect(byId.a).toMatchObject({ startSlot: 0, endSlot: 4, lane: 0, lanes: 2 });
    expect(byId.b).toMatchObject({ startSlot: 2, endSlot: 6, lane: 1, lanes: 2 });
    expect(byId.c).toMatchObject({ startSlot: 6, endSlot: 10, lane: 0, lanes: 2 });
    expect(byId.d).toMatchObject({ startSlot: 7, endSlot: 9, lane: 1, lanes: 2 });

    expect(conflita(a, b)).toBe(true);
    expect(conflita(a, c)).toBe(false); // encostados não conflitam
    expect(conflita(a, otherDay)).toBe(false);
    expect(conflita(a, a)).toBe(false);
    expect(conflitosDoBloco([a, b, c, otherDay], b).map((item) => item.id)).toEqual(['a']);
    const pairs = paresConflitantes([a, b, c, d, otherDay]).map(([x, y]) =>
      [x.id, y.id].sort().join('-'),
    );
    expect(pairs.sort()).toEqual(['a-b', 'c-d']);
  });

  it('adds, updates and removes blocks immutably in state', () => {
    const ctx = makeCtx();
    const initial = stateOf(ctx);
    const input: BlocoAgenda = {
      id: 'bloco-1',
      tipo: 'disciplina',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      nome: 'Cálculo A',
      cod: ' inf01145 ',
      responsavel: '  Profa. X  ',
    };
    const added = setBlocoInState(initial, input);
    expect(added).not.toBe(initial);
    expect(added.agendaSemanal).toEqual([
      {
        id: 'bloco-1',
        tipo: 'disciplina',
        dia: 1,
        inicio: '07:30',
        fim: '09:30',
        nome: 'Cálculo A',
        cod: 'INF01145',
        responsavel: 'Profa. X',
      },
    ]);
    expect(initial.agendaSemanal).toEqual([]);
    expect(added.historico).toEqual(initial.historico);
    expect(added.preferenciasProximoSemestre).toEqual(initial.preferenciasProximoSemestre);
    expect(setBlocoInState(added, input)).toBe(added);

    const updated = setBlocoInState(added, {
      ...input,
      dia: 3,
      inicio: '10:00',
      fim: '12:00',
      nome: 'Cálculo B',
    });
    expect(updated.agendaSemanal).toEqual([
      {
        id: 'bloco-1',
        tipo: 'disciplina',
        dia: 3,
        inicio: '10:00',
        fim: '12:00',
        nome: 'Cálculo B',
        cod: 'INF01145',
        responsavel: 'Profa. X',
      },
    ]);

    // Blocos inválidos são ignorados sem alterar o estado.
    expect(setBlocoInState(added, { ...input, id: 'bloco-2', fim: '07:30' })).toBe(added);
    expect(setBlocoInState(added, { ...input, id: 'bloco-2', cod: 'CÓDIGO' })).toBe(added);
    expect(setBlocoInState(added, { ...input, id: 'invalido com espaco' })).toBe(added);
    expect(setBlocoInState(added, { ...input, id: 'bloco-2', nome: 'X' })).toBe(added);

    const removed = removeBlocoInState(updated, 'bloco-1');
    expect(removed).not.toBe(updated);
    expect(removed.agendaSemanal).toEqual([]);
    expect(removeBlocoInState(removed, 'bloco-1')).toBe(removed);

    // Cliente/snapshot antigo sem agendaSemanal continua funcionando.
    const legacy = { ...initial } as Partial<AppState>;
    delete legacy.agendaSemanal;
    expect(mutableFromState(legacy as AppState).agendaSemanal).toEqual([]);
    const legacyAdded = setBlocoInState(legacy as AppState, input);
    expect(legacyAdded.agendaSemanal).toHaveLength(1);

    // Limite de 200 blocos: novos são ignorados, edições continuam permitidas.
    let full = initial;
    for (let i = 0; i < 200; i += 1) {
      full = setBlocoInState(full, {
        id: `b${i}`,
        tipo: 'bolsa',
        dia: (i % 5) + 1,
        inicio: '07:30',
        fim: '08:00',
        nome: `Bolsa ${i}`,
      });
    }
    expect(full.agendaSemanal).toHaveLength(200);
    expect(
      setBlocoInState(full, {
        id: 'extra',
        tipo: 'bolsa',
        dia: 1,
        inicio: '20:00',
        fim: '20:30',
        nome: 'Extra',
      }),
    ).toBe(full);
    const editedFull = setBlocoInState(full, { ...full.agendaSemanal[0], nome: 'Renomeada' });
    expect(editedFull.agendaSemanal[0].nome).toBe('Renomeada');
  });

  it('counts distinct disciplines and bolsas instead of blocks', () => {
    expect(resumoAgenda([])).toEqual({
      disciplinas: 0,
      bolsas: 0,
      blocosDisciplina: 0,
      blocosBolsa: 0,
      totalBlocos: 0,
      totalMinutos: 0,
    });

    // Mesma disciplina em 3 encontros (mesmo horário em dias diferentes e em outro horário).
    const agenda: BlocoAgenda[] = [
      bloco({ id: 'calc-1', nome: 'Cálculo A', cod: 'MAT01167', dia: 1, inicio: '07:30', fim: '09:30' }),
      bloco({
        id: 'calc-2',
        nome: 'Cálculo A - Turma B',
        cod: ' mat01167 ',
        dia: 3,
        inicio: '07:30',
        fim: '09:30',
      }),
      bloco({ id: 'calc-3', nome: 'Cálculo A', cod: 'MAT01167', dia: 5, inicio: '10:00', fim: '12:00' }),
      // Blocos sem código: agrupados pelo nome normalizado (acentos, caixa e espaços).
      bloco({ id: 'est-1', nome: 'Estágio Supervisionado', dia: 2, inicio: '08:00', fim: '10:00' }),
      bloco({ id: 'est-2', nome: '  estagio   supervisionado ', dia: 4, inicio: '14:00', fim: '16:00' }),
      bloco({ id: 'out-1', nome: 'Outra disciplina', dia: 5, inicio: '14:00', fim: '15:00' }),
      // Bolsa repetida em dias diferentes conta uma vez; outra bolsa conta à parte.
      bloco({ id: 'bolsa-1', tipo: 'bolsa', nome: 'Monitoria', dia: 1, inicio: '18:00', fim: '19:00' }),
      bloco({ id: 'bolsa-2', tipo: 'bolsa', nome: ' monitoria ', dia: 3, inicio: '18:00', fim: '19:00' }),
      bloco({
        id: 'bolsa-3',
        tipo: 'bolsa',
        nome: 'Iniciação Científica',
        dia: 5,
        inicio: '18:00',
        fim: '19:00',
      }),
    ];

    expect(resumoAgenda(agenda)).toEqual({
      disciplinas: 3,
      bolsas: 2,
      blocosDisciplina: 6,
      blocosBolsa: 3,
      totalBlocos: 9,
      totalMinutos: 14 * 60,
    });
    expect(chaveBlocoAgenda(agenda[0])).toBe(chaveBlocoAgenda(agenda[1]));
    expect(chaveBlocoAgenda(agenda[3])).toBe(chaveBlocoAgenda(agenda[4]));
    expect(chaveBlocoAgenda(agenda[0])).not.toBe(chaveBlocoAgenda(agenda[3]));
    expect(chaveBlocoAgenda({ tipo: 'bolsa', cod: 'MAT01167', nome: 'Monitoria' })).toBe(
      chaveBlocoAgenda({ tipo: 'bolsa', nome: 'MONITORIA' }),
    );
  });

  it('validates multiple days and time ranges with per-row errors', () => {
    expect(
      validarDiasEHorarios(
        [1, 3],
        [
          { inicio: '07:30', fim: '09:30' },
          { inicio: '10:00', fim: '12:00' },
        ],
      ),
    ).toEqual({ porHorario: {} });

    const semDia = validarDiasEHorarios([], [{ inicio: '07:30', fim: '09:30' }]);
    expect(semDia.dias).toBeTruthy();
    expect(semDia.porHorario).toEqual({});
    expect(validarDiasEHorarios([0, 6], [{ inicio: '07:30', fim: '09:30' }]).dias).toBeTruthy();
    expect(validarDiasEHorarios([1], []).horarios).toBeTruthy();

    const comErros = validarDiasEHorarios(
      [1, 2],
      [
        { inicio: '07:00', fim: '09:30' },
        { inicio: '10:00', fim: '10:00' },
        { inicio: '13:30', fim: '15:00' },
      ],
    );
    expect(comErros.dias).toBeUndefined();
    expect(comErros.porHorario[0]?.inicio).toBeTruthy();
    expect(comErros.porHorario[0]?.fim).toBeUndefined();
    expect(comErros.porHorario[1]?.fim).toBeTruthy();
    expect(comErros.porHorario[2]).toBeUndefined();
  });

  it('combines every selected day with every time range, sorted and deduplicated', () => {
    const combos = combinarDiasHorarios(
      [3, 1, 3, 0, 9],
      [
        { inicio: '10:00', fim: '12:00' },
        { inicio: ' 07:30 ', fim: ' 09:30 ' },
        { inicio: '07:30', fim: '09:30' },
      ],
    );
    expect(combos).toEqual([
      { dia: 1, inicio: '07:30', fim: '09:30' },
      { dia: 1, inicio: '10:00', fim: '12:00' },
      { dia: 3, inicio: '07:30', fim: '09:30' },
      { dia: 3, inicio: '10:00', fim: '12:00' },
    ]);
    expect(new Set(combos.map(chaveDiaHorario)).size).toBe(4);
    expect(combinarDiasHorarios([], [{ inicio: '07:30', fim: '09:30' }])).toEqual([]);
    expect(combinarDiasHorarios([1, 2], [])).toEqual([]);
  });

  it('builds one normalized block per combination with distinct ids', () => {
    const combos = combinarDiasHorarios(
      [1, 5],
      [
        { inicio: '07:30', fim: '09:30' },
        { inicio: '10:00', fim: '12:00' },
      ],
    );
    let seq = 0;
    const blocos = montarBlocosAgenda(
      {
        tipo: 'disciplina',
        nome: '  Cálculo A  ',
        cod: ' inf01145 ',
        responsavel: '  Profa. X  ',
        local: '  ',
        observacao: ' Turma B ',
      },
      combos,
      () => `bl-${(seq += 1)}`,
    );
    expect(blocos.map((b) => [b.id, b.dia, b.inicio, b.fim])).toEqual([
      ['bl-1', 1, '07:30', '09:30'],
      ['bl-2', 1, '10:00', '12:00'],
      ['bl-3', 5, '07:30', '09:30'],
      ['bl-4', 5, '10:00', '12:00'],
    ]);
    expect(blocos[0]).toEqual({
      id: 'bl-1',
      tipo: 'disciplina',
      dia: 1,
      inicio: '07:30',
      fim: '09:30',
      nome: 'Cálculo A',
      cod: 'INF01145',
      responsavel: 'Profa. X',
      observacao: 'Turma B',
    });
    expect(blocos.every((b) => Object.keys(validarBloco(b)).length === 0)).toBe(true);

    const bolsa = montarBlocosAgenda(
      { tipo: 'bolsa', nome: 'Monitoria', cod: 'INF01145' },
      combos,
      () => `bl-${(seq += 1)}`,
    );
    expect(bolsa.map((b) => b.id)).toEqual(['bl-5', 'bl-6', 'bl-7', 'bl-8']);
    expect(bolsa.every((b) => !('cod' in b) && !('responsavel' in b))).toBe(true);
  });

  it('adds a batch of blocks immutably, skipping duplicates/invalid and respecting the limit', () => {
    const initial = stateOf(makeCtx());
    expect(addBlocosInState(initial, [])).toBe(initial);

    const lote: BlocoAgenda[] = [
      bloco({
        id: 'novo-1',
        nome: 'Cálculo A',
        cod: ' mat01167 ',
        dia: 1,
        inicio: '07:30',
        fim: '09:30',
      }),
      bloco({
        id: 'novo-2',
        nome: 'Cálculo A',
        cod: 'MAT01167',
        dia: 3,
        inicio: '07:30',
        fim: '09:30',
      }),
      bloco({ id: 'novo-2', nome: 'Duplicado', dia: 5, inicio: '10:00', fim: '12:00' }),
      bloco({ id: 'novo-3', nome: 'X', dia: 2, inicio: '10:00', fim: '12:00' }),
      bloco({ id: 'novo-4', nome: 'Inválido', dia: 2, inicio: '12:00', fim: '10:00' }),
    ];
    const added = addBlocosInState(initial, lote);
    expect(added).not.toBe(initial);
    expect(added.agendaSemanal).toEqual([
      {
        id: 'novo-1',
        tipo: 'disciplina',
        dia: 1,
        inicio: '07:30',
        fim: '09:30',
        nome: 'Cálculo A',
        cod: 'MAT01167',
      },
      {
        id: 'novo-2',
        tipo: 'disciplina',
        dia: 3,
        inicio: '07:30',
        fim: '09:30',
        nome: 'Cálculo A',
        cod: 'MAT01167',
      },
    ]);
    expect(initial.agendaSemanal).toEqual([]);
    expect(added.historico).toEqual(initial.historico);
    expect(added.preferenciasProximoSemestre).toEqual(initial.preferenciasProximoSemestre);

    // Ids já existentes são ignorados; lote só com inválidos não altera o estado.
    const again = addBlocosInState(added, [
      bloco({ id: 'novo-1', nome: 'Repetido', dia: 2, inicio: '07:30', fim: '08:30' }),
      bloco({ id: 'novo-5', nome: 'Novo', dia: 2, inicio: '07:30', fim: '08:30' }),
    ]);
    expect(again.agendaSemanal?.map((b) => b.id)).toEqual(['novo-1', 'novo-2', 'novo-5']);
    expect(
      addBlocosInState(added, [
        bloco({ id: 'ruim', nome: 'X', dia: 1, inicio: '07:30', fim: '08:30' }),
      ]),
    ).toBe(added);

    // Limite: 200 blocos no total; lote que ultrapassa não adiciona nada.
    const base = Array.from({ length: 199 }, (_, i) =>
      bloco({
        id: `b${i}`,
        tipo: 'bolsa',
        nome: `Bolsa ${i}`,
        dia: (i % 5) + 1,
        inicio: '07:30',
        fim: '08:00',
      }),
    );
    const quaseCheio = addBlocosInState(initial, base);
    expect(quaseCheio.agendaSemanal).toHaveLength(199);
    expect(
      addBlocosInState(quaseCheio, [
        bloco({ id: 'extra-1', tipo: 'bolsa', nome: 'Extra 1', dia: 1, inicio: '20:00', fim: '20:30' }),
        bloco({ id: 'extra-2', tipo: 'bolsa', nome: 'Extra 2', dia: 2, inicio: '20:00', fim: '20:30' }),
      ]),
    ).toBe(quaseCheio);
    const cheio = addBlocosInState(quaseCheio, [
      bloco({ id: 'extra-1', tipo: 'bolsa', nome: 'Extra 1', dia: 1, inicio: '20:00', fim: '20:30' }),
    ]);
    expect(cheio.agendaSemanal).toHaveLength(200);

    // Cliente/snapshot antigo sem agendaSemanal continua funcionando.
    const legacy = { ...initial } as Partial<AppState>;
    delete legacy.agendaSemanal;
    const legacyAdded = addBlocosInState(legacy as AppState, [
      bloco({ id: 'legacy-1', nome: 'Legado', dia: 2, inicio: '07:30', fim: '08:30' }),
    ]);
    expect(legacyAdded.agendaSemanal?.map((b) => b.id)).toEqual(['legacy-1']);
  });
});

describe('courses stages and flags', () => {
  it('flags concluded and available disciplines distinctly', () => {
    expect(flagsCadeira('aprovada', true)).toEqual({
      concluida: true,
      liberadaParaCursar: false,
      bloqueada: false,
    });
    expect(flagsCadeira('liberada', true)).toEqual({
      concluida: true,
      liberadaParaCursar: false,
      bloqueada: false,
    });
    expect(flagsCadeira('pendente', true)).toEqual({
      concluida: false,
      liberadaParaCursar: true,
      bloqueada: false,
    });
    expect(flagsCadeira('eletiva', true)).toEqual({
      concluida: false,
      liberadaParaCursar: true,
      bloqueada: false,
    });
    expect(flagsCadeira('reprovada', true)).toEqual({
      concluida: false,
      liberadaParaCursar: true,
      bloqueada: false,
    });
    expect(flagsCadeira('pendente', false)).toEqual({
      concluida: false,
      liberadaParaCursar: false,
      bloqueada: true,
    });
    expect(flagsCadeira('matriculada', true)).toEqual({
      concluida: false,
      liberadaParaCursar: false,
      bloqueada: false,
    });
  });

  it('groups required courses by etapa and always puts electives last', () => {
    const ctx = {
      eletivas: {
        E1: disc({ nome: 'Eletiva A', cred: 2, tipo: 'eletiva', sem: null }),
        E2: disc({ nome: 'Eletiva com sem', cred: 4, tipo: 'eletiva', sem: 1 }),
      },
    };
    const items = [
      {
        cod: 'B',
        nome: 'Beta',
        cred: 4,
        sem: 2,
        tipo: 'obrig' as const,
        concluida: false,
        liberadaParaCursar: true,
      },
      {
        cod: 'A',
        nome: 'Alfa',
        cred: 6,
        sem: 1,
        tipo: 'obrig' as const,
        concluida: true,
        liberadaParaCursar: false,
      },
      {
        cod: 'M',
        nome: 'Marco sem etapa',
        cred: 0,
        sem: null,
        tipo: 'obrig' as const,
        concluida: false,
        liberadaParaCursar: false,
      },
      {
        cod: 'C',
        nome: 'Gama',
        cred: 2,
        sem: 2,
        tipo: 'obrig' as const,
        concluida: false,
        liberadaParaCursar: false,
      },
      {
        cod: 'E1',
        nome: 'Eletiva A',
        cred: 2,
        sem: null,
        tipo: 'eletiva' as const,
        concluida: false,
        liberadaParaCursar: true,
      },
      {
        cod: 'E2',
        nome: 'Eletiva com sem',
        cred: 4,
        sem: 1,
        tipo: 'eletiva' as const,
        concluida: false,
        liberadaParaCursar: false,
      },
    ];

    const grupos = agruparCadeiras(ctx, items);
    expect(grupos.map((g) => [g.id, g.titulo, g.tipo, g.items.map((i) => i.cod)])).toEqual([
      ['etapa-1', 'Etapa 1', 'etapa', ['A']],
      ['etapa-2', 'Etapa 2', 'etapa', ['B', 'C']],
      ['outras', 'Outras obrigatórias', 'outras', ['M']],
      ['eletivas', 'Eletivas', 'eletivas', ['E1', 'E2']],
    ]);
    expect(resumirEtapa(grupos[1].items)).toEqual({
      total: 2,
      creditos: 6,
      concluidas: 0,
      liberadas: 1,
    });
    expect(agruparCadeiras(ctx, [])).toEqual([]);
  });
});
