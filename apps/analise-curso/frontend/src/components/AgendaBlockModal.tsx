import { ActionIcon, Box, Button, Text, Title, UnstyledButton } from '@mantine/core';
import { X } from 'lucide-react';
import type { BlocoAgenda } from '../api/types';
import type { CurriculumCtx } from '../domain/curriculum';
import { useAgendaBlockForm } from '../hooks/useAgendaBlockForm';
import { AppModal } from './AppModal';
import { AgendaDetailsFields } from './agenda/AgendaDetailsFields';
import { AgendaFieldError } from './agenda/AgendaFieldError';
import { AgendaPreviewSection } from './agenda/AgendaPreviewSection';
import { AgendaScheduleFields } from './agenda/AgendaScheduleFields';
import type { AgendaPreset } from '../utils/agendaBlockForm';

interface AgendaBlockModalProps {
  ctx: CurriculumCtx;
  agenda: BlocoAgenda[];
  initial?: BlocoAgenda | null;
  preset?: AgendaPreset;
  onSave: (bloco: BlocoAgenda) => void;
  onSaveMany: (blocos: BlocoAgenda[]) => void;
  onRemove: (id: string) => void;
  onOpenDiscipline: (cod: string) => void;
  onClose: () => void;
}

export function AgendaBlockModal({
  ctx,
  agenda,
  initial,
  preset,
  onSave,
  onSaveMany,
  onRemove,
  onOpenDiscipline,
  onClose,
}: AgendaBlockModalProps) {
  const form = useAgendaBlockForm({
    ctx,
    agenda,
    initial,
    preset,
    onSave,
    onSaveMany,
    onRemove,
    onOpenDiscipline,
    onClose,
  });

  return (
    <AppModal label={form.titulo} size={680} onClose={onClose} className="agenda-modal">
      <Box className="modal-header">
        <Box>
          <Title order={3} className="modal-title" id="agenda-modal-title">
            {form.titulo}
          </Title>
          <Text component="div" className="modal-sub">
            {form.modalSub}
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

      <Box component="form" onSubmit={form.handleSubmit} noValidate>
        <Box className="agenda-type-toggle" role="group" aria-label="Tipo de bloco">
          <UnstyledButton
            type="button"
            className={`agenda-type-btn disciplina ${form.tipo === 'disciplina' ? 'active' : ''}`}
            aria-pressed={form.tipo === 'disciplina'}
            onClick={() => form.changeTipo('disciplina')}
          >
            Disciplina
          </UnstyledButton>
          <UnstyledButton
            type="button"
            className={`agenda-type-btn bolsa ${form.tipo === 'bolsa' ? 'active' : ''}`}
            aria-pressed={form.tipo === 'bolsa'}
            onClick={() => form.changeTipo('bolsa')}
          >
            Bolsa
          </UnstyledButton>
        </Box>
        <AgendaFieldError message={form.errors.tipo} />

        <AgendaScheduleFields form={form} />
        <AgendaDetailsFields form={form} />
        <AgendaPreviewSection form={form} />

        <Box className="modal-actions">
          {form.editing ? (
            <Button
              type="button"
              className="btn-mini danger agenda-delete-btn"
              variant="subtle"
              onClick={form.handleRemove}
            >
              Remover bloco
            </Button>
          ) : null}
          <Button className="btn" variant="default" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="btn primary"
            variant="filled"
            type="submit"
            disabled={form.limiteExcedido}
          >
            {form.submitLabel}
          </Button>
        </Box>
      </Box>
    </AppModal>
  );
}
