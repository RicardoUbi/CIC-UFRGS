export type Status = 'aprovada' | 'matriculada' | 'reprovada' | 'liberada';
export type Conceito = 'A' | 'B' | 'C' | 'D' | 'FF' | '-';
export type SemPer = 1 | 2;

export interface Semestre {
  ano: number;
  per: SemPer;
}

export type SnapshotOrigin = 'auto' | 'manual' | 'pre-restore';

export interface Professor {
  nome: string;
  nota: number;
  comentario: string;
}

export interface GuiaEntry {
  nome: string;
  professores: Professor[];
  estrelas: number | null;
}

export interface CredMin {
  obrig?: number;
  elet?: number;
}

export interface Disciplina {
  nome: string;
  cred: number;
  sem: number | null;
  prereq: string[];
  tipo: 'obrig' | 'eletiva';
  credMin?: CredMin;
  marco?: boolean;
}

export interface HistoricoEntry {
  cod: string;
  nome: string;
  cred: number;
  sem: string;
  conceito: Conceito;
  status: Status;
}

/** Disciplina fixada para o próximo semestre (relativa ao semestre atual do perfil). */
export interface PreferenciaProximoSemestre {
  cod: string;
  professor?: string;
}

export type TipoBlocoAgenda = 'disciplina' | 'bolsa';

/**
 * Bloco da agenda semanal (segunda a sexta, 07:30–22:30, passos de 30 min).
 * `dia` vai de 1 (segunda) a 5 (sexta). `inicio`/`fim` usam HH:MM.
 * `cod` é opcional e existe apenas em blocos de disciplina.
 */
export interface BlocoAgenda {
  id: string;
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

export interface Perfil {
  id: string;
  nome: string;
  cursoId: string;
  semestreAtual: Semestre;
  creditosPorSemestre: number;
}

export interface Curso {
  id: string;
  nome: string;
  universidade: string;
  totais: { obrig: number; elet: number; compl: number };
}

export interface AppState {
  perfil: Perfil;
  curso: Curso;
  curriculo: Record<string, Disciplina>;
  eletivas: Record<string, Disciplina>;
  guia: Record<string, GuiaEntry>;
  historico: HistoricoEntry[];
  preferenciasProximoSemestre: PreferenciaProximoSemestre[];
  agendaSemanal: BlocoAgenda[];
}

export interface PullResult {
  state: AppState;
  revision: number;
  hash: string;
  mutableHash: string;
  updatedAt: number | null;
  lastBackupAt: number | null;
}

export interface MutableState {
  perfil: {
    nome: string;
    semestreAtual: Semestre;
    creditosPorSemestre: number;
  };
  historico: HistoricoEntry[];
  preferenciasProximoSemestre: PreferenciaProximoSemestre[];
  agendaSemanal: BlocoAgenda[];
}

export interface BackupMeta {
  id: string;
  criadoEm: number;
  origem: SnapshotOrigin;
  revision: number;
  estadoHash: string;
  totalPartes: number;
}

export interface SyncResult extends PullResult {
  backup: { id: string; criadoEm: number; origem: SnapshotOrigin } | null;
}

export interface LoginResult {
  token: string;
  expiresAt: number;
}
