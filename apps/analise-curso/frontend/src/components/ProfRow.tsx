import { Box, Paper, Text } from '@mantine/core';
import type { Professor } from '../api/types';
import { StarRating } from './StarRating';

export function ProfRow({ prof }: { prof: Professor }) {
  const cls = prof.nota >= 5 ? 'top' : prof.nota <= 2 ? 'bad' : '';
  return (
    <Paper component="div" className={`prof ${cls}`}>
      <Text component="div" className="prof-name">
        {prof.nome}
      </Text>
      <Box className="prof-rate">
        <StarRating value={prof.nota} size={12} />
        <Text component="span" className="prof-num">
          {prof.nota}/5
        </Text>
      </Box>
      <Text component="div" className="prof-comment">
        {prof.comentario}
      </Text>
    </Paper>
  );
}
