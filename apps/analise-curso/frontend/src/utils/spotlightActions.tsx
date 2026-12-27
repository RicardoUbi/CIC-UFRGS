import type { SpotlightActionData, SpotlightActionGroupData } from '@mantine/spotlight';
import {
  Archive,
  BookOpen,
  CalendarDays,
  CalendarRange,
  GraduationCap,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import type { TabId } from '../components/Tabs';
import type { CurriculumCtx } from '../domain/curriculum';

export interface SpotlightCallbacks {
  onNavigate: (tab: TabId) => void;
  onOpenConfig: () => void;
  onOpenBackups: () => void;
  onOpenDiscipline: (cod: string) => void;
}

export function buildSpotlightActions(
  ctx: CurriculumCtx,
  { onNavigate, onOpenConfig, onOpenBackups, onOpenDiscipline }: SpotlightCallbacks,
): SpotlightActionGroupData[] {
  const nav: SpotlightActionData[] = [
    {
      id: 'tab-overview',
      label: 'Visão Geral',
      description: 'Resumo de créditos, análise e recomendações',
      leftSection: <LayoutDashboard size={16} aria-hidden="true" />,
      keywords: ['visao', 'inicio', 'resumo'],
      onClick: () => onNavigate('overview'),
    },
    {
      id: 'tab-plan',
      label: 'Plano de Estudos',
      description: 'Simule semestres e veja o planejamento',
      leftSection: <CalendarRange size={16} aria-hidden="true" />,
      keywords: ['plano', 'simulacao', 'formatura'],
      onClick: () => onNavigate('plan'),
    },
    {
      id: 'tab-agenda',
      label: 'Agenda Semanal',
      description: 'Organize disciplinas e bolsas na semana',
      leftSection: <CalendarDays size={16} aria-hidden="true" />,
      keywords: ['agenda', 'horario', 'semana'],
      onClick: () => onNavigate('agenda'),
    },
    {
      id: 'tab-courses',
      label: 'Cadeiras',
      description: 'Lista de disciplinas obrigatórias e eletivas',
      leftSection: <BookOpen size={16} aria-hidden="true" />,
      keywords: ['cadeiras', 'disciplinas', 'curriculo'],
      onClick: () => onNavigate('courses'),
    },
    {
      id: 'tab-guide',
      label: 'Guia de Professores',
      description: 'Avaliações e comentários de professores',
      leftSection: <GraduationCap size={16} aria-hidden="true" />,
      keywords: ['guia', 'professores', 'avaliacoes'],
      onClick: () => onNavigate('guide'),
    },
  ];
  const actions: SpotlightActionData[] = [
    {
      id: 'action-config',
      label: 'Configurações',
      description: 'Perfil, semestre atual e créditos por semestre',
      leftSection: <Settings size={16} aria-hidden="true" />,
      keywords: ['config', 'perfil', 'ajustes'],
      onClick: onOpenConfig,
    },
    {
      id: 'action-backups',
      label: 'Backups',
      description: 'Histórico de backups e restauração',
      leftSection: <Archive size={16} aria-hidden="true" />,
      keywords: ['backup', 'restaurar', 'snapshots'],
      onClick: onOpenBackups,
    },
  ];
  const discMapAll = new Map<string, { cod: string; nome: string; tipo: string; cred: number }>();
  for (const source of [ctx.curriculo, ctx.eletivas]) {
    for (const [cod, d] of Object.entries(source)) {
      if (discMapAll.has(cod)) continue;
      discMapAll.set(cod, {
        cod,
        nome: d.nome,
        tipo: d.tipo === 'obrig' ? 'Obrigatória' : 'Eletiva',
        cred: d.cred || 0,
      });
    }
  }
  const disciplines: SpotlightActionData[] = [...discMapAll.values()]
    .sort((a, b) => a.cod.localeCompare(b.cod))
    .map((d) => ({
      id: `disc-${d.cod}`,
      label: `${d.cod} · ${d.nome}`,
      description: `${d.tipo} · ${d.cred} cr`,
      keywords: [d.cod, d.nome],
      leftSection: <BookOpen size={16} aria-hidden="true" />,
      onClick: () => onOpenDiscipline(d.cod),
    }));
  return [
    { group: 'Navegação', actions: nav },
    { group: 'Ações', actions },
    { group: 'Disciplinas', actions: disciplines },
  ];
}
