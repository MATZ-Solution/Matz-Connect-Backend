import Box from '@mui/material/Box';
import type { NewEntryNoticeDto } from '@matz/shared';
import { useCallback, useRef, useState } from 'react';
import { useNewEntryFeed } from '../../api/hooks/notifications.api';
import { playNotificationSound } from '../../utils/notification-sound';
import { NotificationBell, type BellItem } from './NotificationBell';
import { NotificationCard } from './NotificationCard';

/** More than this on screen would cover the work; the oldest makes way. */
const MAX_VISIBLE = 4;
/** The bell's list is a recent glance, not a history. */
const MAX_LISTED = 20;

/**
 * Pop-ups in the bottom-right corner when employees or Team Leads log work (DEC-069), stacked with
 * the newest at the bottom, with one sound for each batch that arrives. Shown to those who may see
 * colleagues' entries; the server decides whose. The bell keeps what arrived while the app has been
 * open, until it is looked at (DEC-072).
 */
export function NewEntryNotifications() {
  const [shown, setShown] = useState<NewEntryNoticeDto[]>([]);

  const [listed, setListed] = useState<BellItem[]>([]);
  // A ref: an arrival must see the list's state as it is now, not as it was when last asked.
  const listOpen = useRef(false);

  useNewEntryFeed((arrived) => {
    const unseen = !listOpen.current;
    const newest = [...arrived].reverse().map((entry) => ({ entry, unseen }));
    setListed((current) => [...newest, ...current].slice(0, MAX_LISTED));
    setShown((current) => [...current, ...arrived].slice(-MAX_VISIBLE));
    playNotificationSound();
  });

  const remove = useCallback(
    (id: string) => setShown((current) => current.filter((entry) => entry.id !== id)),
    [],
  );

  const onOpenChange = useCallback((open: boolean) => {
    listOpen.current = open;
    if (open) setListed((current) => current.map((item) => ({ ...item, unseen: false })));
  }, []);

  return (
    <>
      <NotificationBell items={listed} onOpenChange={onOpenChange} />
      <Box
        role="status"
        aria-label="New log notifications"
        sx={{
          position: 'fixed',
          // Above the round buttons that sit in the corner: New entry on a phone, Get the app on a
          // computer.
          right: { xs: 12, md: 28 },
          left: { xs: 12, sm: 'auto' },
          bottom: { xs: 92, md: 96 },
          width: { sm: 340 },
          zIndex: 'snackbar',
          display: 'flex',
          flexDirection: 'column',
          // The empty parts of the corner stay clickable.
          pointerEvents: 'none',
        }}
      >
        {shown.map((entry) => (
          <NotificationCard key={entry.id} entry={entry} onGone={remove} />
        ))}
      </Box>
    </>
  );
}
