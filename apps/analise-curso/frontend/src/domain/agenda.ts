import type { AppState, BlocoAgenda, TipoBlocoAgenda } from '../api/types';
import { applyMutable, mutableFromState } from './history';

export const AGENDA_START_MIN = 7 * 60 + 30; // 07:30
export const AGENDA_END_MIN = 22 * 60 + 30; // 22:30
export const AGENDA_SLOT_MIN = 30;
export const AGENDA_SLOTS = (AGENDA_END_MIN - AGENDA_START_MIN) / AGENDA_SLOT_MIN; // 30
export const AGENDA_SLOT_HEIGHT = 32;

export const MAX_AGENDA_BLOCOS = 200;
export const AGENDA_ID_MAX = 40;
export const AGENDA_NOME_MAX = 120;
export const AGENDA_RESPONSAVEL_MAX = 80;
export const AGENDA_LOCAL_MAX = 80;
export const AGENDA_OBSERVACAO_MAX = 300;

export const AGENDA_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
export const AGENDA_COD_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,29}$/;
export const AGENDA_HORA_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const AGENDA_DIAS: { id: number; label: string; short: string }[] = [
  { id: 1, label: 'Segunda-feira', short: 'Seg' },
  { id: 2, label: 'Terça-feira', short: 'Ter' },
  { id: 3, label: 'Quarta-feira', short: 'Qua' },
  { id: 4, label: 'Quinta-feira', short: 'Qui' },
  { id: 5, label: 'Sexta-feira', short: 'Sex' },
];

export const AGENDA_TIPOS: TipoBlocoAgenda[] = ['disciplina', 'bolsa'];

/** Converte HH:MM em minutos desde 00:00; null se inválido. */
export function parseHora(value: string): number | null {
  const match = AGENDA_HORA_PATTERN.exec(String(value ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatHora(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/** Horário permitido: HH:MM entre 07:30 e 22:30, em passos de 30 minutos. */
export function isHoraValida(value: string): boolean {
  const minutes = parseHora(value);
  return (
    minutes !== null &&
    minutes >= AGENDA_START_MIN &&
    minutes <= AGENDA_END_MIN &&
    (minutes - AGENDA_START_MIN) % AGENDA_SLOT_MIN === 0
  );
}

export function horaToSlot(value: string): number {
  const minutes = parseHora(value);
  if (minutes === null) return -1;
  const offset = minutes - AGENDA_START_MIN;
  if (offset < 0 || offset > AGENDA_END_MIN - AGENDA_START_MIN) return -1;
  if (offset % AGENDA_SLOT_MIN !== 0) return -1;
  return offset / AGENDA_SLOT_MIN;
}

export function slotToHora(slot: number): string {
  return formatHora(AGENDA_START_MIN + slot * AGENDA_SLOT_MIN);
}

/** 07:30, 08:00, ..., 22:30 (limites de início e fim). */
export const AGENDA_HORAS: string[] = Array.from({ length: AGENDA_SLOTS + 1 }, (_, index) =>
  slotToHora(index),
);
export const AGENDA_HORAS_INICIO = AGENDA_HORAS.slice(0, -1);
export const AGENDA_HORAS_FIM = AGENDA_HORAS.slice(1);

export interface BlocoAgendaInput {
  tipo: TipoBlocoAgenda;
  dia: number;
  inicio: string;
  fim: string;
  nome: string;
  cod?: string;
  responsavel?: string;
  local?: string;
  observacao?: string;
}

export type BlocoAgendaField =
  | 'tipo'
  | 'dia'
  | 'inicio'
  | 'fim'
  | 'nome'
  | 'cod'
  | 'responsavel'
  | 'local'
  | 'observacao'
  | 'geral';
export type BlocoAgendaErrors = Partial<Record<BlocoAgendaField, string>>;

export interface HorarioAgendaInput {
  inicio: string;
  fim: string;
}

export interface HorarioErrors {
  inicio?: string;
  fim?: string;
}

export interface DiasHorariosErrors {
  dias?: string;
  horarios?: string;
  porHorario: Record<number, HorarioErrors>;
}

const HORA_INVALIDA_MSG = 'Horário inválido. Use entre 07:30 e 22:30, em passos de 30 minutos.';

function validarHorario(inicio: string, fim: string): HorarioErrors {
  const errors: HorarioErrors = {};
  const inicioOk = isHoraValida(inicio);
  const fimOk = isHoraValida(fim);
  if (!inicioOk) errors.inicio = HORA_INVALIDA_MSG;
  if (!fimOk) errors.fim = HORA_INVALIDA_MSG;
  if (inicioOk && fimOk && parseHora(fim)! <= parseHora(inicio)!) {
    errors.fim = 'O horário de fim deve ser posterior ao de início.';
  }
  return errors;
}

/**
 * Valida a seleção múltipla de dias e horários usada ao adicionar blocos.
 * Os erros de cada intervalo ficam em `porHorario`, indexados pela posição na lista.
 */
export function validarDiasEHorarios(
  dias: number[],
  horarios: HorarioAgendaInput[],
): DiasHorariosErrors {
  const errors: DiasHorariosErrors = { porHorario: {} };
  if (!dias.length) {
    errors.dias = 'Selecione ao menos um dia entre segunda e sexta.';
  } else if (dias.some((dia) => !Number.isInteger(dia) || dia < 1 || dia > 5)) {
    errors.dias = 'Escolha dias entre segunda e sexta.';
  }
  if (!horarios.length) {
    errors.horarios = 'Adicione ao menos um horário.';
  } else {
    horarios.forEach((horario, index) => {
      const rowErrors = validarHorario(
        String(horario.inicio ?? ''),
        String(horario.fim ?? ''),
      );
      if (Object.keys(rowErrors).length) errors.porHorario[index] = rowErrors;
    });
  }
  return errors;
}

export function validarBloco(input: BlocoAgendaInput): BlocoAgendaErrors {
  const errors: BlocoAgendaErrors = {};
  if (input.tipo !== 'disciplina' && input.tipo !== 'bolsa') {
    errors.tipo = 'Escolha disciplina ou bolsa.';
  }
  if (!Number.isInteger(input.dia) || input.dia < 1 || input.dia > 5) {
    errors.dia = 'Escolha um dia entre segunda e sexta.';
  }

  const horarioErrors = validarHorario(input.inicio, input.fim);
  if (horarioErrors.inicio) errors.inicio = horarioErrors.inicio;
  if (horarioErrors.fim) errors.fim = horarioErrors.fim;

  const nome = String(input.nome ?? '').trim();
  if (!nome) errors.nome = 'Informe um nome para o bloco.';
  else if (nome.length < 2) errors.nome = 'O nome deve ter ao menos 2 caracteres.';
  else if (nome.length > AGENDA_NOME_MAX) {
    errors.nome = `O nome deve ter no máximo ${AGENDA_NOME_MAX} caracteres.`;
  }

  if (input.tipo === 'disciplina') {
    const cod = String(input.cod ?? '').trim().toUpperCase();
    if (cod && !AGENDA_COD_PATTERN.test(cod)) {
      errors.cod = 'Código inválido. Use letras, números, _ ou - (2 a 30 caracteres).';
    }
  }

  if (String(input.responsavel ?? '').trim().length > AGENDA_RESPONSAVEL_MAX) {
    errors.responsavel = `O responsável deve ter no máximo ${AGENDA_RESPONSAVEL_MAX} caracteres.`;
  }
  if (String(input.local ?? '').trim().length > AGENDA_LOCAL_MAX) {
    errors.local = `O local deve ter no máximo ${AGENDA_LOCAL_MAX} caracteres.`;
  }
  if (String(input.observacao ?? '').trim().length > AGENDA_OBSERVACAO_MAX) {
    errors.observacao = `A observação deve ter no máximo ${AGENDA_OBSERVACAO_MAX} caracteres.`;
  }
  return errors;
}

export function normalizarBloco(input: BlocoAgendaInput, id: string): BlocoAgenda {
  const bloco: BlocoAgenda = {
    id,
    tipo: input.tipo,
    dia: input.dia,
    inicio: input.inicio.trim(),
    fim: input.fim.trim(),
    nome: input.nome.trim(),
  };
  if (input.tipo === 'disciplina') {
    const cod = String(input.cod ?? '').trim().toUpperCase();
    if (cod) bloco.cod = cod;
  }
  const responsavel = String(input.responsavel ?? '').trim();
  const local = String(input.local ?? '').trim();
  const observacao = String(input.observacao ?? '').trim();
  if (responsavel) bloco.responsavel = responsavel;
  if (local) bloco.local = local;
  if (observacao) bloco.observacao = observacao;
  return bloco;
}

export interface DiaHorarioCombinado {
  dia: number;
  inicio: string;
  fim: string;
}

export function chaveDiaHorario(combinacao: DiaHorarioCombinado): string {
  return `${combinacao.dia}|${combinacao.inicio}|${combinacao.fim}`;
}

function minutosOuInfinito(hora: string): number {
  return parseHora(hora) ?? Number.POSITIVE_INFINITY;
}

/**
 * Combina vários dias com vários horários (produto cartesiano dia × horário).
 * Dias inválidos e repetidos são ignorados; horários idênticos são deduplicados.
 * O resultado sai em ordem de dia e, dentro do dia, de horário.
 */
export function combinarDiasHorarios(
  dias: number[],
  horarios: HorarioAgendaInput[],
): DiaHorarioCombinado[] {
  const diasValidos = [...new Set(dias)]
    .filter((dia) => Number.isInteger(dia) && dia >= 1 && dia <= 5)
    .sort((a, b) => a - b);

  const horariosUnicos: HorarioAgendaInput[] = [];
  const vistos = new Set<string>();
  const ordenados = horarios
    .map((horario) => ({
      inicio: String(horario.inicio ?? '').trim(),
      fim: String(horario.fim ?? '').trim(),
    }))
    .sort(
      (a, b) =>
        minutosOuInfinito(a.inicio) - minutosOuInfinito(b.inicio) ||
        minutosOuInfinito(a.fim) - minutosOuInfinito(b.fim),
    );
  for (const horario of ordenados) {
    const chave = `${horario.inicio}|${horario.fim}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    horariosUnicos.push(horario);
  }

  const combinacoes: DiaHorarioCombinado[] = [];
  for (const dia of diasValidos) {
    for (const horario of horariosUnicos) {
      combinacoes.push({ dia, inicio: horario.inicio, fim: horario.fim });
    }
  }
  return combinacoes;
}

export type BlocoAgendaComumInput = Omit<BlocoAgendaInput, 'dia' | 'inicio' | 'fim'>;

/** Cria um bloco normalizado por combinação dia × horário, cada um com id próprio. */
export function montarBlocosAgenda(
  input: BlocoAgendaComumInput,
  combinacoes: DiaHorarioCombinado[],
  makeId: () => string = makeBlocoId,
): BlocoAgenda[] {
  return combinacoes.map(({ dia, inicio, fim }) =>
    normalizarBloco({ ...input, dia, inicio, fim }, makeId()),
  );
}

export function makeBlocoId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `bl-${cryptoObj.randomUUID()}`;
  }
  return `bl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Sugere um fim de 1h para um início (limitado a 22:30). */
export function sugerirFim(inicio: string, duracaoSlots = 2): string {
  const start = horaToSlot(inicio);
  if (start < 0) return slotToHora(1);
  const maxStart = AGENDA_SLOTS - 1;
  const safeStart = Math.min(start, maxStart);
  const end = Math.min(AGENDA_SLOTS, safeStart + duracaoSlots);
  return slotToHora(end);
}

export function duracaoMinutos(bloco: BlocoAgenda): number {
  const inicio = parseHora(bloco.inicio);
  const fim = parseHora(bloco.fim);
  if (inicio === null || fim === null || fim <= inicio) return 0;
  return fim - inicio;
}

export function conflita(a: BlocoAgenda, b: BlocoAgenda): boolean {
  if (a.id === b.id || a.dia !== b.dia) return false;
  const aIni = parseHora(a.inicio);
  const aFim = parseHora(a.fim);
  const bIni = parseHora(b.inicio);
  const bFim = parseHora(b.fim);
  if (aIni === null || aFim === null || bIni === null || bFim === null) return false;
  return aIni < bFim && aFim > bIni;
}

export function conflitosDoBloco(agenda: BlocoAgenda[], bloco: BlocoAgenda): BlocoAgenda[] {
  return agenda.filter((other) => conflita(bloco, other));
}

export function paresConflitantes(agenda: BlocoAgenda[]): [BlocoAgenda, BlocoAgenda][] {
  const pairs: [BlocoAgenda, BlocoAgenda][] = [];
  for (let i = 0; i < agenda.length; i += 1) {
    for (let j = i + 1; j < agenda.length; j += 1) {
      if (conflita(agenda[i], agenda[j])) pairs.push([agenda[i], agenda[j]]);
    }
  }
  return pairs;
}

export interface BlocoPosicionado {
  bloco: BlocoAgenda;
  startSlot: number;
  endSlot: number;
  lane: number;
  lanes: number;
}

/**
 * Distribui em faixas laterais os blocos de um dia que se sobrepõem.
 * Blocos encostados (um termina quando o outro começa) não conflitam e
 * reiniciam o grupo de faixas.
 */
export function posicionarBlocosDia(blocos: BlocoAgenda[]): BlocoPosicionado[] {
  const validos = blocos
    .map((bloco) => {
      const startSlot = horaToSlot(bloco.inicio);
      const endSlot = horaToSlot(bloco.fim);
      if (startSlot < 0 || endSlot <= startSlot) return null;
      return { bloco, startSlot, endSlot };
    })
    .filter((item): item is { bloco: BlocoAgenda; startSlot: number; endSlot: number } => !!item)
    .sort(
      (a, b) =>
        a.startSlot - b.startSlot ||
        b.endSlot - a.endSlot ||
        a.bloco.id.localeCompare(b.bloco.id),
    );

  const result: BlocoPosicionado[] = [];
  let cluster: BlocoPosicionado[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const finalizar = () => {
    const lanes = Math.max(1, laneEnds.length);
    for (const item of cluster) item.lanes = lanes;
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const item of validos) {
    if (cluster.length && item.startSlot >= clusterEnd) finalizar();
    clusterEnd = Math.max(clusterEnd, item.endSlot);
    let lane = laneEnds.findIndex((end) => end <= item.startSlot);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(item.endSlot);
    } else {
      laneEnds[lane] = item.endSlot;
    }
    const positioned: BlocoPosicionado = { ...item, lane, lanes: 1 };
    cluster.push(positioned);
    result.push(positioned);
  }
  if (cluster.length) {
    const lanes = Math.max(1, laneEnds.length);
    for (const item of cluster) item.lanes = lanes;
  }
  return result;
}

export function setBlocoInState(state: AppState, bloco: BlocoAgenda): AppState {
  if (!AGENDA_ID_PATTERN.test(bloco.id)) return state;
  if (Object.keys(validarBloco(bloco)).length) return state;
  const current = state.agendaSemanal ?? [];
  const exists = current.some((item) => item.id === bloco.id);
  if (!exists && current.length >= MAX_AGENDA_BLOCOS) return state;
  const clean = normalizarBloco(bloco, bloco.id);
  const next = exists
    ? current.map((item) => (item.id === bloco.id ? clean : item))
    : [...current, clean];
  if (JSON.stringify(next) === JSON.stringify(current)) return state;
  const mutable = mutableFromState(state);
  mutable.agendaSemanal = next;
  return applyMutable(state, mutable);
}

/**
 * Adiciona vários blocos de uma vez (inserção múltipla da agenda).
 * Blocos inválidos ou com id repetido são ignorados; se o lote inteiro ultrapassar
 * o limite de blocos, nada é adicionado.
 */
export function addBlocosInState(state: AppState, blocos: BlocoAgenda[]): AppState {
  const current = state.agendaSemanal ?? [];
  const ids = new Set(current.map((item) => item.id));
  const novos: BlocoAgenda[] = [];
  for (const bloco of blocos) {
    if (!bloco || !AGENDA_ID_PATTERN.test(bloco.id) || ids.has(bloco.id)) continue;
    if (Object.keys(validarBloco(bloco)).length) continue;
    ids.add(bloco.id);
    novos.push(normalizarBloco(bloco, bloco.id));
  }
  if (!novos.length) return state;
  if (current.length + novos.length > MAX_AGENDA_BLOCOS) return state;
  const mutable = mutableFromState(state);
  mutable.agendaSemanal = [...current, ...novos];
  return applyMutable(state, mutable);
}

export function removeBlocoInState(state: AppState, id: string): AppState {
  const current = state.agendaSemanal ?? [];
  if (!current.some((item) => item.id === id)) return state;
  const mutable = mutableFromState(state);
  mutable.agendaSemanal = current.filter((item) => item.id !== id);
  return applyMutable(state, mutable);
}

/** Texto de descrição/tooltip de um bloco na agenda semanal. */
export function descreverBlocoAgenda(bloco: BlocoAgenda, conflito = false): string {
  const dia = AGENDA_DIAS.find((item) => item.id === bloco.dia)?.label ?? '';
  const lines = [
    `${bloco.tipo === 'disciplina' ? 'Disciplina' : 'Bolsa'}: ${bloco.nome}`,
    `${dia}, ${bloco.inicio}–${bloco.fim}`,
  ];
  if (bloco.cod) lines.push(`Código: ${bloco.cod}`);
  if (bloco.responsavel) lines.push(`Responsável: ${bloco.responsavel}`);
  if (bloco.local) lines.push(`Local: ${bloco.local}`);
  if (bloco.observacao) lines.push(`Observação: ${bloco.observacao}`);
  if (conflito) lines.push('Conflito de horário com outro bloco');
  lines.push('Clique para editar.');
  return lines.join('\n');
}

export interface ResumoAgenda {
  disciplinas: number; // disciplinas distintas (não o número de blocos)
  bolsas: number; // bolsas distintas (não o número de blocos)
  blocosDisciplina: number;
  blocosBolsa: number;
  totalBlocos: number;
  totalMinutos: number;
}

function normalizarChaveNome(nome: string): string {
  return String(nome ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Identidade lógica de um bloco para contagem: código da disciplina (se houver)
 * ou nome normalizado (sem diferenciar maiúsculas, acentos ou espaços extras).
 * Assim, vários encontros da mesma disciplina na semana contam uma vez só.
 */
export function chaveBlocoAgenda(bloco: Pick<BlocoAgenda, 'tipo' | 'cod' | 'nome'>): string {
  if (bloco.tipo === 'disciplina' && bloco.cod) {
    return `cod:${String(bloco.cod).trim().toUpperCase()}`;
  }
  return `nome:${normalizarChaveNome(bloco.nome)}`;
}

/**
 * Resumo da agenda: disciplinas e bolsas são contadas por identidade lógica,
 * mesmo com vários encontros na semana. A carga horária soma todos os blocos.
 */
export function resumoAgenda(agenda: BlocoAgenda[]): ResumoAgenda {
  const disciplinas = new Set<string>();
  const bolsas = new Set<string>();
  let blocosDisciplina = 0;
  let blocosBolsa = 0;
  let totalMinutos = 0;
  for (const bloco of agenda) {
    const chave = chaveBlocoAgenda(bloco);
    if (bloco.tipo === 'disciplina') {
      disciplinas.add(chave);
      blocosDisciplina += 1;
    } else {
      bolsas.add(chave);
      blocosBolsa += 1;
    }
    totalMinutos += duracaoMinutos(bloco);
  }
  return {
    disciplinas: disciplinas.size,
    bolsas: bolsas.size,
    blocosDisciplina,
    blocosBolsa,
    totalBlocos: agenda.length,
    totalMinutos,
  };
}
