import { useMemo, useRef, useState } from 'react';
import { Alert, Badge, Box, Button, Text, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { CircleCheck, Download, Plus, TriangleAlert } from 'lucide-react';
import type { BlocoAgenda, TipoBlocoAgenda } from '../api/types';
import { gerarIcsAgenda } from '../domain/agendaIcs';
import type { CurriculumCtx } from '../domain/curriculum';
import { baixarArquivo } from '../utils/download';
import {
  AGENDA_DIAS,
  AGENDA_HORAS_INICIO,
  AGENDA_SLOTS,
  AGENDA_SLOT_HEIGHT,
  MAX_AGENDA_BLOCOS,
  descreverBlocoAgenda,
  paresConflitantes,
  posicionarBlocosDia,
  resumoAgenda,
  slotToHora,
  sugerirFim,
} from '../domain/agenda';
import type { AgendaPreset } from '../utils/agendaBlockForm';
import { AgendaBlockModal } from './AgendaBlockModal';
import { AgendaMobileView } from './AgendaMobileView';

interface AgendaViewProps {
  ctx: CurriculumCtx;
  agenda: BlocoAgenda[];
  onSave: (bloco: BlocoAgenda) => void;
  onSaveMany: (blocos: BlocoAgenda[]) => void;
  onRemove: (id: string) => void;
  onOpenDiscipline: (cod: string) => void;
}

interface EditorState {
  key: number;
  initial?: BlocoAgenda;
  preset?: AgendaPreset;
}

export function AgendaView({
  ctx,
  agenda,
  onSave,
  onSaveMany,
  onRemove,
  onOpenDiscipline,
}: AgendaViewProps) {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const editorKey = useRef(0);
  const isMobile = useMediaQuery('(max-width: 720px)', false, {
    getInitialValueInEffect: false,
  });

  const conflitos = useMemo(() => paresConflitantes(agenda), [agenda]);
  const idsConflitos = useMemo(() => {
    const ids = new Set<string>();
    for (const [a, b] of conflitos) {
      ids.add(a.id);
      ids.add(b.id);
    }
    return ids;
  }, [conflitos]);

  const porDia = useMemo(() => {
    const map = new Map<number, ReturnType<typeof posicionarBlocosDia>>();
    for (const dia of AGENDA_DIAS) {
      const blocos = agenda.filter((bloco) => bloco.dia === dia.id);
      map.set(dia.id, posicionarBlocosDia(blocos));
    }
    return map;
  }, [agenda]);

  const resumo = useMemo(() => resumoAgenda(agenda), [agenda]);
  const horasSemana = (resumo.totalMinutos / 60).toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  });
  const limiteAtingido = agenda.length >= MAX_AGENDA_BLOCOS;

  function openNew(tipo: TipoBlocoAgenda, dia = 1, inicio = '07:30', fim?: string) {
    if (limiteAtingido) return;
    editorKey.current += 1;
    setEditor({
      key: editorKey.current,
      preset: { tipo, dia, inicio, fim: fim ?? sugerirFim(inicio) },
    });
  }

  function openEdit(bloco: BlocoAgenda) {
    editorKey.current += 1;
    setEditor({ key: editorKey.current, initial: bloco });
  }

  function closeEditor() {
    setEditor(null);
  }

  function exportarIcs() {
    if (!agenda.length) return;
    const conteudo = gerarIcsAgenda(agenda, {
      agora: new Date(),
      nomeCalendario: `Agenda Semanal — ${ctx.perfil.nome}`,
    });
    baixarArquivo('agenda-semanal.ics', conteudo, 'text/calendar;charset=utf-8');
    notifications.show({
      title: 'Agenda exportada',
      message:
        'Arquivo agenda-semanal.ics baixado. Importe-o no Google Agenda, Outlook ou Apple Calendário.',
      color: 'ufrgs',
      icon: <CircleCheck size={18} aria-hidden="true" />,
    });
  }

  return (
    <Box component="section" className="view active" id="view-agenda">
      <Box className="agenda-toolbar">
        <Box>
          <Text component="div" className="agenda-heading">
            Agenda semanal
          </Text>
          <Text component="div" className="history-note">
            Organize disciplinas e bolsas de segunda a sexta, das 07:30 às 22:30.
            <span className="agenda-hint-extra">
              {' '}
              Clique em um horário livre ou use os botões para adicionar: marque vários dias, monte
              vários horários e confira a prévia antes de inserir (dá para excluir blocos
              individuais da prévia). Vários encontros da mesma disciplina contam uma vez no
              resumo; h/semana soma todos os blocos.
            </span>
          </Text>
        </Box>
        <Box className="agenda-toolbar-actions">
          <Button
            className="btn primary"
            variant="filled"
            type="button"
            disabled={limiteAtingido}
            leftSection={<Plus size={14} aria-hidden="true" />}
            onClick={() => openNew('disciplina')}
          >
            Disciplina
          </Button>
          <Button
            className="btn"
            variant="default"
            type="button"
            disabled={limiteAtingido}
            leftSection={<Plus size={14} aria-hidden="true" />}
            onClick={() => openNew('bolsa')}
          >
            Bolsa
          </Button>
          <Button
            className="btn agenda-export-btn"
            variant="default"
            type="button"
            disabled={!agenda.length}
            onClick={exportarIcs}
            title="Baixar a agenda em formato .ics para Google Agenda, Outlook ou Apple Calendário"
            aria-label="Exportar agenda em arquivo .ics"
            leftSection={<Download size={14} aria-hidden="true" />}
          >
            Exportar .ics
          </Button>
        </Box>
      </Box>

      <Box className="agenda-summary">
        <Badge
          className="chip cred"
          variant="light"
          color="ufrgs"
          radius="sm"
          title={`${resumo.disciplinas} disciplina(s) distinta(s) em ${resumo.blocosDisciplina} bloco(s) na semana`}
        >
          Disciplinas: {resumo.disciplinas}
        </Badge>
        <Badge
          className="chip info"
          variant="light"
          color="ufrgs"
          radius="sm"
          title={`${resumo.bolsas} bolsa(s) distinta(s) em ${resumo.blocosBolsa} bloco(s) na semana`}
        >
          Bolsas: {resumo.bolsas}
        </Badge>
        <Badge
          className="chip sem"
          variant="light"
          color="gray"
          radius="sm"
          title="Soma da carga horária de todos os blocos da semana"
        >
          {horasSemana} h/semana
        </Badge>
        <Text component="span" className="agenda-legend">
          <Text component="span" className="agenda-legend-item">
            <span className="agenda-dot disciplina" aria-hidden="true" />
            Disciplina
          </Text>
          <Text component="span" className="agenda-legend-item">
            <span className="agenda-dot bolsa" aria-hidden="true" />
            Bolsa
          </Text>
        </Text>
      </Box>

      {limiteAtingido ? (
        <Alert
          className="alert warn"
          variant="transparent"
          color="yellow"
          icon={<TriangleAlert size={16} aria-hidden="true" />}
          role="status"
        >
          Limite de {MAX_AGENDA_BLOCOS} blocos na agenda atingido. Remova algum bloco para adicionar
          outro.
        </Alert>
      ) : null}

      {conflitos.length ? (
        <Alert
          className="alert warn"
          variant="transparent"
          color="yellow"
          icon={<TriangleAlert size={16} aria-hidden="true" />}
          role="status"
        >
          {conflitos.length === 1
            ? 'Há 1 conflito de horário na agenda: '
            : `Há ${conflitos.length} conflitos de horário na agenda: `}
          {conflitos
            .slice(0, 3)
            .map(([a, b]) => {
              const dia = AGENDA_DIAS.find((item) => item.id === a.dia)?.short ?? '';
              return `${dia} ${a.inicio}–${a.fim}: ${a.nome} × ${b.nome}`;
            })
            .join('; ')}
          {conflitos.length > 3 ? `; e mais ${conflitos.length - 3}.` : '.'} Os blocos sobrepostos
          aparecem lado a lado; ajuste os horários se necessário.
        </Alert>
      ) : null}

      {agenda.length === 0 ? (
        <Text component="div" className="agenda-empty">
          Sua agenda está vazia. Adicione sua primeira disciplina ou bolsa para montar a semana.
        </Text>
      ) : null}

      {isMobile ? (
        <AgendaMobileView
          agenda={agenda}
          porDia={porDia}
          conflitos={conflitos}
          idsConflitos={idsConflitos}
          limiteAtingido={limiteAtingido}
          onAdd={(dia, inicio) => openNew('disciplina', dia, inicio, sugerirFim(inicio))}
          onEdit={openEdit}
        />
      ) : (
        <Box className="agenda-scroll">
          <Box className="agenda-board" role="group" aria-label="Grade semanal de segunda a sexta">
            <Box className="agenda-header-row">
              <Text component="div" className="agenda-time-head">
                Horário
              </Text>
              {AGENDA_DIAS.map((dia) => (
                <Box key={dia.id} className="agenda-day-head">
                  <span className="agenda-day-full">{dia.label}</span>
                  <span className="agenda-day-short" aria-hidden="true">
                    {dia.short}
                  </span>
                </Box>
              ))}
            </Box>

            <Box className="agenda-body">
              <Box className="agenda-times" aria-hidden="true">
                {AGENDA_HORAS_INICIO.map((hora) => (
                  <Box
                    key={hora}
                    className="agenda-time-cell"
                    style={{ height: AGENDA_SLOT_HEIGHT }}
                  >
                    {hora}
                  </Box>
                ))}
              </Box>

              {AGENDA_DIAS.map((dia) => {
                const posicionados = porDia.get(dia.id) ?? [];
                return (
                  <Box key={dia.id} className="agenda-day-col">
                    {Array.from({ length: AGENDA_SLOTS }, (_, index) => {
                      const hora = slotToHora(index);
                      return (
                        <UnstyledButton
                          key={index}
                          type="button"
                          tabIndex={-1}
                          className={`agenda-slot ${index % 2 === 1 ? 'half' : ''}`}
                          style={{ height: AGENDA_SLOT_HEIGHT }}
                          disabled={limiteAtingido}
                          aria-label={`Adicionar bloco em ${dia.label} às ${hora}`}
                          title={`Adicionar bloco · ${dia.label} ${hora}`}
                          onClick={() =>
                            openNew('disciplina', dia.id, hora, sugerirFim(hora))
                          }
                        />
                      );
                    })}

                    {posicionados.map((item) => {
                      const { bloco } = item;
                      const conflito = idsConflitos.has(bloco.id);
                      const slots = item.endSlot - item.startSlot;
                      const widthPct = 100 / item.lanes;
                      const leftPct = item.lane * widthPct;
                      return (
                        <UnstyledButton
                          key={bloco.id}
                          type="button"
                          className={`agenda-block ${bloco.tipo} ${conflito ? 'conflito' : ''} ${
                            slots <= 1 ? 'compact' : ''
                          }`}
                          style={{
                            top: item.startSlot * AGENDA_SLOT_HEIGHT + 1,
                            height: slots * AGENDA_SLOT_HEIGHT - 2,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                          }}
                          aria-label={`${bloco.nome}, ${dia.label}, ${bloco.inicio} às ${bloco.fim}${
                            conflito ? ', conflito de horário' : ''
                          }. Editar bloco.`}
                          title={descreverBlocoAgenda(bloco, conflito)}
                          onClick={() => openEdit(bloco)}
                        >
                          <span className="agenda-block-time">
                            {bloco.inicio}–{bloco.fim}
                            {conflito ? (
                              <span className="agenda-block-warn" aria-hidden="true">
                                <TriangleAlert size={10} />
                              </span>
                            ) : null}
                          </span>
                          <span className="agenda-block-name">{bloco.nome}</span>
                          {slots >= 2 ? (
                            <span className="agenda-block-meta">
                              {bloco.tipo === 'disciplina'
                                ? [bloco.cod, bloco.responsavel].filter(Boolean).join(' · ')
                                : [bloco.responsavel, bloco.local].filter(Boolean).join(' · ')}
                            </span>
                          ) : null}
                        </UnstyledButton>
                      );
                    })}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      )}

      {agenda.length > 0 ? (
        <Text component="div" className="history-note agenda-footnote">
          A agenda fica salva no seu perfil e entra na sincronização automática e nos backups.
          Horários são apenas uma organização pessoal — confirme as aulas nos sistemas oficiais da
          universidade.
        </Text>
      ) : null}

      {editor ? (
        <AgendaBlockModal
          key={editor.key}
          ctx={ctx}
          agenda={agenda}
          initial={editor.initial ?? null}
          preset={editor.preset}
          onSave={onSave}
          onSaveMany={onSaveMany}
          onRemove={onRemove}
          onOpenDiscipline={onOpenDiscipline}
          onClose={closeEditor}
        />
      ) : null}
    </Box>
  );
}
