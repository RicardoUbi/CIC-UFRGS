import { Box, Button, NativeSelect, Text, UnstyledButton } from '@mantine/core';
import { Plus } from 'lucide-react';
import {
  AGENDA_DIAS,
  AGENDA_HORAS_INICIO,
  AGENDA_SLOTS,
} from '../../domain/agenda';
import type { AgendaBlockForm } from '../../hooks/useAgendaBlockForm';
import { opcoesFim } from '../../utils/agendaBlockForm';
import { AgendaFieldError } from './AgendaFieldError';

export function AgendaScheduleFields({ form }: { form: AgendaBlockForm }) {
  if (form.editing) {
    return (
      <Box className="form-row agenda-time-row">
        <Box className="form-field">
          <NativeSelect
            id="agenda-dia"
            label="Dia"
            value={String(form.dia)}
            data={AGENDA_DIAS.map((item) => ({ value: String(item.id), label: item.label }))}
            onChange={(event) => form.changeDia(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.dia} />
        </Box>
        <Box className="form-field">
          <NativeSelect
            id="agenda-inicio"
            label="Início"
            value={form.inicio}
            data={AGENDA_HORAS_INICIO}
            onChange={(event) => form.changeInicio(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.inicio} />
        </Box>
        <Box className="form-field">
          <NativeSelect
            id="agenda-fim"
            label="Fim"
            value={form.fim}
            data={form.fimOptions}
            onChange={(event) => form.changeFim(event.currentTarget.value)}
          />
          <AgendaFieldError message={form.errors.fim} />
        </Box>
      </Box>
    );
  }

  return (
    <Box className="agenda-schedule-builder">
      <Box className="form-field">
        <Text component="span" className="form-label" id="agenda-dias-label">
          Dias da semana
        </Text>
        <Box className="agenda-days" role="group" aria-labelledby="agenda-dias-label">
          {AGENDA_DIAS.map((item) => {
            const selected = form.dias.includes(item.id);
            return (
              <UnstyledButton
                key={item.id}
                id={`agenda-dia-${item.id}`}
                type="button"
                className={`agenda-day-chip ${selected ? 'active' : ''}`}
                aria-pressed={selected}
                title={selected ? `Desmarcar ${item.label}` : `Marcar ${item.label}`}
                onClick={() => form.toggleDia(item.id)}
              >
                {item.label}
              </UnstyledButton>
            );
          })}
        </Box>
        <AgendaFieldError message={form.errosDias} />
      </Box>

      <Box className="form-field">
        <Text component="span" className="form-label">
          Horários
        </Text>
        <Box className="agenda-time-list">
          {form.horarios.map((row, index) => {
            const rowErrors = form.errosHorarios[row.key];
            return (
              <Box key={row.key} className="agenda-time-item" data-horario={index + 1}>
                <Box className="agenda-time-fields">
                  <Box className="form-field">
                    <NativeSelect
                      id={`agenda-inicio-${index}`}
                      label="Início"
                      value={row.inicio}
                      data={AGENDA_HORAS_INICIO}
                      onChange={(event) =>
                        form.updateHorarioInicio(row.key, event.currentTarget.value)
                      }
                    />
                    <AgendaFieldError message={rowErrors?.inicio} />
                  </Box>
                  <Box className="form-field">
                    <NativeSelect
                      id={`agenda-fim-${index}`}
                      label="Fim"
                      value={row.fim}
                      data={opcoesFim(row.inicio)}
                      onChange={(event) =>
                        form.updateHorarioFim(row.key, event.currentTarget.value)
                      }
                    />
                    <AgendaFieldError message={rowErrors?.fim} />
                  </Box>
                </Box>
                <Button
                  type="button"
                  className="btn-mini danger agenda-time-remove"
                  variant="subtle"
                  onClick={() => form.removeHorario(row.key)}
                  disabled={form.horarios.length <= 1}
                  aria-label={`Remover horário ${index + 1}`}
                  title={
                    form.horarios.length <= 1
                      ? 'É necessário ao menos um horário'
                      : 'Remover horário'
                  }
                >
                  Remover
                </Button>
              </Box>
            );
          })}
        </Box>
        <Box className="agenda-time-actions">
          <Button
            type="button"
            className="btn-mini agenda-add-time"
            variant="subtle"
            leftSection={<Plus size={12} aria-hidden="true" />}
            onClick={form.addHorario}
            disabled={form.horarios.length >= AGENDA_SLOTS}
          >
            Adicionar horário
          </Button>
          <Text component="span" className="agenda-time-hint">
            {form.horarios.length >= AGENDA_SLOTS
              ? 'Máximo de 30 horários.'
              : 'Cada horário é aplicado aos dias marcados.'}
          </Text>
        </Box>
      </Box>
    </Box>
  );
}
