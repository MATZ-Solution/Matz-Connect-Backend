import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { primaryTint } from '../../app/theme';

/** Up to two capital letters, from the first two words of a person's name. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * A round badge with a person's initials in a soft ring (DEC-063), to make names quicker to pick
 * out in a list. It is decorative: the name is always written next to it, so screen readers skip
 * it.
 */
export function UserAvatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <Avatar
      aria-hidden
      sx={{
        width: size,
        height: size,
        bgcolor: 'primary.main',
        fontSize: Math.round(size * 0.39),
        // An outline, so the ring takes no room from the layout; larger badges get more air.
        outline: `2px solid ${primaryTint(0.35)}`,
        outlineOffset: size >= 56 ? 4 : 2,
      }}
    >
      {initials(name)}
    </Avatar>
  );
}

/** The first cell of a list of people: their avatar, then the name (usually a link) and any tags. */
export function PersonCell({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
      <UserAvatar name={name} size={32} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
}
