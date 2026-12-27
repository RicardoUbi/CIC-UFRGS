import {
  Box,
  NativeSelect,
  Paper,
  Text,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { Star } from 'lucide-react';
import {
  AGENDA_LOCAL_MAX,
  AGENDA_NOME_MAX,
  AGENDA_OBSERVACAO_MAX,
  AGENDA_RESPONSAVEL_MAX,
} from '../../domain/agenda';
import type { AgendaBlockForm } from '../../hooks/useAgendaBlockForm';
import { StarRating } from '../StarRating';
import { AgendaFieldError } from './AgendaFieldError';

export function AgendaDetailsFields({ form }: { form: AgendaBlockForm }) {
  return (
    <>
      {form.tipo === 'disciplina' ? (
        <Box className="form-row full">
          <Box className="form-field">
            <NativeSelect
              id="agenda-disciplina"
              label="Disciplina do currículo (opcional)"
              value={form.cod}
              data={[
                { value: '', label: 'Nenhuma / bloco livre' },
                ...(form.codForaDoCurriculo ? [{ value: form.cod, label: form.cod }] : []),
                ...form.disciplinas.map((disc) => ({
                  value: disc.cod,
                  label: `${disc.cod} — ${disc.nome}`,
                })),
              ]}
              onChange={(event) => form.changeDisciplina(event.currentTarget.value)}
            />
            <AgendaFieldError message={form.errors.cod} />
          </Box>
        </Box>
      ) : null}

      {form.tipo === 'disciplina' && form.cod ? (
        <Paper className="agenda-guide-box">
          <Box className="agenda-guide-head">
            <Text component="span" className="agenda-guide-title">
              {form.guide ? (
                <>
                  Guia de professores ·{' '}
                  <StarRating value={form.guide.estrelas ?? 0} size={11} />
                </>
              ) : (
                'Guia de professores'
              )}
            </Text>
            <UnstyledButton type="button" className="link-btn" onClick={form.openDiscipline}>
              Abrir disciplina
            </UnstyledButton>
          </Box>
          {form.guideProfs.length ? (
            <>
              <Text component="div" className="agenda-guide-sub">
                Clique em um professor para preencher o responsável:
              </Text>
              <Box className="agenda-prof-chips">
                {form.guideProfs.slice(0, 4).map((prof, index) => {
                  const selected = form.responsavel.trim() === prof.nome.trim();
                  return (
                    <UnstyledButton
                      key={`${prof.nome}-${index}`}
                      type="button"
                      className={`agenda-prof-chip ${selected ? 'active' : ''}`}
                      aria-pressed={selected}
                      title={`Nota ${prof.nota}/5`}
                      onClick={() => form.pickProfessor(prof.nome)}
                    >
                      {prof.nome}{' '}
                      <span className="agenda-chip-stars">
                        <Star size={10} fill="currentColor" aria-hidden="true" />
                        {prof.nota}
                      </span>
                    </UnstyledButton>
                  );
                })}
              </Box>
              {form.guideProfs.slice(0, 3).map((prof, index) =>
                prof.comentario ? (
                  <Box key={`feedback-${prof.nome}-${index}`} className="agenda-feedback">
                    <Box className="agenda-feedback-head">
                      <strong>{prof.nome}</strong>
                      <span>
                        {prof.nota}/5 · <StarRating value={prof.nota} size={10} />
                      </span>
                    </Box>
                    <Text component="div">{prof.comentario}</Text>
                  </Box>
                ) : null,
              )}
              <Text component="div" className="history-note">
                {form.guideProfs.length > 4
                  ? `Mais ${form.guideProfs.length - 4} professor(es) no Guia de Professores. `
                  : ''}
                O responsável é só uma anotação da agenda; confira a oferta oficial antes de
                montar o horário.
              </Text>
            </>
          ) : (
            <Text component="div" className="history-note">
              Sem avaliações no guia para {form.cod}. O responsável é só uma anotação da agenda.
            </Text>
          )}
        </Paper>
      ) : null}

      <Box className="form-row full">
        <Box className="form-field">
          <TextInput
            id="agenda-nome"
            label={form.tipo === 'disciplina' ? 'Nome do bloco' : 'Nome da bolsa / atividade'}
            type="text"
            value={form.nome}
            maxLength={AGENDA_NOME_MAX}
            autoFocus
            placeholder={
              form.tipo === 'disciplina'
                ? 'Ex.: Cálculo e Geometria Analítica - Turma B'
                : 'Ex.: Bolsa de Iniciação Científica, Monitoria...'
            }
            onChange={(event) => form.changeNome(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.nome} />
        </Box>
      </Box>

      <Box className="form-row">
        <Box className="form-field">
          <TextInput
            id="agenda-responsavel"
            label={
              form.tipo === 'disciplina'
                ? 'Professor(a) / responsável (opcional)'
                : 'Responsável (opcional)'
            }
            type="text"
            value={form.responsavel}
            maxLength={AGENDA_RESPONSAVEL_MAX}
            placeholder={
              form.tipo === 'disciplina'
                ? 'Ex.: Profa. Fulana'
                : 'Ex.: Prof. Fulano / coordenador'
            }
            onChange={(event) => form.changeResponsavel(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.responsavel} />
        </Box>
        <Box className="form-field">
          <TextInput
            id="agenda-local"
            label="Local (opcional)"
            type="text"
            value={form.local}
            maxLength={AGENDA_LOCAL_MAX}
            placeholder="Ex.: Sala 101, laboratório ou remoto"
            onChange={(event) => form.changeLocal(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.local} />
        </Box>
      </Box>

      <Box className="form-row full">
        <Box className="form-field">
          <Textarea
            id="agenda-observacao"
            label="Observação (opcional)"
            minRows={2}
            value={form.observacao}
            maxLength={AGENDA_OBSERVACAO_MAX}
            placeholder="Anotações sobre o bloco..."
            onChange={(event) => form.changeObservacao(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.observacao} />
        </Box>
      </Box>
    </>
  );
}
