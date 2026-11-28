import AddRounded from '@mui/icons-material/AddRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import EditCalendarOutlined from '@mui/icons-material/EditCalendarOutlined';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { minutesToHours, todayIn } from '@matz/shared';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { PageHeader } from '../../components/layout/PageHeader';
import { useCurrentUser } from '../../context/AuthProvider';
import { firstName, formatHours, formatLongDate, greeting } from '../../utils/format/format';
import { useAppSettings } from '../../hooks/useAppSettings';
import { useOwnEntriesBetween } from '../../api/hooks/entries.api';
import { latestEndTime } from '../entries/entry-times';
import { EntryList } from '../entries/EntryList';
import { useEntryEditing } from '../entries/useEntryEditing';
import { DayTimeline } from './DayTimeline';
import { WeekSummary } from './WeekSummary';

const newEntryButton = (label: string) => (
  <Button variant="contained" startIcon={<AddRounded />} component={RouterLink} to="/entries/new">
    {label}
  </Button>
);

/** One figure at the top of Today. */
function SummaryTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        bgcolor: 'action.hover',
        minWidth: 0,
      }}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography
        variant="h2"
        component="p"
        sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Typography>
    </Box>
  );
}

/** The day's three figures across one strip, for a phone (DEC-049). */
function DayStrip({ figures }: { figures: readonly (readonly [string, ReactNode])[] }) {
  return (
    <Box
      component="dl"
      sx={{ m: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
    >
      {figures.map(([label, value], index) => (
        <Box
          key={label}
          sx={{ textAlign: 'center', borderLeft: index > 0 ? 1 : 0, borderColor: 'divider' }}
        >
          <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
            {label}
          </Typography>
          <Typography
            component="dd"
            variant="h2"
            sx={{ m: 0, fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}
          >
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Home / Today (EMP05): where every role lands after signing in. Shows today's date and entries
 * in the company timezone (D05), with a running total of hours, a timeline of the day, and a
 * shortcut to log the next entry from where the last one ended.
 */
export function HomePage() {
  const user = useCurrentUser();
  const settings = useAppSettings();
  const timeZone = settings.data?.companyTimezone;
  const today = timeZone ? todayIn(timeZone) : undefined;
  const entries = useOwnEntriesBetween(today, today);
  const theme = useTheme();
  const onPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const editing = useEntryEditing(timeZone);
  const todays = entries.data?.data ?? [];
  const totalHours = minutesToHours(todays.reduce((total, entry) => total + entry.minutes, 0));
  const nextStart = latestEndTime(todays);
  const loaded = entries.data !== undefined;
  const shortcuts = visibleNavigation(user.permissions).flatMap((section) =>
    section.title ? section.items : [],
  );

  return (
    <>
      <PageHeader
        title="Today"
        description={
          timeZone
            ? `${greeting(timeZone)}, ${firstName(user.name)} · ${formatLongDate(new Date(), timeZone)}`
            : undefined
        }
        // A phone has the floating New entry button instead (DEC-047).
        action={onPhone ? undefined : newEntryButton('New entry')}
      />

      <Paper variant="outlined">
        <Box sx={{ p: { xs: 2, sm: 2.5 }, display: 'grid', gap: 2.5 }}>
          {onPhone ? (
            <DayStrip
              figures={[
                ['Logged', loaded ? formatHours(totalHours) : <Skeleton />],
                ['Entries', loaded ? todays.length : <Skeleton />],
                ['Next from', loaded ? (nextStart ?? '—') : <Skeleton />],
              ]}
            />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  sm: 'repeat(3, minmax(0, 1fr))',
                },
              }}
            >
              <SummaryTile
                label="Logged today"
                value={loaded ? formatHours(totalHours) : <Skeleton width={120} />}
              />
              <SummaryTile
                label="Entries"
                value={loaded ? todays.length : <Skeleton width={40} />}
              />
              <SummaryTile
                label="Next entry starts"
                value={loaded ? (nextStart ?? '—') : <Skeleton width={60} />}
              />
            </Box>
          )}
          {todays.length > 0 && <DayTimeline entries={todays} />}
        </Box>

        <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
          {entries.error && !entries.data ? (
            <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />
          ) : !loaded ? (
            <Box role="status" aria-label="Loading" sx={{ p: 2 }}>
              <Skeleton height={56} />
              <Skeleton height={56} />
            </Box>
          ) : todays.length === 0 ? (
            <EmptyState
              icon={<EditCalendarOutlined />}
              title={`Nothing logged yet today, ${firstName(user.name)}.`}
              action={newEntryButton('Log your first entry')}
            />
          ) : (
            <>
              <EntryList entries={todays} actionsFor={editing.actionsFor} />
              {nextStart && !onPhone && (
                <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<PlayArrowRounded />}
                    component={RouterLink}
                    to="/entries/new"
                  >
                    Log the next entry from {nextStart}
                  </Button>
                </Box>
              )}
            </>
          )}
        </Box>
      </Paper>
      {editing.dialogs}
      {today && <WeekSummary today={today} />}

      {shortcuts.length > 0 && (
        <Box component="section" aria-labelledby="shortcuts-heading" sx={{ mt: 4 }}>
          <Typography id="shortcuts-heading" variant="h2" sx={{ mb: 2 }}>
            Manage the roster
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
            }}
          >
            {shortcuts.map((item) => (
              <Card key={item.path} variant="outlined">
                <CardActionArea component={RouterLink} to={item.path} sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <item.icon color="primary" />
                    <Typography variant="h3" sx={{ flex: 1 }}>
                      {item.label}
                    </Typography>
                    <ArrowForwardRounded fontSize="small" sx={{ color: 'text.secondary' }} />
                  </Box>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      )}
    </>
  );
}
