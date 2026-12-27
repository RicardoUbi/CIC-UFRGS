import { Box, Button, Text } from '@mantine/core';
import type { Notice } from '../hooks/useCurriculumSync';

interface SyncBannersProps {
  notice: Notice | null;
  errorMessage: string | null;
  syncing: boolean;
  onDismissNotice: () => void;
  onRetry: () => void;
  onDismissError: () => void;
}

export function SyncBanners({
  notice,
  errorMessage,
  syncing,
  onDismissNotice,
  onRetry,
  onDismissError,
}: SyncBannersProps) {
  return (
    <>
      {notice ? (
        <Box
          className={`sync-banner ${notice.type}`}
          role={notice.type === 'error' ? 'alert' : 'status'}
        >
          <Text component="span" className="sync-banner-text">
            {notice.message}
          </Text>
          <Button className="btn-mini" variant="subtle" type="button" onClick={onDismissNotice}>
            Fechar
          </Button>
        </Box>
      ) : null}

      {errorMessage ? (
        <Box className="sync-banner error" role="alert">
          <Text component="span" className="sync-banner-text">
            {errorMessage}
          </Text>
          <Button
            className="btn-mini"
            variant="subtle"
            type="button"
            onClick={onRetry}
            disabled={syncing}
          >
            Tentar novamente
          </Button>
          <Button className="btn-mini" variant="subtle" type="button" onClick={onDismissError}>
            Fechar
          </Button>
        </Box>
      ) : null}
    </>
  );
}
