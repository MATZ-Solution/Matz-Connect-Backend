import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink } from 'react-router';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useNotify } from '../../components/feedback/Notifier';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAppSettings } from '../../hooks/useAppSettings';
import { EntryForm } from './EntryForm';
import { savedMessage } from './saved-message';
import { TodaySoFar } from './TodaySoFar';

/** New Log Entry (Section 5). Stays open after each save so several tasks can be logged (EMP10). */
export function NewEntryPage() {
  const notify = useNotify();
  const settings = useAppSettings();
  // DEC-046: a wide screen has room to show the day being added to, beside the form.
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('lg'));
  // DEC-047: on a phone the form starts at once; the Today tab is the way back.
  const onPhone = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <>
      <PageHeader
        title="New log entry"
        description={
          onPhone
            ? undefined
            : 'Log one task, meeting or learning session. The form stays open for the next one.'
        }
        action={
          onPhone ? undefined : (
            <Button component={RouterLink} to="/" startIcon={<ArrowBackRounded />}>
              Back to Today
            </Button>
          )
        }
      />
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 760px) minmax(0, 1fr)' },
        }}
      >
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 760 }}>
          {settings.data ? (
            <EntryForm
              timeZone={settings.data.companyTimezone}
              submitLabel="Save entry"
              stickyActions
              onSaved={(result) => {
                const { message, severity } = savedMessage('Entry saved', result);
                notify(message, severity);
              }}
            />
          ) : settings.isError ? (
            <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
          ) : (
            <Box
              role="status"
              aria-label="Loading"
              sx={{ display: 'grid', placeItems: 'center', py: 6 }}
            >
              <CircularProgress aria-hidden />
            </Box>
          )}
        </Paper>
        {wide && settings.data && <TodaySoFar timeZone={settings.data.companyTimezone} />}
      </Box>
    </>
  );
}
