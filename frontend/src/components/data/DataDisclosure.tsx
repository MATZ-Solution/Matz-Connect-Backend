import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

/** A table folded away until asked for: what is above it already says the same (UI08, DEC-057). */
export function DataDisclosure({
  open = false,
  children,
}: {
  /** Unfolded to start with, for when there is nothing above to say it instead. */
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <Box component="details" open={open} sx={{ borderTop: 1, borderColor: 'divider' }}>
      <Typography
        component="summary"
        variant="body2"
        sx={{ cursor: 'pointer', fontWeight: 700, color: 'primary.main', px: 2.5, py: 1.5 }}
      >
        Show as a table
      </Typography>
      {children}
    </Box>
  );
}
