import { Box, Button, Group, Loader, Paper, Text } from '@mantine/core';
import { GraduationCap } from 'lucide-react';

export function LoadingScreen() {
  return (
    <Box className="app-loading" role="status">
      <Group gap="sm">
        <Loader size="sm" />
        <Text>Carregando seus dados…</Text>
      </Group>
    </Box>
  );
}

interface LoadErrorScreenProps {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
}

export function LoadErrorScreen({ message, onRetry, onLogout }: LoadErrorScreenProps) {
  return (
    <Box className="login-screen">
      <Paper className="login-card">
        <Box className="login-brand">
          <Box className="logo" aria-hidden="true">
            <GraduationCap size={22} />
          </Box>
          <Box>
            <Text component="div" className="login-title">
              Análise de Curso
            </Text>
            <Text component="div" className="login-sub">
              UFRGS
            </Text>
          </Box>
        </Box>
        <Text component="div" className="login-error" role="alert" mb={12}>
          {message}
        </Text>
        <Group gap={8}>
          <Button className="btn primary" variant="filled" type="button" onClick={onRetry}>
            Tentar novamente
          </Button>
          <Button className="btn" variant="default" type="button" onClick={onLogout}>
            Sair
          </Button>
        </Group>
      </Paper>
    </Box>
  );
}
