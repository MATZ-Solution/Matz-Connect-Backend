import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { ENTRY_TYPE_LABELS, type LogEntryDto } from '@matz/shared';
import { useState } from 'react';
import type { RowAction } from '../../components/data/RowActionsMenu';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { useNotify } from '../../components/feedback/Notifier';
import { errorMessage } from '../../core/api/api-error';
import { formatTimeRange } from '../../core/format/format';
import { EditEntryDialog } from './EditEntryDialog';
import { useDeleteEntry } from './entries.api';

/**
 * Edit and delete actions for the caller's entries, offered only while an entry is editable
 * (EMP15). Deleting asks first (UI05). Render `dialogs` once on the page.
 */
export function useEntryEditing(timeZone: string | undefined) {
  const notify = useNotify();
  const deleteEntry = useDeleteEntry();
  const [editing, setEditing] = useState<LogEntryDto | null>(null);
  const [deleting, setDeleting] = useState<LogEntryDto | null>(null);

  const actionsFor = (entry: LogEntryDto): RowAction[] => [
    {
      label: 'Edit',
      icon: <EditOutlined fontSize="small" />,
      hidden: !entry.editable,
      onClick: () => setEditing(entry),
    },
    {
      label: 'Delete',
      icon: <DeleteOutlineRounded fontSize="small" />,
      tone: 'danger',
      hidden: !entry.editable,
      onClick: () => setDeleting(entry),
    },
  ];

  const confirmDelete = () => {
    if (!deleting) return;
    deleteEntry.mutate(deleting.id, {
      onSuccess: () => notify('Entry deleted.'),
      onError: (error) => notify(errorMessage(error), 'error'),
      onSettled: () => setDeleting(null),
    });
  };

  const dialogs = (
    <>
      {editing && timeZone && (
        <EditEntryDialog entry={editing} timeZone={timeZone} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this entry?"
        message={
          deleting
            ? `${ENTRY_TYPE_LABELS[deleting.entryType]}, ${formatTimeRange(deleting.startTime, deleting.endTime)}: ${deleting.description}`
            : ''
        }
        confirmLabel="Delete"
        tone="danger"
        isWorking={deleteEntry.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );

  return { actionsFor, dialogs };
}
