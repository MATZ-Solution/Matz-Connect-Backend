import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { ENTRY_TYPE_LABELS, formatDuration, todayIn } from '@matz/shared';
import { useOwnEntriesBetween } from '../../api/hooks/entries.api';
import { ErrorState } from '../../components/feedback/ErrorState';
import { formatTimeRange } from '../../utils/format/format';

/** DEC-046: what is already logged today, beside the New Log Entry form. */
export function TodaySoFar({ timeZone }: { timeZone: string }) {
  const today = todayIn(timeZone);
  const entries = useOwnEntriesBetween(today, today);
  const rows = entries.data?.data;
  const total = formatDuration(rows?.reduce((sum, entry) => sum + entry.minutes, 0) ?? 0);

  return (
    <Paper component="section" aria-labelledby="today-so-far" variant="outlined" sx={{ p: 2.5 }}>
      <Typography id="today-so-far" variant="h3" component="h2">
        Today so far
      </Typography>
      {entries.error && !rows ? (
        <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />
      ) : !rows ? (
        <Box role="status" aria-label="Loading">
          <Skeleton height={48} />
          <Skeleton height={48} />
        </Box>
      ) : rows.length === 0 ? (
        <Typography sx={{ mt: 1, color: 'text.secondary' }}>Nothing logged yet today.</Typography>
      ) : (
        <>
          <Typography variant="h1" component="p" sx={{ mt: 1, fontVariantNumeric: 'tabular-nums' }}>
            {total}
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}>
            {rows.map((entry) => (
              <Box
                component="li"
                key={entry.id}
                sx={{ borderTop: 1, borderColor: 'divider', py: 1.25 }}
              >
                <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  {formatTimeRange(entry.startTime, entry.endTime)} ·{' '}
                  {formatDuration(entry.minutes)}
                </Typography>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {entry.description}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {entry.category?.name ?? ENTRY_TYPE_LABELS[entry.entryType]}
                </Typography>
              </Box>
            ))}
          </Box>
        </>
      )}
    </Paper>
  );
}
