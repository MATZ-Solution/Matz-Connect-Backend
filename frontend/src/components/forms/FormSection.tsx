import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useId, type ReactNode } from 'react';

/**
 * DEC-089: a titled group of fields in a long form, laid out in two columns from tablet width up.
 * Grouping related fields, as Material Design 3 suggests, makes a long form quicker to scan.
 */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Box component="section" aria-labelledby={id}>
      <Typography
        id={id}
        component="h3"
        variant="subtitle2"
        sx={{ color: 'primary.main', fontWeight: 600, letterSpacing: 0.2, mb: 1.5 }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: 2,
          rowGap: 2.5,
          alignItems: 'start',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

/** A field that takes the whole width of a FormSection, such as an address. */
export function FullWidth({ children }: { children: ReactNode }) {
  return <Box sx={{ gridColumn: '1 / -1' }}>{children}</Box>;
}
