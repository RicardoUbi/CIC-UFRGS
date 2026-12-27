import { Alert, Badge, Box, Paper, Text, UnstyledButton } from '@mantine/core';
import { CalendarDays, CircleCheck, GraduationCap, Lightbulb, Link as LinkIcon, Target, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { AlertIconKey, AlertPart, AnalysisAlert } from '../domain/analysis';
import { buildAnalysis } from '../domain/analysis';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import { discMap } from '../domain/curriculum';
import type { HistoricoEntry } from '../api/types';

interface OverviewViewProps {
  ctx: CurriculumCtx;
  stats: Stats;
  onOpenDiscipline: (cod: string) => void;
}

const ALERT_ICONS: Record<AlertIconKey, LucideIcon> = {
  calendar: CalendarDays,
  warning: TriangleAlert,
  target: Target,
  check: CircleCheck,
  chain: LinkIcon,
  lightbulb: Lightbulb,
  graduation: GraduationCap,
};

function alertClass(type: AnalysisAlert['type']): string {
  if (type === 'warn' || type === 'ok' || type === 'danger') return type;
  return '';
}

function alertColor(type: AnalysisAlert['type']): string {
  if (type === 'warn') return 'yellow';
  if (type === 'ok') return 'green';
  if (type === 'danger') return 'red';
  return 'ufrgs';
}

function AlertPartView({
  part,
  onOpenDiscipline,
}: {
  part: AlertPart;
  onOpenDiscipline: (cod: string) => void;
}) {
  if (!('strong' in part)) return <>{part.text}</>;
  if (!part.cod) return <strong>{part.strong}</strong>;
  const cod = part.cod;
  return (
    <UnstyledButton
      type="button"
      className="alert-code"
      title={`Abrir disciplina ${cod}`}
      aria-label={`Abrir disciplina ${cod}`}
      onClick={() => onOpenDiscipline(cod)}
    >
      {part.strong}
    </UnstyledButton>
  );
}

export function OverviewView({ ctx, stats, onOpenDiscipline }: OverviewViewProps) {
  const map = discMap(ctx);

  function renderList(entries: HistoricoEntry[], showGrade = true, showSem = false) {
    if (!entries.length) {
      return (
        <Text component="div" className="empty">
          Nenhuma
        </Text>
      );
    }
    return entries.map((h, index) => {
      const showConceito = showGrade && h.conceito && h.conceito !== '-';
      return (
        <Paper
          component="div"
          key={`${h.cod}-${h.sem}-${h.status}-${index}`}
          className="disc-item"
          role="button"
          tabIndex={0}
          onClick={() => onOpenDiscipline(h.cod)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onOpenDiscipline(h.cod);
            }
          }}
        >
          <span className="code">{h.cod}</span>
          <span className="name">{h.nome || map[h.cod]?.nome || h.cod}</span>
          <span className="meta">{showSem ? h.sem : `${h.cred ?? 0} cr`}</span>
          {showConceito ? (
            <span className={`grade ${h.conceito}`}>{h.conceito}</span>
          ) : null}
          {h.status === 'liberada' ? (
            <Badge className="chip liberada" variant="light" color="ufrgs" radius="sm">
              liberada
            </Badge>
          ) : null}
        </Paper>
      );
    });
  }

  const severity: Record<AnalysisAlert['type'], number> = {
    danger: 0,
    warn: 1,
    ok: 2,
    info: 3,
  };
  const alerts = buildAnalysis(ctx, stats)
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => severity[a.alert.type] - severity[b.alert.type] || a.index - b.index)
    .map(({ alert }) => alert);

  const aprovadasCred = stats.aprovadas.reduce((sum, h) => sum + (h.cred || 0), 0);
  const temCodigos = alerts.some((alert) =>
    alert.parts.some((part) => 'cod' in part && !!part.cod),
  );

  return (
    <Box component="section" className="view active" id="view-overview">
      <Paper className="card overview-insights">
        <Box className="card-title">
          Análise e Recomendações
          <Badge className="card-badge" variant="light" color="gray" radius="xl">
            {alerts.length}
          </Badge>
        </Box>
        <Box className="alerts-list">
          {alerts.map((alert, index) => {
            const AlertIcon = ALERT_ICONS[alert.icon] ?? Lightbulb;
            return (
              <Alert
                key={index}
                className={`alert ${alertClass(alert.type)}`}
                variant="transparent"
                color={alertColor(alert.type)}
                icon={<AlertIcon size={16} aria-hidden="true" />}
              >
                {alert.parts.map((part, partIndex) => (
                  <AlertPartView
                    key={partIndex}
                    part={part}
                    onOpenDiscipline={onOpenDiscipline}
                  />
                ))}
              </Alert>
            );
          })}
        </Box>
        {temCodigos ? (
          <Text component="div" className="history-note overview-alert-hint">
            Clique em um código destacado para abrir os detalhes da disciplina.
          </Text>
        ) : null}
      </Paper>

      <Box className="overview-lists">
        <Paper className="card overview-card">
          <Box className="card-title green">
            Aprovadas
            <Badge className="card-badge" variant="light" color="gray" radius="xl">
              {stats.aprovadas.length} · {aprovadasCred} cr
            </Badge>
          </Box>
          <Box className="disc-list overview-scroll">{renderList(stats.aprovadas)}</Box>
        </Paper>

        <Box className="overview-side">
          <Paper className="card overview-card">
            <Box className="card-title yellow">
              Cursando
              <Badge className="card-badge" variant="light" color="gray" radius="xl">
                {stats.matriculadas.length} · {stats.credMatr} cr
              </Badge>
            </Box>
            <Box className="disc-list">{renderList(stats.matriculadas, false)}</Box>
          </Paper>

          <Paper className="card overview-card">
            <Box className="card-title red">
              Reprovações Pendentes
              <Badge className="card-badge" variant="light" color="gray" radius="xl">
                {stats.reprovadas.length}
              </Badge>
            </Box>
            <Box className="disc-list">{renderList(stats.reprovadas, true, true)}</Box>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
}
