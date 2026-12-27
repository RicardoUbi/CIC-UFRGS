import type { CurriculumCtx, Stats } from './curriculum';
import {
  computeLongestPendingChain,
  countDependents,
  discMap,
  listLiberadas,
} from './curriculum';

export type AlertType = 'info' | 'warn' | 'ok' | 'danger';

/**
 * Parte de um alerta: texto simples ou trecho em destaque (negrito). Nunca HTML.
 * Quando o trecho em destaque é o código de uma disciplina, `cod` permite abri-la.
 */
export type AlertPart = { text: string } | { strong: string; cod?: string };

export type AlertIconKey =
  | 'calendar'
  | 'warning'
  | 'target'
  | 'check'
  | 'chain'
  | 'lightbulb'
  | 'graduation';

export interface AnalysisAlert {
  type: AlertType;
  icon: AlertIconKey;
  parts: AlertPart[];
}

const t = (text: string): AlertPart => ({ text });
const b = (strong: string): AlertPart => ({ strong });
const link = (cod: string): AlertPart => ({ strong: cod, cod });

export function buildAnalysis(ctx: CurriculumCtx, stats: Stats): AnalysisAlert[] {
  const alerts: AnalysisAlert[] = [];
  const map = discMap(ctx);
  const deps = countDependents(ctx);

  // 1. Reprovações que bloqueiam outras
  for (const cod of stats.reprSet) {
    const bloqueados = Object.entries(map).filter(
      ([c, d]) =>
        (d.prereq || []).includes(cod) && !stats.aprovSet.has(c) && !stats.matrSet.has(c),
    );
    if (bloqueados.length > 0) {
      const extra = bloqueados.length > 4 ? ` (+${bloqueados.length - 4})` : '';
      const parts: AlertPart[] = [
        link(cod),
        t(' está reprovada e bloqueia '),
        b(String(bloqueados.length)),
        t(' disciplina(s): '),
      ];
      bloqueados.slice(0, 4).forEach(([c], index) => {
        if (index > 0) parts.push(t(', '));
        parts.push(link(c));
      });
      parts.push(t(`${extra}.`));
      alerts.push({ type: 'warn', icon: 'warning', parts });
    }
  }

  // 3. Cadeiras críticas (desbloqueiam >= 3)
  const criticas = Object.entries(ctx.curriculo)
    .filter(([cod]) => !stats.aprovSet.has(cod) && !stats.matrSet.has(cod))
    .map(([cod, d]) => ({ cod, nome: d.nome, count: deps[cod] || 0 }))
    .filter((c) => c.count >= 3)
    .sort((a, b2) => b2.count - a.count)
    .slice(0, 5);

  if (criticas.length) {
    const parts: AlertPart[] = [t('Cadeiras críticas (desbloqueiam várias outras): ')];
    criticas.forEach((c, index) => {
      if (index > 0) parts.push(t(', '));
      parts.push(link(c.cod));
      parts.push(t(` (${c.count})`));
    });
    parts.push(t('. Não deixe para o fim.'));
    alerts.push({ type: 'warn', icon: 'target', parts });
  }

  // 4. Liberadas agora (pré-requisitos aprovados + gates de crédito)
  const liberadas = listLiberadas(ctx, stats);
  if (liberadas.length) {
    const extra = liberadas.length > 6 ? ` (+${liberadas.length - 6})` : '';
    const parts: AlertPart[] = [
      b(String(liberadas.length)),
      t(' disciplina(s) já liberada(s): '),
    ];
    liberadas.slice(0, 6).forEach((c, index) => {
      if (index > 0) parts.push(t(', '));
      parts.push(link(c));
    });
    parts.push(t(`${extra}.`));
    alerts.push({ type: 'ok', icon: 'check', parts });
  }

  // 5. Cadeia mais longa ainda pendente (com o caminho completo)
  const chain = computeLongestPendingChain(ctx, stats);
  if (chain.length >= 4) {
    const parts: AlertPart[] = [
      t('A cadeia mais longa ainda pendente tem '),
      b(`${chain.length} disciplinas em sequência`),
      t(': '),
    ];
    chain.forEach((cod, index) => {
      if (index > 0) parts.push(t(' → '));
      parts.push(link(cod));
    });
    parts.push(
      t('. Cada uma depende da anterior, então são necessários pelo menos '),
      b(`${chain.length} semestres`),
      t(' para concluí-la; atrasos nessa cadeia adiam a formatura.'),
    );
    alerts.push({ type: 'info', icon: 'chain', parts });
  }

  // 6. Foco recomendado
  let foco: string | null = null;
  if (stats.reprSet.size > 0) {
    const reprArr = Array.from(stats.reprSet)
      .map((cod) => ({ cod, count: deps[cod] || 0 }))
      .sort((a, b2) => b2.count - a.count);
    if (reprArr[0] && reprArr[0].count > 0) foco = reprArr[0].cod;
  }
  // Ricardo Ubirajara
  if (!foco && criticas.length) foco = criticas[0].cod;
  if (!foco && liberadas.length) foco = liberadas[0];

  if (foco) {
    alerts.push({
      type: 'info',
      icon: 'lightbulb',
      parts: [
        t('Foco recomendado: '),
        link(foco),
        t(` - ${map[foco]?.nome || ''}.`),
      ],
    });
  }

  return alerts;
}
