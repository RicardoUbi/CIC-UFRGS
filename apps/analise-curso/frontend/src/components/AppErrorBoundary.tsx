import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Box, Button, Group, Paper, Text, Title } from '@mantine/core';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

/** Captura erros de renderização e oferece recuperação sem tela branca. */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Erro de renderização capturado:', error, info.componentStack);
    }
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Box className="login-screen">
        <Paper className="login-card" role="alert">
          <Title order={2} className="login-title">
            Não foi possível exibir a página
          </Title>
          <Text component="p" className="login-sub" mb={12}>
            Ocorreu um erro inesperado na interface. Seus dados sincronizados não foram alterados.
          </Text>
          <Group gap={8}>
            <Button className="btn primary" variant="filled" type="button" onClick={this.retry}>
              Tentar novamente
            </Button>
            <Button
              className="btn"
              variant="default"
              type="button"
              onClick={() => window.location.reload()}
            >
              Recarregar página
            </Button>
          </Group>
        </Paper>
      </Box>
    );
  }
}
