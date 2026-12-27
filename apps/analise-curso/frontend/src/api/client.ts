import type {
  BackupMeta,
  LoginResult,
  MutableState,
  PullResult,
  SyncResult,
} from './types';

export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() || 'http://localhost:8787/exec';

const CLIENT_ID_KEY = 'analise-curriculo.clientId';

export class ApiError extends Error {
  code: string;
  data?: unknown;

  constructor(code: string, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.data = data;
  }
}

export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'AUTH_REQUIRED' || error.code === 'TOKEN_EXPIRED');
}

export function isPasswordNotSetError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'PASSWORD_NOT_SET';
}

export function isPasswordAlreadySetError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'PASSWORD_ALREADY_SET';
}

export function isConflictError(error: unknown): error is ApiError & { data: PullResult } {
  return error instanceof ApiError && error.code === 'CONFLICT' && !!error.data;
}

export function isPullResult(value: unknown): value is PullResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<PullResult>;
  return (
    typeof candidate.mutableHash === 'string' &&
    typeof candidate.hash === 'string' &&
    typeof candidate.revision === 'number' &&
    !!candidate.state &&
    typeof candidate.state === 'object' &&
    !!candidate.state.perfil &&
    Array.isArray(candidate.state.historico)
  );
}

export function getClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return 'client-anon';
  }
}

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code?: string; message?: string }; data?: unknown };

async function call<T>(
  action: string,
  payload: Record<string, unknown> = {},
  token?: string | null,
): Promise<T> {
  const body: Record<string, unknown> = { action, ...payload };
  if (token) body.token = token;

  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
  }

  const text = await response.text();
  let envelope: Envelope<T>;
  try {
    envelope = JSON.parse(text) as Envelope<T>;
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      `Resposta inesperada do servidor (HTTP ${response.status}).`,
    );
  }

  if (!envelope || typeof envelope !== 'object' || typeof envelope.ok !== 'boolean') {
    throw new ApiError('INVALID_RESPONSE', 'Resposta inválida do servidor.');
  }
  if (!envelope.ok) {
    throw new ApiError(
      envelope.error?.code || 'INTERNAL_ERROR',
      envelope.error?.message || 'Erro desconhecido no servidor.',
      envelope.data,
    );
  }
  return envelope.data;
}

export interface SyncOptions {
  baseHash?: string;
  baseRevision?: number;
  force?: boolean;
  snapshot?: 'auto' | 'manual';
}

export const api = {
  login(cartao: string, password: string): Promise<LoginResult> {
    return call<LoginResult>('login', { cartao, password, clientId: getClientId() });
  },

  setup(cartao: string, password: string): Promise<LoginResult> {
    return call<LoginResult>('setup', { cartao, password, clientId: getClientId() });
  },

  async logout(token: string | null): Promise<void> {
    if (!token) return;
    try {
      await call('logout', {}, token);
    } catch {
      // Logout local não deve falhar por causa do servidor.
    }
  },

  pull(token: string): Promise<PullResult> {
    return call<PullResult>('pull', {}, token);
  },

  sync(token: string, state: MutableState, options: SyncOptions = {}): Promise<SyncResult> {
    const payload: Record<string, unknown> = { state };
    if (options.baseHash !== undefined) payload.baseHash = options.baseHash;
    if (options.baseRevision !== undefined) payload.baseRevision = options.baseRevision;
    if (options.force) payload.force = true;
    if (options.snapshot === 'manual') payload.snapshot = 'manual';
    return call<SyncResult>('sync', payload, token);
  },

  async backups(token: string): Promise<BackupMeta[]> {
    const result = await call<{ backups: BackupMeta[] }>('backups', {}, token);
    return Array.isArray(result?.backups) ? result.backups : [];
  },

  restore(token: string, id: string): Promise<PullResult> {
    return call<PullResult>('restore', { id }, token);
  },
};
