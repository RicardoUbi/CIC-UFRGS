import type { BlocoAgenda, TipoBlocoAgenda } from '../api/types';
import {
  AGENDA_DIAS,
  AGENDA_HORAS_FIM,
  parseHora,
  type DiaHorarioCombinado,
  type HorarioAgendaInput,
} from '../domain/agenda';

export interface AgendaPreset {
  tipo?: TipoBlocoAgenda;
  dia?: number;
  inicio?: string;
  fim?: string;
}

export interface HorarioRow extends HorarioAgendaInput {
  key: number;
}

export interface ConflitoExterno {
  combo: DiaHorarioCombinado;
  outro: BlocoAgenda;
}

export function opcoesFim(inicio: string): string[] {
  const inicioMin = parseHora(inicio);
  return AGENDA_HORAS_FIM.filter((hora) => {
    const horaMin = parseHora(hora);
    return inicioMin === null || (horaMin !== null && horaMin > inicioMin);
  });
}

export function rotuloDiaHora(dia: number, inicio: string, fim: string): string {
  const short = AGENDA_DIAS.find((item) => item.id === dia)?.short ?? '';
  return `${short} ${inicio}–${fim}`;
}

export function rotuloCombo(combo: DiaHorarioCombinado): string {
  return rotuloDiaHora(combo.dia, combo.inicio, combo.fim);
}
