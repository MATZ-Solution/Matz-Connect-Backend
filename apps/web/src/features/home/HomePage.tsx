import AddRounded from '@mui/icons-material/AddRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import EditCalendarOutlined from '@mui/icons-material/EditCalendarOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { PAGINATION, minutesToHours, todayIn } from '@matz/shared';
import { Link as RouterLink } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { PageHeader } from '../../components/layout/PageHeader';
import { useCurrentUser } from '../../core/auth/AuthProvider';
import { firstName, formatHours, formatLongDate } from '../../core/format/format';
import { useAppSettings } from '../../core/settings/useAppSettings';
import { OWN_ENTRIES, useEntries } from '../entries/entries.api';
import { EntryList } from '../entries/EntryList';
import { useEntryEditing } from '../entries/useEntryEditing';

const newEntryButton = (label: string) => (
  <Button variant="contained" startIcon={<AddRounded />} component={RouterLink} to="/entries/new">
    {label}
  </Button>
);

/**
 * Home / Today (EMP05): where every role lands after signing in. Shows today's date and entries
 * in the company timezone (D05), with a running total of hours.
 */
export function HomePage() {
  const user = useCurrentUser();
  const settings = useAppSettings();
  const timeZone = settings.data?.companyTimezone;
  const today = timeZone ? todayIn(timeZone) : undefined;
  const entries = useEntries(
    OWN_ENTRIES,
    { from: today, to: today, sort: 'date', pageSize: PAGINATION.maxPageSize },
    { enabled: today !== undefined },
  );
  const editing = useEntryEditing(timeZone);
  const todays = entries.data?.data ?? [];
  const totalHours = minutesToHours(todays.reduce((total, entry) => total + entry.minutes, 0));
  const shortcuts = visibleNavigation(user.permissions).flatMap((section) =>
    section.title ? section.items : [],
  );

  return (
    <>
      <PageHeader
        title="Today"
        description={timeZone ? formatLongDate(new Date(), timeZone) : undefined}
        action={newEntryButton('New entry')}
      />

      <Paper variant="outlined">
        <Box
          sx={{
            p: 2.5,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 3,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Logged today
            </Typography>
            <Typography variant="h2" component="p">
              {entries.data ? `${formatHours(totalHours)} hours` : <Skeleton width={120} />}
            </Typography>
          </Box>
          <Box>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Entries
            </Typography>
            <Typography variant="h2" component="p">
              {entries.data ? todays.length : <Skeleton width={40} />}
            </Typography>
          </Box>
        </Box>

        {entries.error && !entries.data ? (
          <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />
        ) : !entries.data ? (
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
          <EntryList entries={todays} actionsFor={editing.actionsFor} />
        )}
      </Paper>
      {editing.dialogs}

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
