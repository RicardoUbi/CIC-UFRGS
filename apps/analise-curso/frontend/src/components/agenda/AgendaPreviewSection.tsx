import { Alert, Box, Paper, Text, UnstyledButton } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import {
  AGENDA_DIAS,
  MAX_AGENDA_BLOCOS,
  chaveDiaHorario,
} from '../../domain/agenda';
import type { AgendaBlockForm } from '../../hooks/useAgendaBlockForm';
import { rotuloCombo } from '../../utils/agendaBlockForm';

export function AgendaPreviewSection({ form }: { form: AgendaBlockForm }) {
  return (
    <>
      {!form.editing ? (
        <Paper className="agenda-preview">
          <Box className="agenda-preview-head">
            <Text component="span" className="agenda-preview-title">
              Prévia dos blocos
            </Text>
            {form.combinacoes.length ? (
              <Text component="span" className="agenda-preview-count" aria-live="polite">
                {form.incluidas.length} de {form.combinacoes.length} bloco
                {form.combinacoes.length === 1 ? '' : 's'} para inserir
              </Text>
            ) : null}
          </Box>
          {form.combinacoes.length ? (
            <>
              <Text component="div" className="agenda-preview-sub">
                Clique em um bloco para incluí-lo ou removê-lo antes de inserir.
              </Text>
              <Box
                component="ul"
                className="agenda-preview-list"
                aria-label="Blocos que serão inseridos"
              >
                {form.combinacoes.map((combo) => {
                  const chave = chaveDiaHorario(combo);
                  const incluido = !form.excluidos.has(chave);
                  return (
                    <li key={chave}>
                      <UnstyledButton
                        type="button"
                        className={`agenda-preview-chip ${incluido ? 'selecionado' : 'excluido'}`}
                        aria-pressed={incluido}
                        title={
                          incluido
                            ? 'Clique para não inserir este bloco'
                            : 'Clique para incluir este bloco'
                        }
                        onClick={() => form.toggleCombo(chave)}
                      >
                        {rotuloCombo(combo)}
                      </UnstyledButton>
                    </li>
                  );
                })}
              </Box>
              {form.excluidasAtuais > 0 ? (
                <UnstyledButton
                  type="button"
                  className="link-btn agenda-preview-reset"
                  onClick={form.restaurarPrevia}
                >
                  Restaurar todos os blocos da prévia
                </UnstyledButton>
              ) : null}
            </>
          ) : (
            <Text component="div" className="agenda-preview-hint">
              Selecione ao menos um dia e um horário para ver os blocos que serão inseridos.
            </Text>
          )}
          {form.limiteExcedido ? (
            <Alert
              className="alert warn"
              variant="transparent"
              color="yellow"
              icon={<TriangleAlert size={16} aria-hidden="true" />}
              role="status"
            >
              Limite de {MAX_AGENDA_BLOCOS} blocos na agenda: restam {form.vagasRestantes} vaga
              {form.vagasRestantes === 1 ? '' : 's'} e a prévia tem {form.incluidas.length} bloco
              {form.incluidas.length === 1 ? '' : 's'}. Remova blocos da prévia ou dias/horários.
            </Alert>
          ) : null}
        </Paper>
      ) : null}

      {form.editing && form.conflitos.length ? (
        <Alert
          className="alert warn agenda-conflict-preview"
          variant="transparent"
          color="yellow"
          icon={<TriangleAlert size={16} aria-hidden="true" />}
          role="status"
        >
          Conflita com{' '}
          {form.conflitos
            .map((other) => {
              const otherDia = AGENDA_DIAS.find((item) => item.id === other.dia)?.short ?? '';
              return `${otherDia} ${other.inicio}–${other.fim}: ${other.nome}`;
            })
            .join('; ')}
          . Você ainda pode salvar; os blocos sobrepostos ficam lado a lado.
        </Alert>
      ) : null}

      {!form.editing && (form.conflitosExternosTexto || form.conflitosInternosTexto) ? (
        <Alert
          className="alert warn agenda-conflict-preview"
          variant="transparent"
          color="yellow"
          icon={<TriangleAlert size={16} aria-hidden="true" />}
          role="status"
        >
          {[form.conflitosExternosTexto, form.conflitosInternosTexto].filter(Boolean).join(' ')}{' '}
          Você ainda pode salvar; os blocos sobrepostos ficam lado a lado.
        </Alert>
      ) : null}

      {form.temErrosFormulario ? (
        <Text component="div" className="inline-error" role="alert" mt={10}>
          {form.errors.geral ?? 'Corrija os campos destacados para salvar.'}
        </Text>
      ) : null}
    </>
  );
}
