import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Group, SegmentedControl, UnstyledButton } from '@mantine/core';
import { CalendarDays, TriangleAlert } from 'lucide-react';
import type { BlocoAgenda } from '../api/types';
import {
  AGENDA_DIAS,
  AGENDA_END_MIN,
  AGENDA_SLOT_MIN,
  AGENDA_START_MIN,
  type BlocoPosicionado,
} from '../domain/agenda';
import { AgendaMobileDay } from './agenda/AgendaMobileDay';
import { AgendaMobileWeek } from './agenda/AgendaMobileWeek';
import {
  MOBILE_SLOT_HEIGHT,
  diaUtilAtual,
  posicaoInicialDia,
} from './agenda/agendaMobileUtils';
import './AgendaMobileView.css';

type ModoMobile = 'dia' | 'semana';

interface AgendaMobileViewProps {
  agenda: BlocoAgenda[];
  porDia: Map<number, BlocoPosicionado[]>;
  conflitos: [BlocoAgenda, BlocoAgenda][];
  idsConflitos: Set<string>;
  limiteAtingido: boolean;
  onAdd: (dia: number, inicio: string) => void;
  onEdit: (bloco: BlocoAgenda) => void;
}

/** Visualização mobile da agenda: modo Dia (linha do tempo) e modo Semana (lista por dia). */
export function AgendaMobileView({
  agenda,
  porDia,
  conflitos,
  idsConflitos,
  limiteAtingido,
  onAdd,
  onEdit,
}: AgendaMobileViewProps) {
  const [modo, setModo] = useState<ModoMobile>('dia');
  const [selectedDay, setSelectedDay] = useState<number>(() => diaUtilAtual(new Date()) ?? 1);
  const [agora, setAgora] = useState(() => new Date());
  const viewportRef = useRef<HTMLDivElement>(null);
  const porDiaRef = useRef(porDia);

  useEffect(() => {
    porDiaRef.current = porDia;
  }, [porDia]);

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const hojeId = diaUtilAtual(agora);
  const diaAtual = AGENDA_DIAS.find((item) => item.id === selectedDay) ?? AGENDA_DIAS[0];
  const posicionados = porDia.get(selectedDay) ?? [];
  const blocosDia = useMemo(
    () => agenda.filter((bloco) => bloco.dia === selectedDay),
    [agenda, selectedDay],
  );
  const conflitosDia = conflitos.filter(([a]) => a.dia === selectedDay).length;

  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  const mostrarLinhaAgora =
    hojeId === selectedDay && minutosAgora >= AGENDA_START_MIN && minutosAgora <= AGENDA_END_MIN;
  const topAgora =
    ((minutosAgora - AGENDA_START_MIN) / AGENDA_SLOT_MIN) * MOBILE_SLOT_HEIGHT;

  // Ao trocar de dia/modo, posiciona a rolagem no horário atual ou no primeiro bloco.
  useEffect(() => {
    if (modo !== 'dia') return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const agoraAgora = new Date();
    viewport.scrollTo({
      top: posicaoInicialDia(selectedDay, agoraAgora, porDiaRef.current.get(selectedDay) ?? []),
      behavior: 'auto',
    });
    // porDia não entra nas dependências para não reposicionar a rolagem a cada edição.
  }, [selectedDay, modo]);

  function selecionarDia(diaId: number) {
    setSelectedDay(diaId);
    setModo('dia');
  }

  function irParaHoje() {
    const agoraAgora = new Date();
    const diaId = diaUtilAtual(agoraAgora);
    if (diaId === null) return;
    setAgora(agoraAgora);
    setSelectedDay(diaId);
    setModo('dia');
    window.requestAnimationFrame(() => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      viewport.scrollTo({
        top: posicaoInicialDia(diaId, agoraAgora, porDia.get(diaId) ?? []),
        behavior: 'smooth',
      });
    });
  }

  return (
    <Box className="agenda-m">
      <Group justify="space-between" align="center" gap="xs" className="agenda-m-controls">
        <SegmentedControl
          size="xs"
          radius="md"
          value={modo}
          onChange={(value) => setModo(value as ModoMobile)}
          aria-label="Visualização da agenda"
          data={[
            { label: 'Dia', value: 'dia' },
            { label: 'Semana', value: 'semana' },
          ]}
        />
        <Button
          size="xs"
          variant="light"
          leftSection={<CalendarDays size={14} aria-hidden="true" />}
          onClick={irParaHoje}
          disabled={hojeId === null}
          title={
            hojeId === null
              ? 'Hoje não é dia útil: a agenda cobre de segunda a sexta.'
              : 'Ir para o dia de hoje'
          }
        >
          Hoje
        </Button>
      </Group>

      <Box className="agenda-m-days" role="group" aria-label="Dias da semana">
        {AGENDA_DIAS.map((dia) => {
          const blocos = agenda.filter((bloco) => bloco.dia === dia.id);
          const temConflito = blocos.some((bloco) => idsConflitos.has(bloco.id));
          const selecionado = dia.id === selectedDay;
          const ehHoje = dia.id === hojeId;
          return (
            <UnstyledButton
              key={dia.id}
              type="button"
              className={`agenda-m-day-btn ${selecionado ? 'selected' : ''} ${
                ehHoje ? 'today' : ''
              }`}
              aria-pressed={selecionado}
              aria-label={`${dia.label}${ehHoje ? ', hoje' : ''}: ${blocos.length} bloco(s)${
                temConflito ? ', com conflito de horário' : ''
              }`}
              onClick={() => selecionarDia(dia.id)}
            >
              <span className="agenda-m-day-short">{dia.short}</span>
              <span className="agenda-m-day-count">{blocos.length}</span>
              <span
                className={`agenda-m-day-flag ${ehHoje && !temConflito ? 'is-today' : ''}`}
                aria-hidden="true"
              >
                {temConflito ? (
                  <TriangleAlert size={11} />
                ) : ehHoje ? (
                  'hoje'
                ) : (
                  '\u00a0'
                )}
              </span>
            </UnstyledButton>
          );
        })}
      </Box>

      {modo === 'dia' ? (
        <AgendaMobileDay
          diaAtual={diaAtual}
          hoje={hojeId === selectedDay}
          blocosDia={blocosDia}
          posicionados={posicionados}
          conflitosDia={conflitosDia}
          idsConflitos={idsConflitos}
          limiteAtingido={limiteAtingido}
          mostrarLinhaAgora={mostrarLinhaAgora}
          topAgora={topAgora}
          minutosAgora={minutosAgora}
          viewportRef={viewportRef}
          onAdd={onAdd}
          onEdit={onEdit}
        />
      ) : (
        <AgendaMobileWeek
          hojeId={hojeId}
          porDia={porDia}
          conflitos={conflitos}
          idsConflitos={idsConflitos}
          onEdit={onEdit}
        />
      )}
    </Box>
  );
}
