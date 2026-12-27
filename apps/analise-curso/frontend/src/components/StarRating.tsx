import { Box } from '@mantine/core';
import { Star } from 'lucide-react';

interface StarRatingProps {
  value: number;
  size?: number;
  className?: string;
}

export function StarRating({ value, size = 12, className }: StarRatingProps) {
  const filled = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <Box
      component="span"
      className={`stars${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={`${filled} de 5 estrelas`}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={size}
          aria-hidden="true"
          className={index < filled ? 'star-filled' : 'star-empty'}
          fill={index < filled ? 'currentColor' : 'none'}
        />
      ))}
    </Box>
  );
}
