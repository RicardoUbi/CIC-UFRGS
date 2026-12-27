import type { BlocoAgenda } from '../api/types';
import { parseHora } from './agenda';

/**
 * Exportação da agenda semanal em iCalendar (RFC 5545).
 * Cada bloco vira um evento semanal recorrente (Mon–Fri), com horários em hora
 * local flutuante — sem dependência de fuso/VTIMEZONE — e COUNT padrão de 20
 * semanas (aproximadamente um semestre letivo).
 */
const ICS_REPETICOES_PADRAO = 20;
const ICS_PRODID = '-//Analise de Curso UFRGS//Agenda Semanal//PT-BR';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Escapa texto para propriedades TEXT do iCalendar (RFC 5545 §3.3.11). */
export function icsEscape(text: string): string {
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Dobra linhas com mais de 75 octetos UTF-8 conforme RFC 5545 §3.1. */
function dobrarLinha(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const partes: string[] = [];
  let atual = '';
  let bytes = 0;
  for (const ch of line) {
    const tamanho = encoder.encode(ch).length;
    const limite = partes.length === 0 ? 75 : 74; // linhas de continuação começam com espaço
    if (bytes + tamanho > limite) {
      partes.push(atual);
      atual = '';
      bytes = 0;
    }
    atual += ch;
    bytes += tamanho;
  }
  if (atual) partes.push(atual);
  return partes.map((parte, index) => (index === 0 ? parte : ` ${parte}`)).join('\r\n');
}

function dataHoraLocal(data: Date, hhmm: string): string {
  const [hora, minuto] = hhmm.split(':').map(Number);
  return (
    `${data.getFullYear()}${pad2(data.getMonth() + 1)}${pad2(data.getDate())}` +
    `T${pad2(hora)}${pad2(minuto)}00`
  );
}

function dataHoraUtc(data: Date): string {
  return (
    `${data.getUTCFullYear()}${pad2(data.getUTCMonth() + 1)}${pad2(data.getUTCDate())}` +
    `T${pad2(data.getUTCHours())}${pad2(data.getUTCMinutes())}${pad2(data.getUTCSeconds())}Z`
  );
}

/** Primeira data (a partir de `agora`, inclusive) que cai no dia da semana informado (0=domingo). */
export function primeiraOcorrencia(diaSemana: number, agora: Date): Date {
  const base = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const delta = (diaSemana - base.getDay() + 7) % 7;
  base.setDate(base.getDate() + delta);
  return base;
}

export interface IcsOptions {
  /** Data de referência para a primeira ocorrência e DTSTAMP. */
  agora?: Date;
  /** Número de semanas recorrentes por bloco. */
  repeticoes?: number;
  nomeCalendario?: string;
}

export function gerarIcsAgenda(blocos: BlocoAgenda[], opcoes: IcsOptions = {}): string {
  const agora = opcoes.agora ?? new Date();
  const repeticoes = Math.max(1, Math.floor(opcoes.repeticoes ?? ICS_REPETICOES_PADRAO));
  const nomeCalendario = opcoes.nomeCalendario ?? 'Agenda Semanal — Análise de Curso';
  const stamp = dataHoraUtc(agora);
  const linhas: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${ICS_PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsEscape(nomeCalendario)}`,
  ];

  const validos = blocos
    .filter((bloco) => {
      const inicio = parseHora(bloco.inicio);
      const fim = parseHora(bloco.fim);
      return (
        bloco.dia >= 1 &&
        bloco.dia <= 5 &&
        inicio !== null &&
        fim !== null &&
        fim > inicio &&
        String(bloco.nome || '').trim().length > 0
      );
    })
    .sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id));

  for (const bloco of validos) {
    const ocorrencia = primeiraOcorrencia(bloco.dia, agora);
    const disciplinas = bloco.tipo === 'disciplina';
    const titulo = disciplinas && bloco.cod ? `${bloco.nome} (${bloco.cod})` : bloco.nome;
    const descricao = [
      `Tipo: ${disciplinas ? 'Disciplina' : 'Bolsa'}`,
      bloco.cod ? `Código: ${bloco.cod}` : '',
      bloco.responsavel ? `Responsável: ${bloco.responsavel}` : '',
      bloco.local ? `Local: ${bloco.local}` : '',
      bloco.observacao ? `Observação: ${bloco.observacao}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    linhas.push('BEGIN:VEVENT');
    linhas.push(`UID:analise-curso-${icsEscape(bloco.id)}@ufrgs`);
    linhas.push(`DTSTAMP:${stamp}`);
    linhas.push(`DTSTART:${dataHoraLocal(ocorrencia, bloco.inicio)}`);
    linhas.push(`DTEND:${dataHoraLocal(ocorrencia, bloco.fim)}`);
    linhas.push(`RRULE:FREQ=WEEKLY;COUNT=${repeticoes}`);
    linhas.push(`SUMMARY:${icsEscape(titulo)}`);
    if (bloco.local) linhas.push(`LOCATION:${icsEscape(bloco.local)}`);
    linhas.push(`DESCRIPTION:${icsEscape(descricao)}`);
    linhas.push(`CATEGORIES:${disciplinas ? 'Disciplina' : 'Bolsa'}`);
    linhas.push('END:VEVENT');
  }

  linhas.push('END:VCALENDAR');
  return `${linhas.map(dobrarLinha).join('\r\n')}\r\n`;
}
