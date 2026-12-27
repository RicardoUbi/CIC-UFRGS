import { Suspense, type ReactNode } from 'react';
import { Text } from '@mantine/core';

export function LazySection({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Text component="div" className="empty" role="status">
          Carregando seção…
        </Text>
      }
    >
      {children}
    </Suspense>
  );
}
