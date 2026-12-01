import Box from '@mui/material/Box';
import type { NewEntryNoticeDto } from '@matz/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { TODAY_ENTRIES_KEY, useNewEntryFeed } from '../../api/hooks/notifications.api';
import { playNotificationSound } from '../../utils/notification-sound';
import { NotificationBell } from './NotificationBell';
import { NotificationCard } from './NotificationCard';

/** More than this on screen would cover the work; the oldest makes way. */
const MAX_VISIBLE = 4;

/**
 * Pop-ups in the bottom-right corner when employees or Team Leads log work (DEC-069), stacked with
 * the newest at the bottom, with one sound for each batch that arrives. Shown to those who may see
 * colleagues' entries; the server decides whose. The bell beside them lists the day's (DEC-072).
 */
export function NewEntryNotifications() {
  const [shown, setShown] = useState<NewEntryNoticeDto[]>([]);

  const queryClient = useQueryClient();

  useNewEntryFeed((arrived) => {
    setShown((current) => [...current, ...arrived].slice(-MAX_VISIBLE));
    playNotificationSound();
    void queryClient.invalidateQueries({ queryKey: TODAY_ENTRIES_KEY });
  });

  const remove = useCallback(
    (id: string) => setShown((current) => current.filter((entry) => entry.id !== id)),
    [],
  );

  return (
    <>
      <NotificationBell />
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
