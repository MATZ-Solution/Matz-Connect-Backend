import type { SvgIconComponent } from '@mui/icons-material';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { primaryTint } from '../../app/theme';

/**
 * One figure with its label and a line of context, in the list a dashboard or profile opens with.
 * The icon is decoration and drops out on phones, where the tiles sit two to a row.
 */
export function StatTile({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: SvgIconComponent;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <Paper
      component="li"
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2 },
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          display: { xs: 'none', sm: 'grid' },
          placeItems: 'center',
          flexShrink: 0,
          width: 40,
          height: 40,
          borderRadius: 1,
          color: 'primary.main',
          bgcolor: primaryTint(0.1),
        }}
      >
        <Icon fontSize="small" />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography
          variant="h2"
          component="p"
          sx={{
            fontVariantNumeric: 'tabular-nums',
            lineHeight: 1.35,
            // "2,528h 36m" on one line in half a narrow phone, and usually in a quarter of a computer.
            fontSize: { xs: '1.15rem', sm: '1.25rem' },
          }}
        >
          {value}
        </Typography>
        {detail && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {detail}
          </Typography>
        )}
      </Box>
    </Paper>
  );
}

/** The grid the tiles sit in: two to a row, four on a wide screen. Each tile settles
 * in a beat after the last, once, on the page's first paint; skipped under reduced motion (NFR14). */
export function StatTileGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      component="ul"
      aria-label={label}
      sx={{
        display: 'grid',
        gap: { xs: 1.5, sm: 2 },
        // DEC-049: two to a row on phones.
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
        '& > li:last-child:nth-of-type(odd)': { gridColumn: { xs: '1 / -1', sm: 'auto' } },
        listStyle: 'none',
        p: 0,
        m: 0,
        '@media (prefers-reduced-motion: no-preference)': {
          '& > li': { animation: 'matzTileIn 360ms cubic-bezier(0.2, 0.8, 0.2, 1) both' },
          ...Object.fromEntries(
            Array.from({ length: 8 }, (_, index) => [
              `& > li:nth-of-type(${index + 1})`,
              { animationDelay: `${index * 45}ms` },
            ]),
          ),
        },
      }}
    >
      {children}
    </Box>
  );
}
