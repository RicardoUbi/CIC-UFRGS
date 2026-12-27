import { useState } from 'react';
import { Alert, Box, Button, Paper, Text, Title } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import type { AppState } from '../api/types';
import type { ConflictState } from '../hooks/useCurriculumSync';
import { formatDateTime } from '../utils/format';
import { AppModal } from './AppModal';

interface ConflictModalProps {
  conflict: ConflictState;
  busy: boolean;
  onUseServer: () => void;
  onOverwrite: () => void | Promise<void>;
}

function describeLocalChanges(server: AppState, local: AppState): string[] {
  const changes: string[] = [];
  if (server.perfil.nome !== local.perfil.nome) changes.push('Nome do aluno');
  if (
    server.perfil.semestreAtual.ano !== local.perfil.semestreAtual.ano ||
    server.perfil.semestreAtual.per !== local.perfil.semestreAtual.per
  ) {
    changes.push('Semestre atual');
  }
  if (server.perfil.creditosPorSemestre !== local.perfil.creditosPorSemestre) {
    changes.push('Créditos por semestre');
  }
  if (JSON.stringify(server.historico) !== JSON.stringify(local.historico)) {
    changes.push('Histórico de disciplinas');
  }
  return changes;
}

export function ConflictModal({
  conflict,
  busy,
  onUseServer,
  onOverwrite,
}: ConflictModalProps) {
  const [pendingOverwrite, setPendingOverwrite] = useState(false);
  const { server, local, manual } = conflict;
  const serverState = server.state;
  const changes = describeLocalChanges(serverState, local);

  async function handleOverwrite() {
    if (pendingOverwrite) return;
    setPendingOverwrite(true);
    try {
      await onOverwrite();
    } finally {
      setPendingOverwrite(false);
    }
  }

  return (
    <AppModal label="Conflito de sincronização" size={680} busy={busy} onClose={() => {}}>
      <Box className="modal-header">
        <Box>
          <Title order={3} className="modal-title" id="conflict-title">
            Conflito de sincronização
          </Title>
          <Text component="div" className="modal-sub">
            Seus dados locais e os do servidor são diferentes
          </Text>
        </Box>
      </Box>

      <Alert
        className="alert warn"
        variant="transparent"
        color="yellow"
        icon={<TriangleAlert size={16} aria-hidden="true" />}
        mb={0}
      >
        Outro dispositivo ou aba alterou este perfil depois da sua última sincronização. O servidor
        está na <strong>revisão {server.revision}</strong>
        {server.updatedAt ? `, atualizada em ${formatDateTime(server.updatedAt)}` : ''}. Escolha qual
        versão manter — a outra será descartada.
      </Alert>

      <Box className="conflict-options">
        <Paper className="conflict-card">
          <Title order={5}>Dados do servidor</Title>
          <Text component="p">
            Perfil: <strong>{serverState.perfil.nome}</strong>
            <br />
            Histórico: {serverState.historico.length} registro(s)
            <br />
            Semestre atual: {serverState.perfil.semestreAtual.ano}/
            {serverState.perfil.semestreAtual.per}
          </Text>
          <Text component="p">
            Mantém a versão que está no servidor. Suas alterações locais não sincronizadas
            serão perdidas.
          </Text>
          <Button
            className="btn"
            variant="default"
            type="button"
            disabled={busy}
            onClick={onUseServer}
          >
            Usar dados do servidor
          </Button>
        </Paper>

        <Paper className="conflict-card">
          <Title order={5}>Meus dados (este dispositivo)</Title>
          <Text component="p">
            Perfil: <strong>{local.perfil.nome}</strong>
            <br />
            Histórico: {local.historico.length} registro(s)
            <br />
            {changes.length
              ? `Alterações locais: ${changes.join(', ')}.`
              : 'Nenhuma alteração local detectada — apenas a base estava desatualizada.'}
          </Text>
          <Text component="p">
            Sobrescreve a versão do servidor com a sua. O estado atual do servidor é preservado em
            um backup automático
            {manual ? ' e o backup manual pendente será criado.' : '.'}
          </Text>
          <Button
            className="btn primary"
            variant="filled"
            type="button"
            disabled={busy || pendingOverwrite}
            onClick={() => void handleOverwrite()}
          >
            {busy || pendingOverwrite ? 'Enviando…' : 'Sobrescrever com meus dados'}
          </Button>
        </Paper>
      </Box>

      <Text component="div" className="history-note" mt={12}>
        Este diálogo não fecha até você escolher uma das opções.
      </Text>
    </AppModal>
  );
}
