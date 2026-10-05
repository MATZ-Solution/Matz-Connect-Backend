import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import { Link as RouterLink } from 'react-router';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useNotify } from '../../components/feedback/Notifier';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAppSettings } from '../../core/settings/useAppSettings';
import { EntryForm } from './EntryForm';
import { savedMessage } from './saved-message';

/** New Log Entry (Section 5). Stays open after each save so several tasks can be logged (EMP10). */
export function NewEntryPage() {
  const notify = useNotify();
  const settings = useAppSettings();

  return (
    <>
      <PageHeader
        title="New log entry"
        description="Log one task, meeting or learning session. The form stays open for the next one."
        action={
          <Button component={RouterLink} to="/" startIcon={<ArrowBackRounded />}>
            Back to Today
          </Button>
        }
      />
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
    </>
  );
}
