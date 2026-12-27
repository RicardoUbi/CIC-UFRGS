import { Box, Paper, Stack, Text, UnstyledButton } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import type { BlocoAgenda } from '../../api/types';
import {
  AGENDA_DIAS,
  descreverBlocoAgenda,
  type BlocoPosicionado,
} from '../../domain/agenda';
import { metaBloco } from './agendaMobileUtils';

interface AgendaMobileWeekProps {
  hojeId: number | null;
  porDia: Map<number, BlocoPosicionado[]>;
  conflitos: [BlocoAgenda, BlocoAgenda][];
  idsConflitos: Set<string>;
  onEdit: (bloco: BlocoAgenda) => void;
}

export function AgendaMobileWeek({
  hojeId,
  porDia,
  conflitos,
  idsConflitos,
  onEdit,
}: AgendaMobileWeekProps) {
  return (
    <Stack gap="sm" role="list" aria-label="Agenda da semana">
      {AGENDA_DIAS.map((dia) => {
        const posicionadosDia = porDia.get(dia.id) ?? [];
        const conflitosNoDia = conflitos.filter(([a]) => a.dia === dia.id).length;
        return (
          <Paper
            key={dia.id}
            className="agenda-m-week-day"
            radius="lg"
            withBorder
            role="listitem"
          >
            <Box className="agenda-m-week-head">
              <Text fw={650} size="sm" c="var(--text)">
                {dia.label}
                {hojeId === dia.id ? ' · hoje' : ''}
              </Text>
              <Text size="xs" c="dimmed">
                {posicionadosDia.length} bloco(s)
                {conflitosNoDia > 0
                  ? ` · ${conflitosNoDia} conflito${conflitosNoDia > 1 ? 's' : ''}`
                  : ''}
              </Text>
            </Box>
            {posicionadosDia.length === 0 ? (
              <Text size="xs" c="dimmed" className="agenda-m-week-empty">
                Sem blocos
              </Text>
            ) : (
              <Box className="agenda-m-week-list">
                {posicionadosDia.map(({ bloco }) => {
                  const conflito = idsConflitos.has(bloco.id);
                  const meta = metaBloco(bloco);
                  const ariaLabel = `${bloco.nome}, ${dia.label}, ${bloco.inicio} às ${
                    bloco.fim
                  }${conflito ? ', conflito de horário' : ''}. Editar bloco.`;
                  return (
                    <UnstyledButton
                      key={bloco.id}
                      type="button"
                      className={`agenda-m-week-item ${bloco.tipo} ${conflito ? 'conflito' : ''}`}
                      aria-label={ariaLabel}
                      title={descreverBlocoAgenda(bloco, conflito)}
                      onClick={() => onEdit(bloco)}
                    >
                      <span className="agenda-m-week-time">
                        {bloco.inicio}–{bloco.fim}
                      </span>
                      <span className="agenda-m-week-body">
                        <span className="agenda-m-week-name">
                          {bloco.nome}
                          {conflito ? <TriangleAlert size={12} aria-hidden="true" /> : null}
                        </span>
                        {meta ? <span className="agenda-m-week-meta">{meta}</span> : null}
                      </span>
                    </UnstyledButton>
                  );
                })}
              </Box>
            )}
          </Paper>
        );
      })}
    </Stack>
  );
}
