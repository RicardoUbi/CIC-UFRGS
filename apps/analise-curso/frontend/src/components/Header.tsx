import type { ReactNode } from 'react';
import { ActionIcon, Box, Menu, Text, Title } from '@mantine/core';
import {
  Archive,
  Circle,
  CircleCheck,
  EllipsisVertical,
  GraduationCap,
  LoaderCircle,
  LogOut,
  Moon,
  Save,
  Search,
  Settings,
  Sun,
  TriangleAlert,
} from 'lucide-react';
import type { AppState } from '../api/types';
import { formatDateTime } from '../utils/format';

interface HeaderProps {
  state: AppState;
  theme: 'light' | 'dark';
  syncing: boolean;
  dirty: boolean;
  conflict: boolean;
  errorMessage: string | null;
  lastBackupAt: number | null;
  lastSyncAt: number | null;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenConfig: () => void;
  onOpenBackups: () => void;
  onBackupNow: () => void;
  onLogout: () => void;
}

interface Pill {
  cls: string;
  icon: ReactNode;
  label: string;
  title: string;
}

export function Header({
  state,
  theme,
  syncing,
  dirty,
  conflict,
  errorMessage,
  lastBackupAt,
  lastSyncAt,
  onToggleTheme,
  onOpenSearch,
  onOpenConfig,
  onOpenBackups,
  onBackupNow,
  onLogout,
}: HeaderProps) {
  let pill: Pill;
  if (syncing) {
    pill = {
      cls: 'syncing',
      icon: <LoaderCircle size={16} className="spin" aria-hidden="true" />,
      label: 'Sincronizando…',
      title: 'Sincronizando com o servidor',
    };
  } else if (conflict) {
    pill = {
      cls: 'error',
      icon: <TriangleAlert size={16} aria-hidden="true" />,
      label: 'Conflito de dados',
      title: 'Resolva o conflito para continuar sincronizando',
    };
  } else if (errorMessage) {
    pill = {
      cls: 'error',
      icon: <TriangleAlert size={16} aria-hidden="true" />,
      label: 'Falha ao sincronizar',
      title: errorMessage,
    };
  } else if (dirty) {
    pill = {
      cls: 'dirty',
      icon: <Circle size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />,
      label: 'Alterações não salvas',
      title:
        'As alterações serão sincronizadas em até 5 minutos ou ao clicar em Backup agora',
    };
  } else {
    pill = {
      cls: 'ok',
      icon: <CircleCheck size={16} aria-hidden="true" />,
      label: 'Sincronizado',
      title: lastSyncAt
        ? `Última sincronização: ${formatDateTime(lastSyncAt)}`
        : 'Conectado ao servidor',
    };
  }

  const contextLabel = `${state.curso.nome} · ${state.perfil.nome} · ${state.curso.universidade}`;
  const themeLabel = theme === 'light' ? 'Tema escuro' : 'Tema claro';

  return (
    <header>
      <Box className="header-inner">
        <Box className="header-brand">
          <Box className="logo" aria-hidden="true">
            <GraduationCap size={23} />
          </Box>
          <Box className="titles">
            <Title order={1}>Análise de Curso</Title>
            <Box className="titles-sub" title={contextLabel}>
              <span className="titles-sub-main">{state.curso.nome}</span>
              <span className="titles-sep titles-sub-extra" aria-hidden="true">
                ·
              </span>
              <span className="titles-sub-extra">{state.perfil.nome}</span>
              <span className="titles-sep titles-sub-extra" aria-hidden="true">
                ·
              </span>
              <span className="titles-sub-extra">{state.curso.universidade}</span>
            </Box>
          </Box>
        </Box>

        <Box className="header-actions">
          <Box
            component="span"
            className={`sync-pill ${pill.cls}`}
            title={`${pill.title} · Último backup: ${formatDateTime(lastBackupAt)}`}
            role="status"
          >
            <span className="sync-pill-icon" aria-hidden="true">
              {pill.icon}
            </span>
            <Text component="span" className="sync-pill-label">
              {pill.label}
            </Text>
          </Box>

          <ActionIcon
            className="header-icon"
            variant="subtle"
            size={44}
            radius="md"
            title="Buscar (Ctrl+K)"
            aria-label="Buscar (Ctrl+K)"
            onClick={onOpenSearch}
          >
            <Search size={19} aria-hidden="true" />
          </ActionIcon>

          <Menu position="bottom-end" offset={10} width={220} shadow="md" withinPortal>
            <Menu.Target>
              <ActionIcon
                className="header-icon"
                variant="subtle"
                size={44}
                radius="md"
                title="Mais opções"
                aria-label="Mais opções"
              >
                <EllipsisVertical size={20} aria-hidden="true" />
              </ActionIcon>
            </Menu.Target>

            <Menu.Dropdown aria-label="Opções do aplicativo">
              <Menu.Item
                leftSection={
                  theme === 'light' ? (
                    <Moon size={18} aria-hidden="true" />
                  ) : (
                    <Sun size={18} aria-hidden="true" />
                  )
                }
                onClick={onToggleTheme}
              >
                {themeLabel}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                leftSection={<Settings size={18} aria-hidden="true" />}
                onClick={onOpenConfig}
              >
                Configurações
              </Menu.Item>
              <Menu.Item
                leftSection={<Archive size={18} aria-hidden="true" />}
                onClick={onOpenBackups}
              >
                Backups
              </Menu.Item>
              <Menu.Item
                leftSection={<Save size={18} aria-hidden="true" />}
                onClick={onBackupNow}
                disabled={syncing}
              >
                Backup agora
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                color="red"
                leftSection={<LogOut size={18} aria-hidden="true" />}
                onClick={onLogout}
              >
                Sair
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Box>
      </Box>
    </header>
  );
}
