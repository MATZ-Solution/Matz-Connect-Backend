import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { DashboardTilesDto } from '@matz/shared';
import { formatDateRange, formatHours } from '../../../core/format/format';

/**
 * Section 7, TL01, ADM01: every dashboard leads with stat tiles. They always cover this week
 * (Monday to Sunday) and this month in the company timezone, whatever the date-range filter.
 */
export function StatTiles({ tiles }: { tiles: DashboardTilesDto }) {
  const week = formatDateRange(tiles.week.from, tiles.week.to);
  const items = [
    { label: 'Hours this week', value: formatHours(tiles.hoursThisWeek), detail: week },
    {
      label: 'Hours this month',
      value: formatHours(tiles.hoursThisMonth),
      detail: formatDateRange(tiles.month.from, tiles.month.to),
    },
    {
      label: 'Active projects',
      value: String(tiles.activeProjects),
      detail: 'Active, Starting or Reviving',
    },
    { label: 'Entries this week', value: String(tiles.entriesThisWeek), detail: week },
  ];

  return (
    <Box
      component="ul"
      aria-label="Summary"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
        listStyle: 'none',
        p: 0,
        m: 0,
      }}
    >
      {items.map((item) => (
        <Paper key={item.label} component="li" variant="outlined" sx={{ p: 2 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            {item.label}
          </Typography>
          <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.3 }}>
            {item.value}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {item.detail}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}
