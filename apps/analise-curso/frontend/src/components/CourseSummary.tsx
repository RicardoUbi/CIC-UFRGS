import { Box, Paper, Text, UnstyledButton } from '@mantine/core';
import {
  BookOpen,
  CalendarDays,
  CircleCheck,
  GraduationCap,
  TriangleAlert,
} from 'lucide-react';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import { estimateGraduation, listLiberadas } from '../domain/curriculum';
import { fmtSem, toIdx } from '../domain/semester';

interface CourseSummaryProps {
  ctx: CurriculumCtx;
  stats: Stats;
  variant: 'full' | 'compact';
  onOpenDiscipline: (cod: string) => void;
}

interface CategorySegment {
  key: 'obrig' | 'elet' | 'compl';
  label: string;
  total: number;
  aprov: number;
  cursando: number;
  hint?: string;
}

function clampPct(value: number, total: number): number {
  return total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
}

function buildSegments(stats: Stats): CategorySegment[] {
  const aprovObrig = Math.min(stats.credAprovObrig, stats.totalObrig);
  const cursObrig = Math.max(0, stats.credObrig - stats.credAprovObrig);
  const aprovElet = Math.min(stats.credAprovElet, stats.totalElet);
  const cursElet = Math.max(0, stats.credElet - stats.credAprovElet);

  return [
    {
      key: 'obrig',
      label: 'Obrigatórias',
      total: stats.totalObrig,
      aprov: aprovObrig,
      cursando: Math.min(cursObrig, Math.max(0, stats.totalObrig - aprovObrig)),
    },
    {
      key: 'elet',
      label: 'Eletivas',
      total: stats.totalElet,
      aprov: aprovElet,
      cursando: Math.min(cursElet, Math.max(0, stats.totalElet - aprovElet)),
    },
    {
      key: 'compl',
      label: 'Complementares',
      total: stats.totalCompl,
      aprov: 0,
      cursando: 0,
      hint: 'Não há controle de atividades complementares nesta versão.',
    },
  ];
}

export function CourseSummary({
  ctx,
  stats,
  variant,
  onOpenDiscipline,
}: CourseSummaryProps) {
  const pctRaw = stats.progresso;
  const pctRound = Math.round(pctRaw);

  if (variant === 'compact') {
    return (
      <Paper component="div" className="course-summary summary-compact" >
        <Box className="summary-compact-info">
          <span className="summary-compact-pct">{pctRound}%</span>
          <span>concluído</span>
          <span className="summary-compact-sep" aria-hidden="true">
            ·
          </span>
          <span>
            faltam <strong>{stats.credFaltando}</strong> créditos
          </span>
          {stats.credMatr > 0 ? (
            <>
              <span className="summary-compact-sep" aria-hidden="true">
                ·
              </span>
              <span>cursando {stats.credMatr} cr</span>
            </>
          ) : null}
        </Box>
        <Box
          className="summary-compact-bar"
          role="progressbar"
          aria-label="Progresso no curso"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pctRound}
        >
          <span className="summary-compact-fill" style={{ width: `${clampPct(pctRaw, 100)}%` }} />
        </Box>
      </Paper>
    );
  }

  const segments = buildSegments(stats);
  const liberadas = listLiberadas(ctx, stats);
  const formatura = estimateGraduation(ctx, stats);
  const semestreAtual = fmtSem(
    toIdx(ctx.perfil.semestreAtual.ano, ctx.perfil.semestreAtual.per),
  );
  const reprovCods = Array.from(new Set(stats.reprovadas.map((r) => r.cod)));
  const totalGeral = stats.totalGeral;

  return (
    <Paper component="section" className="course-summary summary-full" aria-label="Resumo do curso">
      <Box className="summary-top">
        <Box className="summary-main">
          <Box className="summary-headline">
            <span className="summary-pct">{pctRound}%</span>
            <Box className="summary-headline-info">
              <span className="summary-caption">concluído</span>
              <span className="summary-credits">
                <strong>{stats.credAprov}</strong> de {totalGeral} cr · faltam{' '}
                <strong>{stats.credFaltando}</strong>
              </span>
            </Box>
          </Box>

          <Box
            className="summary-seg-track"
            role="progressbar"
            aria-label={`Progresso no curso: ${pctRound}%, ${stats.credAprov} de ${totalGeral} créditos, faltam ${stats.credFaltando}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pctRound}
          >
            {segments.map((segment) => {
              if (segment.total <= 0) return null;
              const sharePct = totalGeral > 0 ? (segment.total / totalGeral) * 100 : 0;
              const aprovPct = clampPct(segment.aprov, segment.total);
              const cursPct = Math.min(
                100 - aprovPct,
                clampPct(segment.cursando, segment.total),
              );
              return (
                <div
                  key={segment.key}
                  className={`summary-seg seg-${segment.key}`}
                  style={{ width: `${sharePct}%` }}
                >
                  <span className="summary-seg-bar">
                    <span className="summary-seg-fill" style={{ width: `${aprovPct}%` }} />
                    {cursPct > 0 ? (
                      <span className="summary-seg-cursando" style={{ width: `${cursPct}%` }} />
                    ) : null}
                  </span>
                  <span className="summary-seg-tip" aria-hidden="true">
                    <strong>{segment.label}</strong>
                    {segment.aprov}/{segment.total} cr
                    {segment.cursando > 0 ? ` · +${segment.cursando} cursando` : ''}
                    {segment.key === 'compl' ? ' · não controlado' : ''}
                  </span>
                </div>
              );
            })}
          </Box>
        </Box>

        <Paper component="div" className="summary-grad">
          <span className="summary-grad-icon" aria-hidden="true">
            <GraduationCap size={20} />
          </span>
          <Box className="summary-grad-info">
            <span className="summary-grad-label">Formatura estimada</span>
            <span className="summary-grad-value">{formatura.label}</span>
            <span className="summary-grad-sub">
              {formatura.semestresRestantes} semestre
              {formatura.semestresRestantes === 1 ? '' : 's'} · {formatura.credPerSem} cr/semestre
            </span>
          </Box>
        </Paper>
      </Box>

      <Box className="summary-metrics">
        <Paper component="div" className="summary-metric">
          <Text component="span" className="summary-metric-label">
            <CalendarDays size={13} aria-hidden="true" />
            Semestre atual
          </Text>
          <span className="summary-metric-value">{semestreAtual}</span>
        </Paper>

        <Paper component="div" className="summary-metric">
          <Text component="span" className="summary-metric-label">
            <BookOpen size={13} aria-hidden="true" />
            Cursando
          </Text>
          <span className="summary-metric-value">{stats.credMatr} cr</span>
          <span className="summary-metric-sub">
            {stats.matriculadas.length} disciplina{stats.matriculadas.length === 1 ? '' : 's'}
          </span>
        </Paper>

        <Paper component="div" className="summary-metric">
          <Text component="span" className="summary-metric-label">
            <CircleCheck size={13} aria-hidden="true" />
            Liberadas
          </Text>
          <span className="summary-metric-value">
            {liberadas.length} disciplina{liberadas.length === 1 ? '' : 's'}
          </span>
          <span className="summary-metric-sub">elegíveis para cursar agora</span>
        </Paper>

        <Paper
          component="div"
          className={`summary-metric ${reprovCods.length ? 'summary-metric-warn' : ''}`.trim()}
        >
          <Text component="span" className="summary-metric-label">
            <TriangleAlert size={13} aria-hidden="true" />
            Reprovações pendentes
          </Text>
          <span className="summary-metric-value">
            {reprovCods.length} disciplina{reprovCods.length === 1 ? '' : 's'}
          </span>
          {reprovCods.length > 0 ? (
            <Box className="summary-codes">
              {reprovCods.slice(0, 3).map((cod) => (
                <UnstyledButton
                  key={cod}
                  className="summary-code-btn"
                  type="button"
                  onClick={() => onOpenDiscipline(cod)}
                  title={`Abrir ${cod}`}
                >
                  {cod}
                </UnstyledButton>
              ))}
              {reprovCods.length > 3 ? (
                <span className="summary-metric-sub">+{reprovCods.length - 3}</span>
              ) : null}
            </Box>
          ) : (
            <span className="summary-metric-sub">Nenhuma</span>
          )}
        </Paper>
      </Box>
    </Paper>
  );
}
