import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { ENTRY_TYPE_LABELS, type EntityRef, type LogEntryDto } from '@matz/shared';
import { useState } from 'react';
import type { RowAction } from '../../components/data/RowActionsMenu';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { useNotify } from '../../components/feedback/Notifier';
import { errorMessage } from '../../api/api-error';
import { formatCalendarDate, formatTimeRange } from '../../utils/format/format';
import { EditEntryDialog } from './EditEntryDialog';
import { OWN_ENTRIES, useDeleteEntry } from '../../api/hooks/entries.api';

/**
 * Edit and delete actions, offered only while an entry is editable: one's own entries on the day
 * they were logged (EMP15), or any employee's entry for an Admin, passed as `owner` (ADM12).
 * Deleting asks first (UI05). Render `dialogs` once on the page.
 */
export function useEntryEditing(timeZone: string | undefined, owner?: EntityRef) {
  const notify = useNotify();
  const deleteEntry = useDeleteEntry(
    owner ? { kind: 'employee', employeeId: owner.id } : OWN_ENTRIES,
  );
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
        <EditEntryDialog
          entry={editing}
          timeZone={timeZone}
          owner={owner}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={owner ? `Delete ${owner.name}'s entry?` : 'Delete this entry?'}
        message={
          deleting
            ? `${formatCalendarDate(deleting.date)}, ${ENTRY_TYPE_LABELS[deleting.entryType]}, ${formatTimeRange(deleting.startTime, deleting.endTime)}: ${deleting.description}${owner ? '. The deletion is recorded in the audit log.' : ''}`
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
