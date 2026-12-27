import { useEffect, useRef, useState } from 'react';
import {
  api,
  ApiError,
  isAuthError,
  isConflictError,
  isPullResult,
} from '../api/client';
import type { AppState, BackupMeta, LoginResult, MutableState, PullResult } from '../api/types';
import { mutableFromState } from '../domain/history';
import {
  forgetSession,
  persistSession,
  readStoredSession,
  type StoredSession,
} from '../utils/session';

export const AUTO_SYNC_MS = 5 * 60 * 1000;
export const NOTICE_MS = 6000;
const AUTH_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente para continuar.';

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Não foi possível concluir a operação. Tente novamente.';
}

export interface ConflictState {
  server: PullResult;
  local: AppState;
  manual: boolean;
}

export interface Notice {
  type: 'ok' | 'info' | 'error';
  message: string;
}

interface PushOptions {
  baseHash?: string | null;
  baseRevision?: number;
  manual: boolean;
  force: boolean;
}

export function useCurriculumSync() {
  const [initial] = useState<StoredSession>(readStoredSession);

  const [token, setToken] = useState<string | null>(initial.token);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number | null>(initial.expiresAt);
  const [state, setState] = useState<AppState | null>(null);
  const [revision, setRevision] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState<boolean>(() => !!initial.token);
  const [authRequired, setAuthRequired] = useState<boolean>(() => !initial.token);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(initial.token);
  const stateRef = useRef<AppState | null>(null);
  const dirtyRef = useRef(false);
  const baseHashRef = useRef<string | null>(null);
  const syncingRef = useRef(false);
  const conflictRef = useRef<ConflictState | null>(null);
  const manualPendingRef = useRef(false);
  const reconcileSeqRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  function showNotice(next: Notice): void {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice(next);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, NOTICE_MS);
  }

  function applyPull(pull: PullResult): void {
    stateRef.current = pull.state;
    setState(pull.state);
    baseHashRef.current = pull.mutableHash;
    setRevision(pull.revision);
    setUpdatedAt(pull.updatedAt);
    setLastBackupAt(pull.lastBackupAt);
    dirtyRef.current = false;
    setDirty(false);
    setLastSyncAt(Date.now());
    setErrorMessage(null);
  }

  function handleAuthRequired(message: string): void {
    tokenRef.current = null;
    setToken(null);
    setTokenExpiresAt(null);
    forgetSession();
    reconcileSeqRef.current += 1;
    setAuthMessage(message);
    setAuthRequired(true);
    setLoading(false);
    setSyncing(false);
    syncingRef.current = false;
  }

  async function pushCurrent(t: string, options: PushOptions): Promise<boolean> {
    const current = stateRef.current;
    if (!current || syncingRef.current) return false;

    syncingRef.current = true;
    setSyncing(true);
    setErrorMessage(null);
    if (options.manual) manualPendingRef.current = true;

    const requestState = current;
    const payload: MutableState = mutableFromState(current);
    const baseHash =
      options.baseHash !== undefined ? options.baseHash : baseHashRef.current;

    try {
      const result = await api.sync(t, payload, {
        baseHash: baseHash ?? undefined,
        baseRevision: options.baseRevision,
        force: options.force,
        snapshot: options.manual ? 'manual' : 'auto',
      });
      if (tokenRef.current !== t) return false;

      baseHashRef.current = result.mutableHash;
      setRevision(result.revision);
      setUpdatedAt(result.updatedAt);
      setLastBackupAt(result.lastBackupAt);
      setLastSyncAt(Date.now());
      manualPendingRef.current = false;

      if (stateRef.current === requestState) {
        stateRef.current = result.state;
        setState(result.state);
        dirtyRef.current = false;
        setDirty(false);
      }
      if (options.manual) {
        showNotice({ type: 'ok', message: 'Backup manual criado com sucesso.' });
      }
      return true;
    } catch (error) {
      if (isAuthError(error)) {
        if (options.manual) manualPendingRef.current = true;
        handleAuthRequired(AUTH_EXPIRED_MESSAGE);
        return false;
      }
      if (isConflictError(error) && isPullResult(error.data)) {
        const local = stateRef.current ?? requestState;
        const next: ConflictState = {
          server: error.data,
          local,
          manual: options.manual || manualPendingRef.current,
        };
        conflictRef.current = next;
        setConflict(next);
        manualPendingRef.current = next.manual;
        return false;
      }
      if (options.manual) manualPendingRef.current = true;
      setErrorMessage(describeError(error));
      return false;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  async function syncNow(manual: boolean): Promise<boolean> {
    const t = tokenRef.current;
    if (!t || !stateRef.current || syncingRef.current || conflictRef.current) return false;
    if (manual) manualPendingRef.current = true;
    return pushCurrent(t, { manual, force: false });
  }

  async function pullNow(silent: boolean): Promise<void> {
    const t = tokenRef.current;
    if (!t || syncingRef.current || conflictRef.current || dirtyRef.current) return;

    syncingRef.current = true;
    setSyncing(true);
    const observed = stateRef.current;
    try {
      const fresh = await api.pull(t);
      if (tokenRef.current !== t) return;
      if (stateRef.current === observed && !dirtyRef.current) {
        applyPull(fresh);
      }
    } catch (error) {
      if (isAuthError(error)) {
        handleAuthRequired(AUTH_EXPIRED_MESSAGE);
      } else if (!silent) {
        setErrorMessage(describeError(error));
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  async function reconcile(t: string): Promise<void> {
    const seq = reconcileSeqRef.current + 1;
    reconcileSeqRef.current = seq;

    try {
      const fresh = await api.pull(t);
      if (seq !== reconcileSeqRef.current || tokenRef.current !== t) return;

      const local = stateRef.current;
      const hasPending = !!local && (dirtyRef.current || conflictRef.current !== null);

      if (hasPending && local) {
        if (fresh.state.perfil.id !== local.perfil.id) {
          // Outro perfil entrou: edições locais pendentes do perfil anterior são descartadas.
          conflictRef.current = null;
          setConflict(null);
          manualPendingRef.current = false;
          applyPull(fresh);
        } else if (conflictRef.current) {
          const next: ConflictState = {
            server: fresh,
            local,
            manual: conflictRef.current.manual || manualPendingRef.current,
          };
          conflictRef.current = next;
          setConflict(next);
        } else if (fresh.mutableHash === baseHashRef.current) {
          // Servidor inalterado desde a última base: envia as alterações locais.
          await pushCurrent(t, {
            baseHash: fresh.mutableHash,
            baseRevision: fresh.revision,
            manual: manualPendingRef.current,
            force: false,
          });
        } else {
          const next: ConflictState = {
            server: fresh,
            local,
            manual: manualPendingRef.current,
          };
          conflictRef.current = next;
          setConflict(next);
        }
      } else {
        applyPull(fresh);
      }

      setAuthRequired(false);
      setAuthMessage(null);
    } catch (error) {
      if (seq !== reconcileSeqRef.current) return;
      if (isAuthError(error)) {
        handleAuthRequired(AUTH_EXPIRED_MESSAGE);
      } else {
        setErrorMessage(describeError(error));
      }
    } finally {
      if (seq === reconcileSeqRef.current) setLoading(false);
    }
  }

  function applyAuthResult(result: LoginResult): void {
    persistSession(result.token, result.expiresAt);
    tokenRef.current = result.token;
    setToken(result.token);
    setTokenExpiresAt(result.expiresAt);
    setAuthMessage(null);
    setAuthRequired(false);
    setErrorMessage(null);
    setLoading(true);
    // O efeito de token dispara reconcile(result.token).
  }

  async function login(cartao: string, password: string): Promise<void> {
    applyAuthResult(await api.login(cartao, password));
  }

  async function setup(cartao: string, password: string): Promise<void> {
    applyAuthResult(await api.setup(cartao, password));
  }

  async function logout(): Promise<void> {
    const currentToken = tokenRef.current;
    reconcileSeqRef.current += 1;
    tokenRef.current = null;
    forgetSession();
    conflictRef.current = null;
    setConflict(null);
    manualPendingRef.current = false;
    stateRef.current = null;
    setState(null);
    baseHashRef.current = null;
    dirtyRef.current = false;
    setDirty(false);
    setRevision(0);
    setUpdatedAt(null);
    setLastBackupAt(null);
    setLastSyncAt(null);
    setErrorMessage(null);
    setNotice(null);
    setToken(null);
    setTokenExpiresAt(null);
    setSyncing(false);
    syncingRef.current = false;
    setLoading(false);
    setAuthRequired(true);
    setAuthMessage(null);
    await api.logout(currentToken);
  }

  function mutate(updater: (previous: AppState) => AppState): void {
    const previous = stateRef.current;
    if (!previous) return;
    const next = updater(previous);
    if (next === previous) return;
    stateRef.current = next;
    setState(next);
    if (!dirtyRef.current) {
      dirtyRef.current = true;
      setDirty(true);
    }
    setNotice(null);
  }

  function useServerData(): void {
    const current = conflictRef.current;
    if (!current) return;
    conflictRef.current = null;
    setConflict(null);
    manualPendingRef.current = false;
    applyPull(current.server);
    showNotice({ type: 'ok', message: 'Dados do servidor aplicados.' });
  }

  async function overwriteWithLocal(): Promise<void> {
    const current = conflictRef.current;
    const t = tokenRef.current;
    if (!current || !t) return;
    const ok = await pushCurrent(t, {
      baseHash: current.server.mutableHash,
      baseRevision: current.server.revision,
      manual: current.manual,
      force: true,
    });
    if (ok) {
      conflictRef.current = null;
      setConflict(null);
      if (!current.manual) {
        showNotice({ type: 'ok', message: 'Seus dados foram salvos.' });
      }
    }
  }

  async function fetchBackups(): Promise<BackupMeta[]> {
    const t = tokenRef.current;
    if (!t) throw new ApiError('AUTH_REQUIRED', 'Sessão expirada.');
    try {
      return await api.backups(t);
    } catch (error) {
      if (isAuthError(error)) {
        handleAuthRequired('Sua sessão expirou. Entre novamente para ver os backups.');
      }
      throw error;
    }
  }

  async function restoreBackup(id: string): Promise<void> {
    const t = tokenRef.current;
    if (!t) {
      handleAuthRequired('Sua sessão expirou. Entre novamente para restaurar.');
      throw new ApiError('AUTH_REQUIRED', 'Sessão expirada.');
    }
    setRestoringId(id);
    setErrorMessage(null);
    try {
      const result = await api.restore(t, id);
      conflictRef.current = null;
      setConflict(null);
      manualPendingRef.current = false;
      applyPull(result);
      showNotice({ type: 'ok', message: 'Backup restaurado com sucesso.' });
    } catch (error) {
      if (isAuthError(error)) {
        handleAuthRequired('Sua sessão expirou. Entre novamente para restaurar.');
      }
      throw error;
    } finally {
      setRestoringId(null);
    }
  }

  function retryLoad(): void {
    if (!tokenRef.current) return;
    setLoading(true);
    setErrorMessage(null);
    void reconcile(tokenRef.current);
  }

  // Carrega/reconcilia sempre que houver token (inicial ou após login).
  useEffect(() => {
    if (!token) return;
    // Agenda em microtarefa: o estado só muda após a chamada assíncrona à API.
    queueMicrotask(() => {
      void reconcile(token);
    });
    return () => {
      reconcileSeqRef.current += 1;
    };
  }, [token]);

  // Sincronização automática a cada 5 minutos.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!tokenRef.current || syncingRef.current || conflictRef.current) return;
      if (dirtyRef.current) void syncNow(false);
      else void pullNow(true);
    }, AUTO_SYNC_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    },
    [],
  );

  return {
    token,
    tokenExpiresAt,
    state,
    revision,
    updatedAt,
    lastBackupAt,
    lastSyncAt,
    dirty,
    syncing,
    loading,
    authRequired,
    authMessage,
    errorMessage,
    notice,
    conflict,
    restoringId,
    login,
    setup,
    logout,
    mutate,
    syncNow,
    pullNow,
    useServerData,
    overwriteWithLocal,
    fetchBackups,
    restoreBackup,
    retryLoad,
    dismissNotice: () => setNotice(null),
    dismissError: () => setErrorMessage(null),
  };
}

export type CurriculumSync = ReturnType<typeof useCurriculumSync>;
