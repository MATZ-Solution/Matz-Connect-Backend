import NotificationsRounded from '@mui/icons-material/NotificationsRounded';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Popover from '@mui/material/Popover';
import { keyframes } from '@mui/material/styles';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { ENTRY_TYPE_LABELS } from '@matz/shared';
import { useState } from 'react';
import { useTodayEntries } from '../../api/hooks/notifications.api';
import { primaryTint } from '../../app/theme';
import { useCurrentUser } from '../../context/AuthProvider';
import { useAppSettings } from '../../hooks/useAppSettings';
import { formatDateTime } from '../../utils/format/format';
import { UserAvatar } from '../data/UserAvatar';
import { readSeenUpTo, saveSeenUpTo } from './bell-seen';
import { usePhoneAlerts } from './usePhoneAlerts';

/** A few swings from the top, then a rest, over and over while something waits. */
const ring = keyframes`
  0%, 40%, 100% { transform: rotate(0); }
  4% { transform: rotate(16deg); }
  10% { transform: rotate(-14deg); }
  16% { transform: rotate(10deg); }
  22% { transform: rotate(-8deg); }
  28% { transform: rotate(4deg); }
  34% { transform: rotate(-2deg); }
`;
const popIn = keyframes`
  0% { scale: 0.4; }
  60% { scale: 1.25; }
  100% { scale: 1; }
`;

/**
 * The bell in the top right corner (DEC-072): everything logged today, even while the app was
 * closed. It swings and carries a count only while some of that has not been looked at; opening it
 * counts it as seen.
 */
export function NotificationBell() {
  const { id: userId } = useCurrentUser();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [seenUpTo, setSeenUpTo] = useState(() => readSeenUpTo(userId));
  // What was new at the moment of opening stays marked while the list is open.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const timeZone = useAppSettings().data?.companyTimezone;
  // The server gives oldest first; the list reads newest first.
  const today = useTodayEntries().data;
  const entries = [...(today?.entries ?? [])].reverse();
  const total = today?.total ?? entries.length;
  // Both are the server's own UTC times, so they compare as text.
  const waiting = entries.filter((entry) => entry.createdAt > seenUpTo);
  const open = anchor !== null;
  const phoneAlerts = usePhoneAlerts();

  const unseen = open ? 0 : waiting.length;

  const markSeen = () => {
    const newest = entries[0]?.createdAt;
    if (!newest || newest <= seenUpTo) return;
    setSeenUpTo(newest);
    saveSeenUpTo(userId, newest);
    // DEC-081: the Admin's phone alerts count only what came after this.
    phoneAlerts.reportSeen(newest);
  };
  const show = (button: HTMLElement) => {
    setFresh(new Set(waiting.map((entry) => entry.id)));
    setAnchor(button);
    markSeen();
  };
  const hide = () => {
    // Whatever arrived while the list was open has been seen too.
    markSeen();
    setAnchor(null);
  };

  return (
    <>
      <IconButton
        aria-label={unseen > 0 ? `Notifications, ${unseen} new` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-ringing={unseen > 0}
        onClick={(event) => show(event.currentTarget)}
        sx={(theme) => ({
          position: 'fixed',
          top: { xs: 10, md: 14 },
          right: { xs: 16, md: 24 },
          // Over the phone's top bar, under the menu drawer and any dialog.
          zIndex: theme.zIndex.appBar + 1,
          // On a phone it is the twin of Get the app beside it: size, white, outline and green.
          width: { xs: 36, md: 40 },
          height: { xs: 36, md: 40 },
          bgcolor: { xs: 'common.white', md: 'background.paper' },
          border: '1px solid',
          borderColor: { xs: primaryTint(0.4), md: 'divider' },
          boxShadow: { xs: 'none', md: 2 },
          color: { xs: 'primary.main', md: unseen > 0 ? 'primary.main' : 'text.secondary' },
          '&:hover': {
            bgcolor: { xs: 'common.white', md: 'background.paper' },
            borderColor: { xs: primaryTint(0.4), md: 'primary.main' },
          },
        })}
      >
        <Badge
          badgeContent={unseen}
          max={9}
          color="error"
          // Drawn afresh for each count, so the number pops and the bell swings as it changes.
          key={unseen}
          sx={(theme) => ({
            '& .MuiBadge-badge': {
              fontWeight: 700,
              // Up in the corner and small, so the bell stays in view under it.
              top: -3,
              right: -4,
              minWidth: { xs: 15, md: 18 },
              height: { xs: 15, md: 18 },
              borderRadius: 999,
              px: 0.375,
              fontSize: { xs: '0.6rem', md: '0.68rem' },
              // A rim in the button's own colour, so the number stands off the bell.
              boxShadow: `0 0 0 2px ${theme.vars?.palette.background.paper ?? theme.palette.background.paper}`,
              '@media (prefers-reduced-motion: no-preference)': {
                animation: `${popIn} 360ms ease-out`,
              },
            },
          })}
        >
          <NotificationsRounded
            sx={{
              fontSize: { xs: 18, md: 22 },
              transformOrigin: '50% 10%',
              '@media (prefers-reduced-motion: no-preference)': {
                animation: unseen > 0 ? `${ring} 2.6s ease-in-out infinite` : 'none',
              },
            }}
          />
        </Badge>
      </IconButton>

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={hide}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': 'Notifications',
            sx: { mt: 1, width: 340, maxWidth: 'calc(100vw - 20px)', borderRadius: 1.5 },
          },
        }}
      >
        <Typography variant="subtitle1" component="h2" sx={{ px: 2, py: 1.25, fontWeight: 700 }}>
          Logged today
        </Typography>
        {entries.length === 0 ? (
          <Typography variant="body2" sx={{ px: 2, pb: 2, color: 'text.secondary' }}>
            No one has logged yet today
          </Typography>
        ) : (
          <List disablePadding sx={{ maxHeight: 'min(420px, 70dvh)', overflowY: 'auto' }}>
            {entries.map((entry) => (
              <ListItem
                key={entry.id}
                alignItems="flex-start"
                sx={{
                  gap: 1.5,
                  borderTop: 1,
                  borderColor: 'divider',
                  bgcolor: fresh.has(entry.id) ? primaryTint(0.08) : 'transparent',
                }}
              >
                <Box sx={{ pt: 0.5 }}>
                  <UserAvatar name={entry.employee.name} size={36} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                    {entry.employee.name}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {entry.description}
                  </Typography>
                  <Typography variant="caption" component="p" sx={{ color: 'primary.main' }}>
                    {[ENTRY_TYPE_LABELS[entry.entryType], entry.subject]
                      .filter(Boolean)
                      .join(' · ')}
                  </Typography>
                  {timeZone && (
                    <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
                      {formatDateTime(entry.createdAt, timeZone)}
                    </Typography>
                  )}
                </Box>
              </ListItem>
            ))}
          </List>
        )}
        {total > entries.length && (
          <Typography
            variant="caption"
            component="p"
            sx={{ px: 2, py: 1, color: 'text.secondary', borderTop: 1, borderColor: 'divider' }}
          >
            Showing the newest {entries.length} of {total} today. The rest are in the dashboards.
          </Typography>
        )}
        {phoneAlerts.state !== 'unavailable' && (
          <Box sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider' }}>
            <FormControlLabel
              label="Alert me on this phone"
              slotProps={{ typography: { variant: 'body2', sx: { fontWeight: 600 } } }}
              control={
                <Switch
                  size="small"
                  checked={phoneAlerts.state === 'on'}
                  disabled={phoneAlerts.busy || phoneAlerts.state === 'blocked'}
                  onChange={() =>
                    void (phoneAlerts.state === 'on' ? phoneAlerts.turnOff() : phoneAlerts.turnOn())
                  }
                />
              }
            />
            <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
              {phoneAlerts.state === 'blocked'
                ? "Notifications are blocked for this app. Allow them in your phone's settings."
                : "Get a notification when there are new logs you haven't seen."}
            </Typography>
          </Box>
        )}
      </Popover>
    </>
  );
}
