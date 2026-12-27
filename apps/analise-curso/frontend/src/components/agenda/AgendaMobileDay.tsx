import type { RefObject } from 'react';
import { Badge, Box, Paper, ScrollArea, Text, UnstyledButton } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import type { BlocoAgenda } from '../../api/types';
import {
  AGENDA_DIAS,
  AGENDA_HORAS_INICIO,
  AGENDA_SLOTS,
  descreverBlocoAgenda,
  duracaoMinutos,
  formatHora,
  parseHora,
  slotToHora,
  type BlocoPosicionado,
} from '../../domain/agenda';
import { MOBILE_SLOT_HEIGHT, metaBloco } from './agendaMobileUtils';

type AgendaDia = (typeof AGENDA_DIAS)[number];

interface AgendaMobileDayProps {
  diaAtual: AgendaDia;
  hoje: boolean;
  blocosDia: BlocoAgenda[];
  posicionados: BlocoPosicionado[];
  conflitosDia: number;
  idsConflitos: Set<string>;
  limiteAtingido: boolean;
  mostrarLinhaAgora: boolean;
  topAgora: number;
  minutosAgora: number;
  viewportRef: RefObject<HTMLDivElement | null>;
  onAdd: (dia: number, inicio: string) => void;
  onEdit: (bloco: BlocoAgenda) => void;
}

export function AgendaMobileDay({
  diaAtual,
  hoje,
  blocosDia,
  posicionados,
  conflitosDia,
  idsConflitos,
  limiteAtingido,
  mostrarLinhaAgora,
  topAgora,
  minutosAgora,
  viewportRef,
  onAdd,
  onEdit,
}: AgendaMobileDayProps) {
  const horasDia = (
    blocosDia.reduce((total, bloco) => total + duracaoMinutos(bloco), 0) / 60
  ).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  return (
    <Paper className="agenda-m-panel" radius="lg" withBorder>
      <Box className="agenda-m-day-head">
        <Box>
          <Text fw={650} size="sm" c="var(--text)">
            {diaAtual.label}
            {hoje ? ' · hoje' : ''}
          </Text>
          <Text size="xs" c="dimmed">
            {blocosDia.length} bloco(s) · {horasDia} h
          </Text>
        </Box>
        {conflitosDia > 0 ? (
          <Badge
            color="yellow"
            variant="light"
            size="sm"
            leftSection={<TriangleAlert size={12} aria-hidden="true" />}
          >
            {conflitosDia === 1 ? '1 conflito' : `${conflitosDia} conflitos`}
          </Badge>
        ) : null}
      </Box>

      <ScrollArea
        className="agenda-m-scroll"
        viewportRef={viewportRef}
        type="auto"
        role="region"
        aria-label={`Linha do tempo de ${diaAtual.label}`}
      >
        <Box
          className="agenda-m-timeline"
          role="group"
          aria-label={`Agenda de ${diaAtual.label}`}
          style={{ height: AGENDA_SLOTS * MOBILE_SLOT_HEIGHT }}
        >
          <Box className="agenda-m-gutter" aria-hidden="true">
            {AGENDA_HORAS_INICIO.map((hora, index) => {
              const minutos = parseHora(hora) ?? 0;
              const mostrarRotulo = index === 0 || minutos % 60 === 0;
              return (
                <Box key={hora} className="agenda-m-time" style={{ height: MOBILE_SLOT_HEIGHT }}>
                  {mostrarRotulo ? hora : ''}
                </Box>
              );
            })}
          </Box>

          <Box className="agenda-m-col">
            {Array.from({ length: AGENDA_SLOTS }, (_, index) => {
              const hora = slotToHora(index);
              const minutos = parseHora(hora) ?? 0;
              const marcaHora = index === 0 || minutos % 60 === 0;
              return (
                <UnstyledButton
                  key={index}
                  type="button"
                  tabIndex={-1}
                  className={`agenda-m-slot ${marcaHora ? 'hour' : 'half'}`}
                  style={{ height: MOBILE_SLOT_HEIGHT }}
                  disabled={limiteAtingido}
                  aria-label={`Adicionar bloco em ${diaAtual.label} às ${hora}`}
                  title={`Adicionar bloco · ${diaAtual.label} ${hora}`}
                  onClick={() => onAdd(diaAtual.id, hora)}
                />
              );
            })}

            {posicionados.map((item) => {
              const { bloco } = item;
              const conflito = idsConflitos.has(bloco.id);
              const slots = item.endSlot - item.startSlot;
              const widthPct = 100 / item.lanes;
              const leftPct = item.lane * widthPct;
              const meta = metaBloco(bloco);
              const localDisciplina = bloco.tipo === 'disciplina' && slots >= 3 ? bloco.local : '';
              const ariaLabel = `${bloco.nome}, ${diaAtual.label}, ${bloco.inicio} às ${
                bloco.fim
              }${conflito ? ', conflito de horário' : ''}. Editar bloco.`;
              return (
                <UnstyledButton
                  key={bloco.id}
                  type="button"
                  className={`agenda-m-block ${bloco.tipo} ${conflito ? 'conflito' : ''} ${
                    slots <= 1 ? 'compact' : ''
                  }`}
                  style={{
                    top: item.startSlot * MOBILE_SLOT_HEIGHT + 1,
                    height: slots * MOBILE_SLOT_HEIGHT - 2,
                    left: `calc(${leftPct}% + 2px)`,
                    width: `calc(${widthPct}% - 4px)`,
                  }}
                  aria-label={ariaLabel}
                  title={descreverBlocoAgenda(bloco, conflito)}
                  onClick={() => onEdit(bloco)}
                >
                  <span className="agenda-m-block-time">
                    {bloco.inicio}–{bloco.fim}
                    {conflito ? <TriangleAlert size={11} aria-hidden="true" /> : null}
                  </span>
                  <span className="agenda-m-block-name">{bloco.nome}</span>
                  {slots >= 2 && meta ? (
                    <span className="agenda-m-block-meta">{meta}</span>
                  ) : null}
                  {localDisciplina ? (
                    <span className="agenda-m-block-meta">{localDisciplina}</span>
                  ) : null}
                </UnstyledButton>
              );
            })}
          </Box>

          {mostrarLinhaAgora ? (
            <Box className="agenda-m-now" style={{ top: topAgora }} aria-hidden="true">
              <span className="agenda-m-now-label">{formatHora(minutosAgora)}</span>
            </Box>
          ) : null}
        </Box>
      </ScrollArea>
    </Paper>
  );
}
