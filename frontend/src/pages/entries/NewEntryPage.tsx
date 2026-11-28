import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useCallback, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useNotify } from '../../components/feedback/Notifier';
import { SavedFeedback } from '../../components/feedback/SavedFeedback';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAppSettings } from '../../hooks/useAppSettings';
import { playChime, primeChime } from '../../utils/chime';
import { EntryForm } from './EntryForm';
import { savedMessage } from './saved-message';

/** Read by screen readers, not shown. */
const SCREEN_READER_ONLY = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** New Log Entry (Section 5). Stays open after each save so several tasks can be logged (EMP10). */
export function NewEntryPage() {
  const notify = useNotify();
  const settings = useAppSettings();
  const theme = useTheme();
  // DEC-047: on a phone the introduction is left out, so the form starts sooner.
  const onPhone = useMediaQuery(theme.breakpoints.down('sm'));
  // Counts the saves, so each one starts the tick afresh (DEC-064).
  const [saves, setSaves] = useState(0);
  const [shownSave, setShownSave] = useState(0);
  const hideFeedback = useCallback(() => setShownSave(saves), [saves]);
  // The words a phone's tick stands for.
  const [spoken, setSpoken] = useState('');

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
          <Button component={RouterLink} to="/" startIcon={<ArrowBackRounded />}>
            Back to Today
          </Button>
        }
      />
      <Paper
        variant="outlined"
        sx={{ p: { xs: 2, sm: 3 }, maxWidth: 760 }}
        onSubmitCapture={primeChime}
      >
        {settings.data ? (
          <EntryForm
            timeZone={settings.data.companyTimezone}
            submitLabel="Save entry"
            stickyActions
            onSaved={(result) => {
              const { message, severity } = savedMessage('Entry saved', result);
              // DEC-064: a phone answers with the tick alone and a computer with the green
              // message. A warning is always put into words.
              if (onPhone) {
                setSaves((count) => count + 1);
                setSpoken(severity === 'success' ? message : '');
              }
              if (!onPhone || severity !== 'success') notify(message, severity);
              playChime();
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
      <Box role="status" sx={SCREEN_READER_ONLY}>
        {/* A new element each time, so two saves with the same words are both announced. */}
        {spoken && <span key={saves}>{spoken}</span>}
      </Box>
      {onPhone && saves > shownSave && <SavedFeedback key={saves} onDone={hideFeedback} />}
    </>
  );
}
