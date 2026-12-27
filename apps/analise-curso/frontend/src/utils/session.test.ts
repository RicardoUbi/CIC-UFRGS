import { describe, expect, it } from 'vitest';
import {
  EXPIRES_KEY,
  TOKEN_KEY,
  forgetSession,
  persistSession,
  readStoredSession,
  type SessionStorageLike,
} from './session';

function memoryStorage(initial: Record<string, string> = {}): SessionStorageLike & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

describe('session storage', () => {
  it('returns empty session when nothing is stored', () => {
    expect(readStoredSession(memoryStorage())).toEqual({ token: null, expiresAt: null });
  });

  it('reads a valid stored token and expiry', () => {
    const expiresAt = Date.now() + 60_000;
    const storage = memoryStorage({ [TOKEN_KEY]: 'tok', [EXPIRES_KEY]: String(expiresAt) });
    expect(readStoredSession(storage)).toEqual({ token: 'tok', expiresAt });
  });

  it('discards expired sessions from storage', () => {
    const storage = memoryStorage({
      [TOKEN_KEY]: 'tok',
      [EXPIRES_KEY]: String(Date.now() - 1),
    });
    expect(readStoredSession(storage)).toEqual({ token: null, expiresAt: null });
    expect(storage.data).toEqual({});
  });

  it('keeps token when expiry is missing or invalid', () => {
    expect(readStoredSession(memoryStorage({ [TOKEN_KEY]: 'tok' }))).toEqual({
      token: 'tok',
      expiresAt: null,
    });
    expect(
      readStoredSession(memoryStorage({ [TOKEN_KEY]: 'tok', [EXPIRES_KEY]: 'not-a-number' })),
    ).toEqual({ token: 'tok', expiresAt: null });
  });

  it('persists and forgets the session', () => {
    const storage = memoryStorage();
    const expiresAt = Date.now() + 120_000;
    persistSession('new-token', expiresAt, storage);
    expect(storage.data).toEqual({ [TOKEN_KEY]: 'new-token', [EXPIRES_KEY]: String(expiresAt) });
    forgetSession(storage);
    expect(storage.data).toEqual({});
  });

  it('tolerates unavailable or throwing storage', () => {
    expect(readStoredSession(null)).toEqual({ token: null, expiresAt: null });
    expect(() => persistSession('tok', Date.now() + 1000, null)).not.toThrow();
    expect(() => forgetSession(null)).not.toThrow();
    const broken: SessionStorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readStoredSession(broken)).toEqual({ token: null, expiresAt: null });
    expect(() => persistSession('tok', 123, broken)).not.toThrow();
    expect(() => forgetSession(broken)).not.toThrow();
  });
});
