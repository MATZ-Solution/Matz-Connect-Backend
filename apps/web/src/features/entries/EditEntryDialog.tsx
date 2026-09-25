import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { Theme } from '@mui/material/styles';
import type { LogEntryDto } from '@matz/shared';
import { useId } from 'react';
import { useNotify } from '../../components/feedback/Notifier';
import { EntryForm } from './EntryForm';
import { savedMessage } from './saved-message';

/** EMP15: edit an entry on the day it was logged; full screen on phones (UI02). */
export function EditEntryDialog({
  entry,
  timeZone,
  onClose,
}: {
  entry: LogEntryDto;
  timeZone: string;
  onClose: () => void;
}) {
  const notify = useNotify();
  const titleId = useId();
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby={titleId}
      fullScreen={isPhone}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id={titleId}>Edit entry</DialogTitle>
      <DialogContent>
        <EntryForm
          entry={entry}
          timeZone={timeZone}
          submitLabel="Save changes"
          onCancel={onClose}
          onSaved={(result) => {
            const { message, severity } = savedMessage('Entry updated', result);
            notify(message, severity);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
