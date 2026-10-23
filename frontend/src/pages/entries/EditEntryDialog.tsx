import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { Theme } from '@mui/material/styles';
import type { EntityRef, LogEntryDto } from '@matz/shared';
import { useId } from 'react';
import { useNotify } from '../../components/feedback/Notifier';
import { EntryForm } from './EntryForm';
import { savedMessage } from './saved-message';

/**
 * EMP15: edit an entry on the day it was logged, or ADM12: correct another employee's entry.
 * Full screen on phones (UI02).
 */
export function EditEntryDialog({
  entry,
  timeZone,
  owner,
  onClose,
}: {
  entry: LogEntryDto;
  timeZone: string;
  /** The employee whose entry an Admin is correcting; absent for one's own entry. */
  owner?: EntityRef;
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
      <DialogTitle id={titleId}>
        {owner ? `Correct ${owner.name}'s entry` : 'Edit entry'}
      </DialogTitle>
      <DialogContent>
        <EntryForm
          entry={entry}
          timeZone={timeZone}
          owner={owner}
          submitLabel="Save changes"
          onCancel={onClose}
          onSaved={(result) => {
            const { message, severity } = savedMessage(
              owner ? 'Entry corrected' : 'Entry updated',
              result,
            );
            notify(message, severity);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
