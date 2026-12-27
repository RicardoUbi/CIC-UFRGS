import { lazy, useMemo, useRef, useState } from 'react';
import { Box, MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { Spotlight, openSpotlight } from '@mantine/spotlight';
import { BackupsModal } from './components/BackupsModal';
import { ConfigModal } from './components/ConfigModal';
import { ConflictModal } from './components/ConflictModal';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { CourseSummary } from './components/CourseSummary';
import { DisciplineModal } from './components/DisciplineModal';
import { Header } from './components/Header';
import { LazySection } from './components/LazySection';
import { LoginScreen } from './components/LoginScreen';
import { LoadErrorScreen, LoadingScreen } from './components/AppStatusScreens';
import { OverviewView } from './components/OverviewView';
import { SyncBanners } from './components/SyncBanners';
import { Tabs, type TabId } from './components/Tabs';
import { addBlocosInState, removeBlocoInState, setBlocoInState } from './domain/agenda';
import { ctxFromState, getStats } from './domain/curriculum';
import { removePreferenceInState, setPreferenceInState } from './domain/preferences';
import {
  addHistoryToState,
  applyConfigToState,
  removeHistoryFromState,
  updateHistoryInState,
} from './domain/stateMutations';
import { useAppTheme, type Theme } from './hooks/useAppTheme';
import { useCurriculumSync } from './hooks/useCurriculumSync';
import { mantineTheme } from './theme';
import { buildSpotlightActions } from './utils/spotlightActions';

// Seções carregadas sob demanda para manter o bundle inicial enxuto.
const PlanView = lazy(() =>
  import('./components/PlanView').then((module) => ({ default: module.PlanView })),
);
const AgendaView = lazy(() =>
  import('./components/AgendaView').then((module) => ({ default: module.AgendaView })),
);
const CoursesView = lazy(() =>
  import('./components/CoursesView').then((module) => ({ default: module.CoursesView })),
);
const GuideView = lazy(() =>
  import('./components/GuideView').then((module) => ({ default: module.GuideView })),
);

export default function App() {
  const { theme, toggleTheme } = useAppTheme();

  return (
    <MantineProvider theme={mantineTheme} forceColorScheme={theme}>
      <Notifications position="bottom-right" limit={3} />
      <AppErrorBoundary>
        <AppContent theme={theme} onToggleTheme={toggleTheme} />
      </AppErrorBoundary>
    </MantineProvider>
  );
}

function AppContent({
  theme,
  onToggleTheme,
}: {
  theme: Theme;
  onToggleTheme: () => void;
}) {
  const sync = useCurriculumSync();
  const [tab, setTab] = useState<TabId>('overview');
  const [selectedCod, setSelectedCod] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [showBackups, setShowBackups] = useState(false);
  const logoutConfirmRef = useRef(false);

  const state = sync.state;
  const ctx = useMemo(() => (state ? ctxFromState(state) : null), [state]);
  const stats = useMemo(() => (ctx ? getStats(ctx) : null), [ctx]);

  const searchActions = useMemo(() => {
    if (!ctx) return [];
    return buildSpotlightActions(ctx, {
      onNavigate: setTab,
      onOpenConfig: () => setShowConfig(true),
      onOpenBackups: () => setShowBackups(true),
      onOpenDiscipline: setSelectedCod,
    });
  }, [ctx]);

  function handleLogout() {
    if (sync.dirty && !logoutConfirmRef.current) {
      logoutConfirmRef.current = true;
      const confirmed = window.confirm(
        'Existem alterações não sincronizadas. Deseja realmente sair e descartá-las?',
      );
      logoutConfirmRef.current = false;
      if (!confirmed) return;
    }
    setSelectedCod(null);
    setShowConfig(false);
    setShowBackups(false);
    void sync.logout();
  }

  function handleBackupNow() {
    void sync.syncNow(true);
  }

  // ---------- Tela de login (sem estado carregado) ----------
  if (!state) {
    if (sync.loading || (sync.token && !sync.errorMessage)) {
      return <LoadingScreen />;
    }
    if (sync.errorMessage && sync.token) {
      return (
        <LoadErrorScreen
          message={sync.errorMessage}
          onRetry={sync.retryLoad}
          onLogout={handleLogout}
        />
      );
    }
    return (
      <LoginScreen
        mode="page"
        message={sync.authMessage}
        onLogin={sync.login}
        onSetup={sync.setup}
      />
    );
  }

  // ---------- App autenticado ----------
  const readyCtx = ctx!;
  const readyStats = stats!;

  return (
    <>
      <Header
        state={state}
        theme={theme}
        syncing={sync.syncing}
        dirty={sync.dirty}
        conflict={!!sync.conflict}
        errorMessage={sync.errorMessage}
        lastBackupAt={sync.lastBackupAt}
        lastSyncAt={sync.lastSyncAt}
        onToggleTheme={onToggleTheme}
        onOpenSearch={() => openSpotlight()}
        onOpenConfig={() => setShowConfig(true)}
        onOpenBackups={() => setShowBackups(true)}
        onBackupNow={handleBackupNow}
        onLogout={handleLogout}
      />

      <Spotlight
        actions={searchActions}
        nothingFound="Nenhuma disciplina ou ação encontrada."
        highlightQuery
        searchProps={{
          placeholder: 'Buscar disciplina, professor ou ação…',
          'aria-label': 'Busca global',
        }}
      />

      <Box className="container">
        <SyncBanners
          notice={sync.notice}
          errorMessage={sync.errorMessage}
          syncing={sync.syncing}
          onDismissNotice={sync.dismissNotice}
          onRetry={() => void sync.syncNow(false)}
          onDismissError={sync.dismissError}
        />

        <Tabs active={tab} onChange={setTab} />

        <Box mt={{ base: '1.2rem' }}>
          {tab === 'overview' ? (
            <>
              <CourseSummary
                ctx={readyCtx}
                stats={readyStats}
                variant="full"
                onOpenDiscipline={setSelectedCod}
              />
              <OverviewView ctx={readyCtx} stats={readyStats} onOpenDiscipline={setSelectedCod} />
            </>
          ) : (
            <CourseSummary
              ctx={readyCtx}
              stats={readyStats}
              variant="compact"
              onOpenDiscipline={setSelectedCod}
            />
          )}
          {tab === 'plan' ? (
            <LazySection>
              <PlanView
                ctx={readyCtx}
                stats={readyStats}
                initialCredits={state.perfil.creditosPorSemestre}
                onOpenDiscipline={setSelectedCod}
                onRemovePreference={(cod) =>
                  sync.mutate((prev) => removePreferenceInState(prev, cod))
                }
              />
            </LazySection>
          ) : null}
          {tab === 'agenda' ? (
            <LazySection>
              <AgendaView
                ctx={readyCtx}
                agenda={state.agendaSemanal ?? []}
                onSave={(bloco) => sync.mutate((prev) => setBlocoInState(prev, bloco))}
                onSaveMany={(blocos) => sync.mutate((prev) => addBlocosInState(prev, blocos))}
                onRemove={(id) => sync.mutate((prev) => removeBlocoInState(prev, id))}
                onOpenDiscipline={setSelectedCod}
              />
            </LazySection>
          ) : null}
          {tab === 'courses' ? (
            <LazySection>
              <CoursesView ctx={readyCtx} stats={readyStats} onOpenDiscipline={setSelectedCod} />
            </LazySection>
          ) : null}
          {tab === 'guide' ? (
            <LazySection>
              <GuideView ctx={readyCtx} stats={readyStats} />
            </LazySection>
          ) : null}
        </Box>
      </Box>

      {selectedCod ? (
        <DisciplineModal
          ctx={readyCtx}
          stats={readyStats}
          cod={selectedCod}
          onClose={() => setSelectedCod(null)}
          onOpenDiscipline={setSelectedCod}
          onAddHistory={(cod, input) => sync.mutate((prev) => addHistoryToState(prev, cod, input))}
          onUpdateHistory={(index, patch) =>
            sync.mutate((prev) => updateHistoryInState(prev, index, patch))
          }
          onRemoveHistory={(index) => sync.mutate((prev) => removeHistoryFromState(prev, index))}
          onSetPreference={(cod, professor) =>
            sync.mutate((prev) => setPreferenceInState(prev, cod, professor))
          }
          onRemovePreference={(cod) =>
            sync.mutate((prev) => removePreferenceInState(prev, cod))
          }
        />
      ) : null}

      {showConfig ? (
        <ConfigModal
          ctx={readyCtx}
          onClose={() => setShowConfig(false)}
          onSave={(patch) => {
            sync.mutate((prev) => applyConfigToState(prev, patch));
            setShowConfig(false);
          }}
        />
      ) : null}

      {showBackups ? (
        <BackupsModal
          loadBackups={sync.fetchBackups}
          onRestore={sync.restoreBackup}
          onClose={() => setShowBackups(false)}
          restoringId={sync.restoringId}
        />
      ) : null}

      {sync.conflict ? (
        <ConflictModal
          conflict={sync.conflict}
          busy={sync.syncing}
          onUseServer={sync.useServerData}
          onOverwrite={sync.overwriteWithLocal}
        />
      ) : null}

      {sync.authRequired ? (
        <LoginScreen
          mode="overlay"
          message={sync.authMessage}
          profileHint={state.perfil.nome}
          onLogin={sync.login}
          onSetup={sync.setup}
        />
      ) : null}
    </>
  );
}
