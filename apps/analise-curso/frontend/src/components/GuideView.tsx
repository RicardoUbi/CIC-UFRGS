import { useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  CloseButton,
  Group,
  Paper,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { Lightbulb, Lock, PartyPopper, RefreshCw, Search, Star } from 'lucide-react';
import type { GuiaEntry } from '../api/types';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import { discMap, liberadaPara } from '../domain/curriculum';
import { ProfRow } from './ProfRow';

interface GuideViewProps {
  ctx: CurriculumCtx;
  stats: Stats;
}

type GuideSort = 'recomendadas' | 'avaliacao' | 'codigo' | 'nome';

const SORT_OPTIONS: { value: GuideSort; label: string }[] = [
  { value: 'recomendadas', label: 'Recomendadas primeiro' },
  { value: 'avaliacao', label: 'Melhor avaliação' },
  { value: 'codigo', label: 'Código (A–Z)' },
  { value: 'nome', label: 'Nome da disciplina' },
];

function estrelasDoGuia(g: GuiaEntry): number | null {
  if (typeof g.estrelas === 'number') return g.estrelas;
  const profs = g.professores ?? [];
  if (!profs.length) return null;
  return Math.max(
    1,
    Math.min(5, Math.round(profs.reduce((s, p) => s + p.nota, 0) / profs.length)),
  );
}

function normalizarBusca(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function GuideView({ ctx, stats }: GuideViewProps) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<GuideSort>('recomendadas');
  const map = discMap(ctx);
  const hasGuide = Object.keys(ctx.guia).length > 0;

  const entries = useMemo(() => {
    const liberadaOf = (cod: string) => {
      const d = map[cod];
      if (!d) return false;
      return liberadaPara(d, stats.aprovSet, stats.credAprovObrig, stats.credAprovElet);
    };
    const list = Object.entries(ctx.guia).filter(([cod]) => !stats.aprovSet.has(cod));
    const q = normalizarBusca(search);
    const filtradas = !q
      ? list
      : list.filter(([cod, g]) => {
          const nome = g.nome || map[cod]?.nome || '';
          const profs = (g.professores ?? []).flatMap((p) => [p.nome, p.comentario]);
          const texto = normalizarBusca([cod, nome, ...profs].join(' '));
          return texto.includes(q);
        });
    const estrelas = (g: GuiaEntry) => estrelasDoGuia(g) ?? -1;
    const nomeDe = (cod: string, g: GuiaEntry) => g.nome || map[cod]?.nome || cod;
    return [...filtradas].sort((a, b) => {
      if (sort === 'avaliacao') {
        return estrelas(b[1]) - estrelas(a[1]) || a[0].localeCompare(b[0]);
      }
      if (sort === 'codigo') return a[0].localeCompare(b[0]);
      if (sort === 'nome') {
        return nomeDe(a[0], a[1]).localeCompare(nomeDe(b[0], b[1]), 'pt-BR');
      }
      const okA = !map[a[0]] || liberadaOf(a[0]);
      const okB = !map[b[0]] || liberadaOf(b[0]);
      if (okA !== okB) return okA ? -1 : 1;
      return estrelas(b[1]) - estrelas(a[1]) || a[0].localeCompare(b[0]);
    });
  }, [ctx, stats, map, search, sort]);

  if (!hasGuide) {
    return (
      <Box component="section" className="view active" id="view-guide">
        <Alert
          className="alert guide-empty"
          variant="transparent"
          color="ufrgs"
          icon={<Lightbulb size={16} aria-hidden="true" />}
        >
          Guia de professores ainda não cadastrado para <strong>{ctx.curso.nome}</strong>.
        </Alert>
      </Box>
    );
  }

  const allDone = Object.keys(ctx.guia).every((cod) => stats.aprovSet.has(cod));
  const totalProfs = entries.reduce((sum, [, g]) => sum + (g.professores?.length ?? 0), 0);
  const buscaAtiva = search.trim().length > 0;

  return (
    <Box component="section" className="view active" id="view-guide">
      <Alert
        className="alert"
        variant="transparent"
        color="ufrgs"
        icon={<Lightbulb size={16} aria-hidden="true" />}
        mb="md"
      >
        Resumo baseado no <strong>Guia de Cadeiras</strong>. Experiências de outros alunos, use
        como referência, não como verdade absoluta.
      </Alert>

      {allDone ? (
        <Alert
          className="alert ok"
          variant="transparent"
          color="green"
          icon={<PartyPopper size={16} aria-hidden="true" />}
        >
          Você já passou em todas as disciplinas com guia disponível!
        </Alert>
      ) : (
        <>
          <Group align="flex-end" gap="sm" mb="xs" wrap="wrap" className="guide-toolbar">
            <TextInput
              className="guide-search"
              label="Buscar no guia"
              placeholder="Disciplina, código ou professor..."
              aria-label="Buscar disciplina ou professor no guia"
              leftSection={<Search size={14} aria-hidden="true" />}
              rightSection={
                buscaAtiva ? (
                  <CloseButton
                    size="sm"
                    aria-label="Limpar busca do guia"
                    onClick={() => setSearch('')}
                  />
                ) : null
              }
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
            <Select
              label="Ordenar por"
              aria-label="Ordenar disciplinas do guia"
              data={SORT_OPTIONS}
              value={sort}
              onChange={(value) => setSort((value as GuideSort | null) ?? 'recomendadas')}
              allowDeselect={false}
              w={210}
              className="guide-sort"
            />
          </Group>

          <Text size="xs" c="dimmed" mb="md" role="status">
            {entries.length} disciplina(s) · {totalProfs} professor(es) no guia
            {buscaAtiva
              ? ` · resultados para “${search.trim()}” (código, disciplina, professor ou comentário)`
              : ''}
          </Text>

          {entries.map(([cod, g]) => (
            <GuideCard key={cod} cod={cod} guide={g} ctx={ctx} stats={stats} map={map} />
          ))}

          {!entries.length ? (
            <Text component="div" className="empty">
              Nenhuma disciplina ou professor encontrado.
            </Text>
          ) : null}
        </>
      )}
    </Box>
  );
}

function GuideCard({
  cod,
  guide: g,
  ctx,
  stats,
  map,
}: {
  cod: string;
  guide: GuiaEntry;
  ctx: CurriculumCtx;
  stats: Stats;
  map: Record<string, ReturnType<typeof discMap>[string]>;
}) {
  const d = map[cod];
  const liberada = !d || liberadaPara(d, stats.aprovSet, stats.credAprovObrig, stats.credAprovElet);
  const cursando = stats.matrSet.has(cod);
  const profs = [...(g.professores || [])].sort((a, b) => b.nota - a.nota);
  const nome = g.nome || d?.nome || cod;
  const estrelas = estrelasDoGuia(g) ?? '—';

  return (
    <Paper className={`guide-course ${liberada ? '' : 'blocked'}`}>
      <Box className="guide-head">
        <Box>
          <Text component="div" className="guide-title">
            {nome}
          </Text>
          <Box className="guide-meta">
            <span className="course-code">{cod}</span>
            <span className="guide-rating">
              <Star size={12} fill="currentColor" aria-hidden="true" /> {estrelas}/5
            </span>
            {cursando ? (
              <Badge className="chip warn" variant="light" color="yellow" radius="sm">
                <RefreshCw size={12} aria-hidden="true" /> Cursando
              </Badge>
            ) : null}
            {!liberada ? (
              <Badge className="chip danger" variant="light" color="red" radius="sm">
                <Lock size={12} aria-hidden="true" /> Pré-req pendente
              </Badge>
            ) : null}
            {liberada && !cursando && ctx.curriculo[cod] ? (
              <Badge className="chip ok" variant="light" color="green" radius="sm">
                Liberada
              </Badge>
            ) : null}
          </Box>
        </Box>
      </Box>
      <Box className="profs">
        {profs.map((prof, index) => (
          <ProfRow key={`${prof.nome}-${index}`} prof={prof} />
        ))}
      </Box>
    </Paper>
  );
}
