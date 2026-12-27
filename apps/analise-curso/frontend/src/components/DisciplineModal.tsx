import type { ReactNode } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { Check, Star, Target, X } from 'lucide-react';
import type { Disciplina } from '../api/types';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import {
  computeDepth,
  countDependents,
  credMinOk,
  discMap,
  getDisciplineStatus,
  liberadaPara,
  resolveDisciplina,
} from '../domain/curriculum';
import { flagsCadeira } from '../domain/courses';
import { fmtSem, toIdx } from '../domain/semester';
import { HistoryEditor, type HistoryInput, type HistoryPatch } from './HistoryEditor';
import { NextSemesterSection } from './NextSemesterSection';
import { AppModal } from './AppModal';
import { ProfRow } from './ProfRow';

interface DisciplineModalProps {
  ctx: CurriculumCtx;
  stats: Stats;
  cod: string;
  onClose: () => void;
  onOpenDiscipline: (cod: string) => void;
  onAddHistory: (cod: string, input: HistoryInput) => void;
  onUpdateHistory: (index: number, patch: HistoryPatch) => void;
  onRemoveHistory: (index: number) => void;
  onSetPreference: (cod: string, professor: string) => void;
  onRemovePreference: (cod: string) => void;
}

function requirementText(credMin: Disciplina['credMin']): string | null {
  if (!credMin) return null;
  const parts: string[] = [];
  if (credMin.obrig) parts.push(`${credMin.obrig} créditos obrigatórios`);
  if (credMin.elet) parts.push(`${credMin.elet} créditos eletivos`);
  return parts.length ? `Exige ${parts.join(' e ')}` : null;
}

export function DisciplineModal({
  ctx,
  stats,
  cod,
  onClose,
  onOpenDiscipline,
  onAddHistory,
  onUpdateHistory,
  onRemoveHistory,
  onSetPreference,
  onRemovePreference,
}: DisciplineModalProps) {
  const disc = resolveDisciplina(ctx, cod);
  if (!disc) return null;

  const map = discMap(ctx);
  const st = getDisciplineStatus(ctx, stats, cod);
  const deps = countDependents(ctx);
  const depth = computeDepth(ctx, stats);
  const guide = ctx.guia[cod];
  const isExtra = !!disc.extra;
  const lockedByCredMin = disc.credMin
    ? !credMinOk(disc, stats.credAprovObrig, stats.credAprovElet)
    : false;
  const reqText = requirementText(disc.credMin);
  const currentSem = fmtSem(toIdx(ctx.perfil.semestreAtual.ano, ctx.perfil.semestreAtual.per));
  const known = !isExtra && !!map[cod];
  const liberada = known
    ? liberadaPara(disc, stats.aprovSet, stats.credAprovObrig, stats.credAprovElet)
    : false;
  const flags = flagsCadeira(st.status, liberada);

  let statusChip: ReactNode;
  switch (st.status) {
    case 'aprovada':
      statusChip = (
        <Badge className="chip ok" variant="light" color="green" radius="sm">
          Aprovada{st.conceito ? ` · ${st.conceito}` : ''}
        </Badge>
      );
      break;
    case 'liberada':
      statusChip = (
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
      break;
    case 'matriculada':
      statusChip = (
        <Badge className="chip warn" variant="light" color="yellow" radius="sm">
          Cursando
        </Badge>
      );
      break;
    case 'reprovada':
      statusChip = (
        <Badge className="chip danger" variant="light" color="red" radius="sm">
          Reprovada{st.conceito ? ` · ${st.conceito}` : ''}
        </Badge>
      );
      break;
    default:
      statusChip = (
        <Badge className="chip sem" variant="light" color="gray" radius="sm">
          Pendente
        </Badge>
      );
  }

  const prereqs = disc.prereq || [];
  const unlocks = Object.entries(map).filter(([, other]) => (other.prereq || []).includes(cod));
  const historyEntries = ctx.historico
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.cod === cod);
  const topProfs = guide
    ? [...(guide.professores || [])].sort((a, b) => b.nota - a.nota).slice(0, 5)
    : [];
  const guideStars =
    guide?.estrelas ??
    (guide && guide.professores.length
      ? Math.max(
          1,
          Math.min(
            5,
            Math.round(
              guide.professores.reduce((sum, p) => sum + p.nota, 0) /
                guide.professores.length,
            ),
          ),
        )
      : '—');

  const subParts = [
    cod,
    `${disc.cred} cr`,
    disc.sem ? `${disc.sem}º semestre` : isExtra ? 'Histórico' : 'Eletiva',
  ];
  if (disc.marco) subParts.push('marco (0 cr)');

  const openIfKnown = (target: string) => {
    if (resolveDisciplina(ctx, target)) onOpenDiscipline(target);
  };

  return (
    <AppModal label={disc.nome} onClose={onClose}>
      <Box className="modal-header">
        <Box>
          <Title order={3} className="modal-title">
            {disc.nome}
          </Title>
          <Text component="div" className="modal-sub">
            {subParts.join(' · ')}
          </Text>
        </Box>
        <ActionIcon
          className="modal-close"
          variant="subtle"
          type="button"
          onClick={onClose}
          aria-label="Fechar"
        >
          <X size={18} aria-hidden="true" />
        </ActionIcon>
      </Box>

      <Box className="modal-chips">
        {statusChip}
        {flags.concluida ? (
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
        {known && flags.liberadaParaCursar ? (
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
        {disc.marco ? (
          <Badge className="chip sem" variant="light" color="gray" radius="sm">
            Marco
          </Badge>
        ) : null}
        {isExtra ? (
          <Badge className="chip sem" variant="light" color="gray" radius="sm">
            Fora do currículo
          </Badge>
        ) : null}
        {(deps[cod] || 0) >= 3 ? (
          <Badge className="chip warn" variant="light" color="yellow" radius="sm">
            <Target size={12} aria-hidden="true" /> Bloqueia {deps[cod]}
          </Badge>
        ) : null}
        <Badge className="chip sem" variant="light" color="gray" radius="sm">
          Profundidade: {depth[cod] || 1}
        </Badge>
      </Box>

      <Box className="modal-section">
        <Title order={4}>Pré-requisitos</Title>
        <Box className="modal-chips">
          {prereqs.length ? (
            prereqs.map((p) => {
              const ok = stats.aprovSet.has(p);
              const isKnown = !!resolveDisciplina(ctx, p);
              if (isKnown) {
                return (
                  <UnstyledButton
                    key={p}
                    type="button"
                    className={`modal-chip ${ok ? 'ok' : 'miss'}`}
                    onClick={() => openIfKnown(p)}
                    title={`Abrir ${p}`}
                  >
                    {p} {ok ? <Check size={12} aria-hidden="true" /> : <X size={12} aria-hidden="true" />}
                  </UnstyledButton>
                );
              }
              return (
                <Badge
                  key={p}
                  className={`modal-chip ${ok ? 'ok' : 'miss'}`}
                  variant="light"
                  color={ok ? 'green' : 'red'}
                >
                  {p} {ok ? <Check size={12} aria-hidden="true" /> : <X size={12} aria-hidden="true" />}
                </Badge>
              );
            })
          ) : (
            <Text component="span" className="modal-empty-note">
              Nenhum
            </Text>
          )}
        </Box>
      </Box>

      {disc.credMin && (disc.credMin.obrig || disc.credMin.elet) ? (
        <Box className="modal-section">
          <Title order={4}>Créditos mínimos exigidos</Title>
          <Box className="modal-chips">
            {disc.credMin.obrig ? (
              <Badge
                className={`modal-chip ${
                  stats.credAprovObrig >= disc.credMin.obrig ? 'ok' : 'miss'
                }`}
                variant="light"
                color={stats.credAprovObrig >= disc.credMin.obrig ? 'green' : 'red'}
              >
                {stats.credAprovObrig}/{disc.credMin.obrig} obrigatórios
              </Badge>
            ) : null}
            {disc.credMin.elet ? (
              <Badge
                className={`modal-chip ${
                  stats.credAprovElet >= disc.credMin.elet ? 'ok' : 'miss'
                }`}
                variant="light"
                color={stats.credAprovElet >= disc.credMin.elet ? 'green' : 'red'}
              >
                {stats.credAprovElet}/{disc.credMin.elet} eletivos
              </Badge>
            ) : null}
          </Box>
          {lockedByCredMin && reqText ? (
            <Text component="div" className="history-note" mt={6}>
              {reqText}. Enquanto o gate não for atingido, a disciplina não é liberada nem incluída
              no plano.
            </Text>
          ) : null}
        </Box>
      ) : null}

      <Box className="modal-section">
        <Title order={4}>Desbloqueia</Title>
        <Box className="modal-chips">
          {unlocks.length ? (
            unlocks.map(([otherCod]) => (
              <UnstyledButton
                key={otherCod}
                type="button"
                className="modal-chip"
                onClick={() => onOpenDiscipline(otherCod)}
                title={`Abrir ${otherCod}`}
              >
                {otherCod}
              </UnstyledButton>
            ))
          ) : (
            <Text component="span" className="modal-empty-note">
              Nenhuma
            </Text>
          )}
        </Box>
      </Box>

      {guide ? (
        <Box className="modal-section">
          <Title order={4}>
            Guia de professores ·{' '}
            <span className="rating-inline">
              <Star size={13} fill="currentColor" aria-hidden="true" /> {guideStars}/5
            </span>
          </Title>
          <Box className="profs">
            {topProfs.map((prof, index) => (
              <ProfRow key={`${prof.nome}-${index}`} prof={prof} />
            ))}
          </Box>
        </Box>
      ) : null}

      <NextSemesterSection
        ctx={ctx}
        stats={stats}
        cod={cod}
        onSetPreference={onSetPreference}
        onRemovePreference={onRemovePreference}
      />

      <Box className="modal-section">
        <Title order={4}>Meu histórico nesta disciplina</Title>
        <HistoryEditor
          entries={historyEntries}
          currentSem={currentSem}
          onAdd={(input) => onAddHistory(cod, input)}
          onUpdate={onUpdateHistory}
          onRemove={onRemoveHistory}
        />
      </Box>

      <Box className="modal-actions">
        <Button className="btn" variant="default" type="button" onClick={onClose}>
          Fechar
        </Button>
      </Box>
    </AppModal>
  );
}
