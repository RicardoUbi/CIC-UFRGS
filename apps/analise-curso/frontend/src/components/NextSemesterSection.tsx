import { useMemo, useState } from 'react';
import { Badge, Box, Button, Text, TextInput, Title, UnstyledButton } from '@mantine/core';
import { Pin, Star } from 'lucide-react';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import {
  MAX_PREFERENCIAS,
  PROFESSOR_MAX,
  avaliarDisciplinaParaFixar,
  nextSemesterLabel,
  normalizeCod,
  normalizeProfessor,
  type EstadoPreferencia,
} from '../domain/preferences';

interface NextSemesterSectionProps {
  ctx: CurriculumCtx;
  stats: Stats;
  cod: string;
  onSetPreference: (cod: string, professor: string) => void;
  onRemovePreference: (cod: string) => void;
}

const ESTADO_CHIP: Record<EstadoPreferencia, { cls: string; color: string; label: string }> = {
  aplicada: { cls: 'ok', color: 'green', label: 'Entra no próximo semestre' },
  cumprida: { cls: 'sem', color: 'gray', label: 'Já cumprida' },
  cursando: { cls: 'warn', color: 'yellow', label: 'Cursando' },
  inelegivel: { cls: 'warn', color: 'yellow', label: 'Ainda não elegível' },
  desconhecida: { cls: 'danger', color: 'red', label: 'Fora do currículo' },
};

function badgeColorFor(cls: string): string {
  if (cls === 'ok') return 'green';
  if (cls === 'warn') return 'yellow';
  if (cls === 'danger') return 'red';
  return 'gray';
}

export function NextSemesterSection({
  ctx,
  stats,
  cod,
  onSetPreference,
  onRemovePreference,
}: NextSemesterSectionProps) {
  const nextLabel = nextSemesterLabel(ctx);
  const pref = (ctx.preferenciasProximoSemestre ?? []).find(
    (item) => normalizeCod(item.cod) === normalizeCod(cod),
  );
  const isPinned = !!pref;
  const savedProfessor = pref?.professor ?? '';

  // Rascunho local vinculado ao contexto atual (disciplina/preferência salva).
  // Quando o contexto muda, o valor derivado volta a ser o professor salvo.
  const draftKey = `${cod}|${savedProfessor}|${isPinned}`;
  const [draft, setDraft] = useState({ key: draftKey, value: savedProfessor });
  const draftProfessor = draft.key === draftKey ? draft.value : savedProfessor;
  const setDraftProfessor = (value: string) => setDraft({ key: draftKey, value });

  const avaliacao = avaliarDisciplinaParaFixar(ctx, stats, cod, savedProfessor);
  const guide = ctx.guia[normalizeCod(cod)];

  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    return [...(guide?.professores ?? [])]
      .sort((a, b) => b.nota - a.nota)
      .filter((prof) => {
        const nome = prof.nome.trim();
        if (!nome || seen.has(nome)) return false;
        seen.add(nome);
        return true;
      })
      .slice(0, 5);
  }, [guide]);

  const trimmedDraft = normalizeProfessor(draftProfessor);
  const professorDirty = isPinned && trimmedDraft !== savedProfessor;
  const limitReached =
    !isPinned && (ctx.preferenciasProximoSemestre?.length ?? 0) >= MAX_PREFERENCIAS;
  const canPin = !isPinned && !limitReached && avaliacao.estado === 'aplicada';

  function commitProfessor() {
    if (!isPinned) return;
    if (trimmedDraft === savedProfessor) {
      if (draftProfessor !== trimmedDraft) setDraftProfessor(trimmedDraft);
      return;
    }
    onSetPreference(cod, trimmedDraft);
    setDraftProfessor(trimmedDraft);
  }

  function applySuggestion(nome: string) {
    setDraftProfessor(nome);
    if (isPinned) {
      if (nome !== savedProfessor) onSetPreference(cod, nome);
    }
  }

  const chip = ESTADO_CHIP[avaliacao.estado];

  return (
    <Box className="modal-section" id="next-semester-section">
      <Title order={4}>Próximo semestre · {nextLabel}</Title>

      {isPinned ? (
        <>
          <Box className="pref-status">
            <Badge className="chip ok" variant="light" color="green" radius="sm">
              <Pin size={12} aria-hidden="true" /> Fixada para {nextLabel}
            </Badge>
            <Badge className={`chip ${chip.cls}`} variant="light" color={badgeColorFor(chip.cls)} radius="sm">
              {chip.label}
            </Badge>
            <Button
              className="btn-mini danger"
              variant="subtle"
              type="button"
              onClick={() => onRemovePreference(cod)}
            >
              Remover preferência
            </Button>
          </Box>

          {avaliacao.motivos.length ? (
            <Text component="div" className="history-note" mb={8}>
              {avaliacao.motivos.join(' ')}{' '}
              {avaliacao.estado === 'inelegivel'
                ? 'A fixação fica guardada, mas não altera o plano enquanto isso.'
                : avaliacao.estado === 'cumprida' || avaliacao.estado === 'cursando'
                  ? 'Ela pode ser removida.'
                  : 'Ela é ignorada pelo plano.'}
            </Text>
          ) : null}

          <Box className="form-field">
            <Box component="label" htmlFor={`pref-prof-${cod}`}>
              Professor desejado (opcional)
            </Box>
            <Box className="pref-prof-row">
              <TextInput
                id={`pref-prof-${cod}`}
                aria-label="Professor desejado (opcional)"
                type="text"
                maxLength={PROFESSOR_MAX}
                value={draftProfessor}
                placeholder="Nome do professor..."
                list={`pref-prof-sug-${cod}`}
                className="pref-prof-input"
                onChange={(event) => setDraftProfessor(event.currentTarget.value)}
                onBlur={commitProfessor}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitProfessor();
                  }
                }}
              />
              <datalist id={`pref-prof-sug-${cod}`}>
                {suggestions.map((prof) => (
                  <option key={prof.nome} value={prof.nome} />
                ))}
              </datalist>
              {professorDirty ? (
                <Button
                  className="btn-mini primary"
                  variant="subtle"
                  type="button"
                  onClick={commitProfessor}
                >
                  Salvar
                </Button>
              ) : null}
            </Box>
          </Box>

          {suggestions.length ? (
            <Box className="pref-suggestions">
              <Text component="span" className="history-note">
                Sugestões do guia:
              </Text>
              {suggestions.map((prof) => {
                const aplicada = savedProfessor === prof.nome.trim();
                return (
                  <UnstyledButton
                    key={prof.nome}
                    type="button"
                    className={`modal-chip ${aplicada ? 'ok' : ''}`}
                    title={`Nota ${prof.nota}/5${prof.comentario ? ` — ${prof.comentario}` : ''}`}
                    onClick={() => applySuggestion(prof.nome.trim())}
                  >
                    {prof.nome}{' '}
                    <span className="star-value">
                      <Star size={11} fill="currentColor" aria-hidden="true" />
                      {prof.nota}
                    </span>
                  </UnstyledButton>
                );
              })}
            </Box>
          ) : (
            <Text component="div" className="history-note" mt={6}>
              O guia não tem professores cadastrados para esta disciplina; digite o nome desejado.
            </Text>
          )}

          <Text component="div" className="history-note" mt={8}>
            O nome do professor é só uma preferência/lembrete: o app não sabe quem vai lecionar
            no próximo semestre e não verifica a oferta.
          </Text>
        </>
      ) : (
        <>
          <Box className="pref-status">
            <Button
              className="btn-mini primary"
              variant="subtle"
              type="button"
              disabled={!canPin}
              leftSection={<Pin size={13} aria-hidden="true" />}
              onClick={() => {
                onSetPreference(cod, '');
                setDraftProfessor('');
              }}
              title={
                canPin
                  ? `Fixar ${cod} no bloco de ${nextLabel} do plano de estudos`
                  : avaliacao.motivos.join(' ') || undefined
              }
            >
              Fixar no próximo semestre
            </Button>
            {avaliacao.estado === 'aplicada' ? (
              <Badge className="chip ok" variant="light" color="green" radius="sm">
                {`Elegível para ${nextLabel}`}
              </Badge>
            ) : (
              <Badge
                className={`chip ${chip.cls}`}
                variant="light"
                color={badgeColorFor(chip.cls)}
                radius="sm"
              >
                {chip.label}
              </Badge>
            )}
          </Box>

          {avaliacao.estado === 'aplicada' ? (
            <Text component="div" className="history-note">
              A disciplina entra primeiro no bloco de {nextLabel}, mesmo que isso ultrapasse a carga
              escolhida (o plano avisa) e mesmo sendo eletiva. O restante do plano é recalculado.
              Depois de fixar, você pode registrar um professor desejado.
            </Text>
          ) : (
            <Text component="div" className="history-note">
              {avaliacao.motivos.join(' ')}{' '}
              {avaliacao.estado === 'inelegivel'
                ? 'Resolva os pré-requisitos/gates no histórico para poder fixar.'
                : ''}
            </Text>
          )}

          {limitReached ? (
            <Text component="div" className="history-note" mt={6}>
              Limite de {MAX_PREFERENCIAS} disciplinas fixadas atingido. Remova alguma para fixar
              outra.
            </Text>
          ) : null}
        </>
      )}
    </Box>
  );
}
