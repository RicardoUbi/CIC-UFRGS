import { useEffect, useRef, useState } from 'react';
import { ActionIcon, Alert, Badge, Box, Button, Paper, Text, Title } from '@mantine/core';
import { Lightbulb, X } from 'lucide-react';
import type { BackupMeta, SnapshotOrigin } from '../api/types';
import { describeError } from '../hooks/useCurriculumSync';
import { formatDateTime } from '../utils/format';
import { AppModal } from './AppModal';

interface BackupsModalProps {
  loadBackups: () => Promise<BackupMeta[]>;
  onRestore: (id: string) => Promise<void>;
  onClose: () => void;
  restoringId: string | null;
}

const ORIGIN_LABEL: Record<SnapshotOrigin, string> = {
  auto: 'Automático',
  manual: 'Manual',
  'pre-restore': 'Pré-restauração',
};

const ORIGIN_CHIP: Record<SnapshotOrigin, { cls: string; color: string }> = {
  auto: { cls: 'sem', color: 'gray' },
  manual: { cls: 'info', color: 'ufrgs' },
  'pre-restore': { cls: 'warn', color: 'yellow' },
};

export function BackupsModal({
  loadBackups,
  onRestore,
  onClose,
  restoringId,
}: BackupsModalProps) {
  const [backups, setBackups] = useState<BackupMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loadBackupsRef = useRef(loadBackups);

  useEffect(() => {
    loadBackupsRef.current = loadBackups;
  }, [loadBackups]);

  useEffect(() => {
    let active = true;
    loadBackupsRef.current()
      .then((list) => {
        if (!active) return;
        const ordered = [...list].sort(
          (a, b) => b.criadoEm - a.criadoEm || a.id.localeCompare(b.id),
        );
        setBackups(ordered);
      })
      .catch((err) => {
        if (!active) return;
        setBackups(null);
        setError(describeError(err));
      });
    return () => {
      active = false;
    };
    // Recarrega apenas ao abrir ou após retentativa manual.
  }, [reloadKey]);

  async function handleConfirmRestore(id: string) {
    setRestoreError(null);
    try {
      await onRestore(id);
      onClose();
    } catch (err) {
      setRestoreError(describeError(err));
      setConfirmId(null);
      setReloadKey((value) => value + 1);
    }
  }

  const busy = restoringId !== null;

  return (
    <AppModal label="Backups" size={680} busy={busy} onClose={onClose}>
      <Box className="modal-header">
        <Box>
          <Title order={3} className="modal-title">
            Backups
          </Title>
          <Text component="div" className="modal-sub">
            Últimos 20 snapshots deste perfil · automáticos, manuais e pré-restauração
          </Text>
        </Box>
        <ActionIcon
          className="modal-close"
          variant="subtle"
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Fechar"
        >
          <X size={18} aria-hidden="true" />
        </ActionIcon>
      </Box>

      <Alert
        className="alert info"
        variant="transparent"
        color="ufrgs"
        icon={<Lightbulb size={16} aria-hidden="true" />}
        mb={12}
      >
        Restaurar substitui seus dados atuais pelo snapshot escolhido. Antes disso, o estado atual é
        salvo em um backup <strong>pré-restauração</strong>.
      </Alert>

      {restoreError ? (
        <Text
          component="div"
          className="inline-error"
          role="alert"
          mb={12}
        >
          {restoreError}
        </Text>
      ) : null}

      {error ? (
        <Box>
          <Text component="div" className="inline-error" role="alert">
            {error}
          </Text>
          <Box mt={10}>
            <Button
              className="btn-mini"
              variant="subtle"
              type="button"
              onClick={() => {
                setError(null);
                setBackups(null);
                setReloadKey((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          </Box>
        </Box>
      ) : backups === null ? (
        <Text component="div" className="empty">
          Carregando backups…
        </Text>
      ) : backups.length === 0 ? (
        <Text component="div" className="empty">
          Nenhum backup ainda. Use “Backup agora” no topo para criar o primeiro.
        </Text>
      ) : (
        <>
          <Box className="backup-list">
            {backups.map((backup) => {
              const origin = ORIGIN_CHIP[backup.origem] ?? { cls: 'sem', color: 'gray' };
              return (
                <Paper key={backup.id} className="backup-item">
                  <Box className="backup-info">
                    <Text component="div" className="backup-when">
                      {formatDateTime(backup.criadoEm)}
                    </Text>
                    <Text component="div" className="backup-meta">
                      Revisão {backup.revision} · hash {backup.estadoHash.slice(0, 8)} ·{' '}
                      {backup.totalPartes} parte(s)
                    </Text>
                  </Box>
                  <Badge
                    className={`chip ${origin.cls}`}
                    variant="light"
                    color={origin.color}
                    radius="sm"
                  >
                    {ORIGIN_LABEL[backup.origem] ?? backup.origem}
                  </Badge>
                  <Box className="backup-actions">
                    {confirmId === backup.id ? (
                      <>
                        <Button
                          className="btn-mini danger"
                          variant="subtle"
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmRestore(backup.id)}
                        >
                          {restoringId === backup.id ? 'Restaurando…' : 'Confirmar'}
                        </Button>
                        <Button
                          className="btn-mini"
                          variant="subtle"
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmId(null)}
                        >
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <Button
                        className="btn-mini"
                        variant="subtle"
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRestoreError(null);
                          setConfirmId(backup.id);
                        }}
                      >
                        Restaurar
                      </Button>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
          <Text component="div" className="backup-note">
            {backups.length} de no máximo 20 backups. O mais antigo é descartado quando o limite é
            atingido.
          </Text>
        </>
      )}

      <Box className="modal-actions">
        <Button className="btn" variant="default" type="button" onClick={onClose} disabled={busy}>
          Fechar
        </Button>
      </Box>
    </AppModal>
  );
}
