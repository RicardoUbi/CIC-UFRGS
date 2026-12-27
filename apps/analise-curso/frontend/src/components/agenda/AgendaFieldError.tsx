import { Text } from '@mantine/core';

export function AgendaFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Text component="div" className="field-error" role="alert">
      {message}
    </Text>
  );
}
