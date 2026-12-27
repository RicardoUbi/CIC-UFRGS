export const TOKEN_KEY = 'analise-curriculo.token';
export const EXPIRES_KEY = 'analise-curriculo.tokenExpiresAt';

export interface StoredSession {
  token: string | null;
  expiresAt: number | null;
}

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function getSessionStorage(): SessionStorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function readStoredSession(storage = getSessionStorage()): StoredSession {
  if (!storage) return { token: null, expiresAt: null };
  try {
    const token = storage.getItem(TOKEN_KEY);
    if (!token) return { token: null, expiresAt: null };
    const raw = storage.getItem(EXPIRES_KEY);
    const expiresAt = raw ? Number(raw) : null;
    const validExpiry = expiresAt !== null && Number.isFinite(expiresAt);
    if (validExpiry && Date.now() >= (expiresAt as number)) {
      storage.removeItem(TOKEN_KEY);
      storage.removeItem(EXPIRES_KEY);
      return { token: null, expiresAt: null };
    }
    return { token, expiresAt: validExpiry ? expiresAt : null };
  } catch {
    return { token: null, expiresAt: null };
  }
}

export function persistSession(
  token: string,
  expiresAt: number,
  storage = getSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(TOKEN_KEY, token);
    storage.setItem(EXPIRES_KEY, String(expiresAt));
  } catch {
    // sessionStorage indisponível: mantém a sessão apenas em memória.
  }
}

export function forgetSession(storage = getSessionStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(TOKEN_KEY);
    storage.removeItem(EXPIRES_KEY);
  } catch {
    // ignora
  }
}
