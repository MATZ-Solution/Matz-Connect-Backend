import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { DashboardTilesDto } from '@matz/shared';
import { primaryTint } from '../../../app/theme';
import { formatDateRange, formatHours } from '../../../core/format/format';

/**
 * Section 7, TL01, ADM01: every dashboard leads with stat tiles. They always cover this week
 * (Monday to Sunday) and this month in the company timezone, whatever the date-range filter.
 */
export function StatTiles({ tiles }: { tiles: DashboardTilesDto }) {
  const week = formatDateRange(tiles.week.from, tiles.week.to);
  const items = [
    {
      label: 'Hours this week',
      value: formatHours(tiles.hoursThisWeek),
      detail: week,
      icon: AccessTimeOutlined,
    },
    {
      label: 'Hours this month',
      value: formatHours(tiles.hoursThisMonth),
      detail: formatDateRange(tiles.month.from, tiles.month.to),
      icon: CalendarMonthOutlined,
    },
    {
      label: 'Active projects',
      value: String(tiles.activeProjects),
      detail: 'Active, Starting or Reviving',
      icon: FolderOpenOutlined,
    },
    {
      label: 'Entries this week',
      value: String(tiles.entriesThisWeek),
      detail: week,
      icon: ListAltOutlined,
    },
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
        <Paper
          key={item.label}
          component="li"
          variant="outlined"
          sx={{ p: 2, display: 'flex', alignItems: 'flex-start', gap: 1.5, minWidth: 0 }}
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
            <item.icon fontSize="small" />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              {item.label}
            </Typography>
            <Typography
              variant="h2"
              component="p"
              sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.35 }}
            >
              {item.value}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {item.detail}
            </Typography>
          </Box>
        </Paper>
      ))}
    </Box>
  );
}
