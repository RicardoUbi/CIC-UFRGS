import type { BlocoAgenda } from '../../api/types';
import {
  AGENDA_END_MIN,
  AGENDA_SLOT_MIN,
  AGENDA_START_MIN,
  type BlocoPosicionado,
} from '../../domain/agenda';

export const MOBILE_SLOT_HEIGHT = 56; // px por slot de 30 min (mais alto para toque no celular)
export const MOBILE_SCROLL_OFFSET = 80;

/** Dia da semana atual no formato da agenda (1=segunda … 5=sexta), ou null no fim de semana. */
export function diaUtilAtual(date: Date): number | null {
  const day = date.getDay();
  return day >= 1 && day <= 5 ? day : null;
}

export function metaBloco(bloco: BlocoAgenda): string {
  return bloco.tipo === 'disciplina'
    ? [bloco.cod, bloco.responsavel].filter(Boolean).join(' · ')
    : [bloco.responsavel, bloco.local].filter(Boolean).join(' · ');
}

/** Posição de rolagem inicial: horário atual (se hoje) ou início do primeiro bloco / 08:00. */
export function posicaoInicialDia(
  diaId: number,
  agora: Date,
  blocosDia: BlocoPosicionado[],
): number {
  let minutos: number | null = null;
  if (diaUtilAtual(agora) === diaId) {
    const atuais = agora.getHours() * 60 + agora.getMinutes();
    if (atuais >= AGENDA_START_MIN && atuais <= AGENDA_END_MIN) minutos = atuais;
  }
  if (minutos === null) {
    const primeiro = blocosDia[0];
    minutos = primeiro
      ? AGENDA_START_MIN + primeiro.startSlot * AGENDA_SLOT_MIN
      : 8 * 60;
  }
  const posicao =
    ((minutos - AGENDA_START_MIN) / AGENDA_SLOT_MIN) * MOBILE_SLOT_HEIGHT -
    MOBILE_SCROLL_OFFSET;
  return Math.max(0, posicao);
}
