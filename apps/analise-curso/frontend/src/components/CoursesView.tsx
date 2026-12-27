import { useMemo, useState } from 'react';
import { Badge, Box, Paper, Text, TextInput, Title, UnstyledButton } from '@mantine/core';
import {
  Check,
  ChevronDown,
  Hourglass,
  Lock,
  Pin,
  Search,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import {
  countDependents,
  credMinOk,
  discMap,
  getDisciplineStatus,
  isEletiva,
  liberadaPara,
} from '../domain/curriculum';
import {
  agruparCadeiras,
  flagsCadeira,
  resumirEtapa,
  type DisplayStatus,
} from '../domain/courses';
import type { CredMin, Disciplina } from '../api/types';
import { nextSemesterLabel, normalizeCod } from '../domain/preferences';

interface CoursesViewProps {
  ctx: CurriculumCtx;
  stats: Stats;
  onOpenDiscipline: (cod: string) => void;
}

type FilterId =
  | 'all'
  | 'aprovada'
  | 'liberada'
  | 'disponivel'
  | 'matriculada'
  | 'reprovada'
  | 'pendente'
  | 'bloqueada'
  | 'fixada'
  | 'eletiva';

const FILTERS: { id: FilterId; label: string; icon?: LucideIcon }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'fixada', label: 'Fixadas', icon: Pin },
  { id: 'aprovada', label: 'Aprovadas' },
  { id: 'liberada', label: 'Crédito liberado' },
  { id: 'disponivel', label: 'Liberadas p/ cursar' },
  { id: 'bloqueada', label: 'Bloqueadas' },
  { id: 'matriculada', label: 'Cursando' },
  { id: 'reprovada', label: 'Reprovações Pendentes' },
  { id: 'pendente', label: 'Pendentes' },
  { id: 'eletiva', label: 'Eletivas' },
];

interface CourseItem extends Disciplina {
  cod: string;
  status: DisplayStatus;
  conceito: string;
  concluida: boolean;
  liberadaParaCursar: boolean;
  bloqueada: boolean;
  cursandoPrereq: boolean;
  deps: number;
  fixada: boolean;
}

function credMinText(credMin: CredMin | undefined): string | null {
  if (!credMin) return null;
  const parts: string[] = [];
  if (credMin.obrig) parts.push(`${credMin.obrig} créditos obrigatórios`);
  if (credMin.elet) parts.push(`${credMin.elet} créditos eletivos`);
  if (!parts.length) return null;
  return `Exige ${parts.join(' e ')}`;
}

function StatusChip({ item }: { item: CourseItem }) {
  switch (item.status) {
    case 'aprovada':
      return (
        <Badge className="chip ok" variant="light" color="green" radius="sm">
          {item.conceito || <Check size={12} aria-hidden="true" />}
        </Badge>
      );
    case 'liberada':
      return (
        <Badge
          className="chip liberada"
          variant="light"
          color="ufrgs"
          radius="sm"
          title="Crédito liberado no histórico — conta como disciplina concluída"
        >
          Crédito liberado
        </Badge>
      );
    case 'matriculada':
      return (
        <Badge className="chip warn" variant="light" color="yellow" radius="sm">
          Cursando
        </Badge>
      );
    case 'reprovada':
      return (
        <Badge className="chip danger" variant="light" color="red" radius="sm">
          {item.conceito || <X size={12} aria-hidden="true" />}
        </Badge>
      );
    case 'eletiva':
      return (
        <Badge className="chip info" variant="light" color="ufrgs" radius="sm">
          Eletiva
        </Badge>
      );
    default:
      return (
        <Badge className="chip sem" variant="light" color="gray" radius="sm">
          Pendente
        </Badge>
      );
  }
}

function CourseCard({
  item,
  nextLabel,
  onOpenDiscipline,
}: {
  item: CourseItem;
  nextLabel: string;
  onOpenDiscipline: (cod: string) => void;
}) {
  const lockText = credMinText(item.credMin);
  const cls = item.bloqueada ? 'bloqueada' : item.status;
  const showDeps = item.deps >= 3 && (item.status === 'pendente' || item.status === 'eletiva');

  return (
    <Paper
      component="div"
      className={`course ${cls} ${item.marco ? 'marco' : ''} ${
        item.liberadaParaCursar ? 'elegivel' : ''
      } ${item.concluida ? 'concluida' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpenDiscipline(item.cod)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenDiscipline(item.cod);
        }
      }}
    >
      <Box className="course-head">
        <span className="course-code">{item.cod}</span>
        <span className="course-sem">{item.sem ? `${item.sem}º sem` : 'Eletiva'}</span>
      </Box>
      <Text component="div" className="course-name">
        {item.nome}
      </Text>
      <Box className="course-badges">
        <Badge className="chip cred" variant="light" color="ufrgs" radius="sm">
          {item.cred} cr
        </Badge>
        <StatusChip item={item} />
        {item.concluida ? (
          <Badge
            className="chip flag-concluida"
            variant="light"
            color="green"
            radius="sm"
            title="Disciplina já concluída (aprovada ou crédito liberado)"
          >
            <Check size={12} aria-hidden="true" /> Concluída
          </Badge>
        ) : null}
        {item.liberadaParaCursar ? (
          <Badge
            className="chip flag-liberada"
            variant="light"
            color="ufrgs"
            radius="sm"
            title="Pré-requisitos e créditos mínimos suficientes para cursar"
          >
            <Check size={12} aria-hidden="true" /> Liberada para cursar
          </Badge>
        ) : null}
        {item.fixada ? (
          <Badge
            className="chip fixada"
            variant="light"
            color="ufrgs"
            radius="sm"
            title={`Fixada para ${nextLabel}`}
          >
            <Pin size={12} aria-hidden="true" /> fixada
          </Badge>
        ) : null}
        {item.marco ? (
          <Badge className="chip sem" variant="light" color="gray" radius="sm">
            Marco
          </Badge>
        ) : null}
        {item.bloqueada ? (
          item.cursandoPrereq ? (
            <Badge
              className="chip warn"
              variant="light"
              color="yellow"
              radius="sm"
              title={lockText ? `${lockText} (ainda não atingidos)` : undefined}
            >
              <Hourglass size={12} aria-hidden="true" /> após atuais
            </Badge>
          ) : (
            <Badge
              className="chip danger"
              variant="light"
              color="red"
              radius="sm"
              title={lockText ?? 'Pré-requisitos pendentes'}
            >
              <Lock size={12} aria-hidden="true" />
              <span className="sr-only">Bloqueada</span>
            </Badge>
          )
        ) : null}
        {showDeps ? (
          <Badge className="chip warn" variant="light" color="yellow" radius="sm">
            <Target size={12} aria-hidden="true" /> {item.deps}
          </Badge>
        ) : null}
      </Box>
    </Paper>
  );
}

const COLLAPSED_STAGES_KEY = 'analise-curso:cadeiras-colapsadas:';

function loadCollapsedStages(perfilId: string): Set<string> {
  try {
    const raw = localStorage.getItem(COLLAPSED_STAGES_KEY + perfilId);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

function saveCollapsedStages(perfilId: string, ids: Set<string>): void {
  try {
    localStorage.setItem(COLLAPSED_STAGES_KEY + perfilId, JSON.stringify([...ids]));
  } catch {
    // localStorage indisponível: o estado de recolhimento vale só para esta sessão.
  }
}

export function CoursesView({ ctx, stats, onOpenDiscipline }: CoursesViewProps) {
  const [filter, setFilter] = useState<FilterId>('all');
  const [search, setSearch] = useState('');
  const perfilId = ctx.perfil.id;
  const [collapsedByPerfil, setCollapsedByPerfil] = useState<Record<string, Set<string>>>({});
  const collapsedStages = collapsedByPerfil[perfilId] ?? loadCollapsedStages(perfilId);

  function toggleStage(id: string) {
    const next = new Set(collapsedStages);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsedByPerfil((prev) => ({ ...prev, [perfilId]: next }));
    saveCollapsedStages(perfilId, next);
  }

  const items = useMemo<CourseItem[]>(() => {
    const map = discMap(ctx);
    const deps = countDependents(ctx);
    const fixadas = new Set(
      (ctx.preferenciasProximoSemestre ?? []).map((pref) => normalizeCod(pref.cod)),
    );
    const list = Object.entries(map).map(([cod, d]) => {
      const st = getDisciplineStatus(ctx, stats, cod);
      let status: DisplayStatus = st.status;
      if (status === 'pendente' && isEletiva(ctx, cod)) status = 'eletiva';

      const liberada = liberadaPara(d, stats.aprovSet, stats.credAprovObrig, stats.credAprovElet);
      const flags = flagsCadeira(status, liberada);
      const prereqOkComMatr = (d.prereq || []).every(
        (p) => stats.aprovSet.has(p) || stats.matrSet.has(p),
      );
      const cursandoPrereq =
        !liberada &&
        prereqOkComMatr &&
        credMinOk(d, stats.credAprovObrig, stats.credAprovElet);

      return {
        cod,
        ...d,
        status,
        conceito: st.conceito,
        concluida: flags.concluida,
        liberadaParaCursar: flags.liberadaParaCursar,
        bloqueada: flags.bloqueada,
        cursandoPrereq,
        deps: deps[cod] || 0,
        fixada: fixadas.has(cod),
      };
    });
    list.sort((a, b) => (a.sem ?? 99) - (b.sem ?? 99) || a.nome.localeCompare(b.nome));
    return list;
  }, [ctx, stats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      const okSearch =
        !q || it.nome.toLowerCase().includes(q) || it.cod.toLowerCase().includes(q);
      if (!okSearch) return false;
      if (filter === 'all') return true;
      if (filter === 'fixada') return it.fixada;
      if (filter === 'bloqueada') return it.bloqueada;
      if (filter === 'disponivel') return it.liberadaParaCursar;
      if (filter === 'aprovada') return it.status === 'aprovada' || it.status === 'liberada';
      return it.status === filter;
    });
  }, [items, filter, search]);

  const grupos = useMemo(() => agruparCadeiras(ctx, filtered), [ctx, filtered]);
  const nextLabel = nextSemesterLabel(ctx);
  const hasActiveFilter = filter !== 'all' || search.trim() !== '';

  return (
    <Box component="section" className="view active" id="view-courses">
      <Box className="filters">
        <TextInput
          className="search"
          leftSection={<Search size={14} aria-hidden="true" />}
          leftSectionPointerEvents="none"
          placeholder="Buscar por código ou nome..."
          aria-label="Buscar disciplinas"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <Box className="chips-row" role="group" aria-label="Filtrar disciplinas">
          {FILTERS.map((chip) => {
            const Icon = chip.icon;
            return (
              <UnstyledButton
                key={chip.id}
                type="button"
                className={`chip-filter ${filter === chip.id ? 'active' : ''}`}
                aria-pressed={filter === chip.id}
                onClick={() => setFilter(chip.id)}
              >
                {Icon ? <Icon size={12} aria-hidden="true" /> : null}
                {chip.label}
              </UnstyledButton>
            );
          })}
        </Box>
      </Box>

      {grupos.length ? (
        <Box className="stages">
          {grupos.map((grupo) => {
            const resumo = resumirEtapa(grupo.items);
            const etapaConcluida = resumo.total > 0 && resumo.concluidas === resumo.total;
            const titleId = `stage-title-${grupo.id}`;
            const bodyId = `stage-body-${grupo.id}`;
            const toggleEnabled = !hasActiveFilter;
            const expanded = toggleEnabled ? !collapsedStages.has(grupo.id) : true;
            return (
              <Paper
                component="section"
                key={grupo.id}
                className={`stage-block stage-${grupo.tipo}${
                  etapaConcluida ? ' stage-concluida' : ''
                }${expanded ? '' : ' stage-collapsed'}`}
                aria-labelledby={titleId}
              >
                <Box
                  component="header"
                  className={`stage-head${toggleEnabled ? '' : ' stage-head-static'}`}
                  role={toggleEnabled ? 'button' : undefined}
                  tabIndex={toggleEnabled ? 0 : undefined}
                  aria-expanded={toggleEnabled ? expanded : undefined}
                  aria-controls={toggleEnabled ? bodyId : undefined}
                  title={
                    toggleEnabled
                      ? expanded
                        ? 'Recolher etapa'
                        : 'Expandir etapa'
                      : undefined
                  }
                  onClick={toggleEnabled ? () => toggleStage(grupo.id) : undefined}
                  onKeyDown={
                    toggleEnabled
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            toggleStage(grupo.id);
                          }
                        }
                      : undefined
                  }
                >
                  <Box className="stage-heading">
                    <span className="stage-badge" aria-hidden="true">
                      {grupo.tipo === 'etapa' ? grupo.sem : grupo.tipo === 'eletivas' ? 'E' : '—'}
                    </span>
                    <Box className="stage-title-wrap">
                      <Title order={2} className="stage-title" id={titleId}>
                        {grupo.titulo}
                      </Title>
                      <Text component="div" className="stage-sub">
                        {grupo.subtitulo}
                      </Text>
                    </Box>
                  </Box>
                  <Box className="stage-meta">
                    <Badge
                      className="chip cred"
                      variant="light"
                      color="ufrgs"
                      radius="sm"
                      title={`${resumo.creditos} crédito(s) no total desta etapa`}
                    >
                      {resumo.creditos} cr
                    </Badge>
                    <Badge
                      className="chip sem"
                      variant="light"
                      color="gray"
                      radius="sm"
                      title={`${resumo.total} disciplina(s) nesta etapa`}
                    >
                      {resumo.total} disciplina{resumo.total === 1 ? '' : 's'}
                    </Badge>
                    {resumo.concluidas ? (
                      <Badge
                        className="chip ok"
                        variant="light"
                        color="green"
                        radius="sm"
                        title={`${resumo.concluidas} disciplina(s) concluída(s) nesta etapa`}
                      >
                        {resumo.concluidas} concluída{resumo.concluidas === 1 ? '' : 's'}
                      </Badge>
                    ) : null}
                    {resumo.liberadas ? (
                      <Badge
                        className="chip info"
                        variant="light"
                        color="ufrgs"
                        radius="sm"
                        title={`${resumo.liberadas} disciplina(s) com pré-requisitos suficientes para cursar`}
                      >
                        {resumo.liberadas} liberada{resumo.liberadas === 1 ? '' : 's'} p/ cursar
                      </Badge>
                    ) : null}
                  </Box>
                  {toggleEnabled ? (
                    <ChevronDown className="stage-chevron" size={18} aria-hidden="true" />
                  ) : null}
                </Box>
                <Box id={bodyId} className="stage-body" hidden={!expanded}>
                  <Box className="courses-grid">
                    {grupo.items.map((it) => (
                      <CourseCard
                        key={it.cod}
                        item={it}
                        nextLabel={nextLabel}
                        onOpenDiscipline={onOpenDiscipline}
                      />
                    ))}
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      ) : (
        <Text component="div" className="empty">
          Nenhuma disciplina encontrada.
        </Text>
      )}
    </Box>
  );
}
