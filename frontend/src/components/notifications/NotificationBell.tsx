import NotificationsRounded from '@mui/icons-material/NotificationsRounded';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Popover from '@mui/material/Popover';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { ENTRY_TYPE_LABELS, type NewEntryNoticeDto } from '@matz/shared';
import { useState } from 'react';
import { primaryTint } from '../../app/theme';
import { useAppSettings } from '../../hooks/useAppSettings';
import { formatDateTime } from '../../utils/format/format';
import { UserAvatar } from '../data/UserAvatar';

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

export interface BellItem {
  entry: NewEntryNoticeDto;
  unseen: boolean;
}

/**
 * The bell in the top right corner (DEC-072). It swings and carries a count only while there are
 * logs not yet looked at; opening it lists them and counts them as seen.
 */
export function NotificationBell({
  items,
  onOpenChange,
}: {
  /** Newest first. */
  items: BellItem[];
  onOpenChange: (open: boolean) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // What was new at the moment of opening stays marked while the list is open.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const timeZone = useAppSettings().data?.companyTimezone;
  const unseen = items.filter((item) => item.unseen).length;
  const open = anchor !== null;

  const show = (button: HTMLElement) => {
    setFresh(new Set(items.filter((item) => item.unseen).map((item) => item.entry.id)));
    setAnchor(button);
    onOpenChange(true);
  };
  const hide = () => {
    setAnchor(null);
    onOpenChange(false);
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
          top: { xs: 8, md: 14 },
          right: { xs: 10, md: 24 },
          // Over the phone's top bar, under the menu drawer and any dialog.
          zIndex: theme.zIndex.appBar + 1,
          width: 40,
          height: 40,
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: 2,
          color: unseen > 0 ? 'primary.main' : 'text.secondary',
          '&:hover': { bgcolor: 'background.paper', borderColor: 'primary.main' },
        })}
      >
        <Badge
          badgeContent={unseen}
          max={9}
          color="error"
          overlap="circular"
          // Drawn afresh for each count, so the number pops and the bell swings as it changes.
          key={unseen}
          sx={(theme) => ({
            '& .MuiBadge-badge': {
              fontWeight: 700,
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
              fontSize: 22,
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
          Notifications
        </Typography>
        {items.length === 0 ? (
          <Typography variant="body2" sx={{ px: 2, pb: 2, color: 'text.secondary' }}>
            No new logs yet
          </Typography>
        ) : (
          <List disablePadding sx={{ maxHeight: 'min(420px, 70dvh)', overflowY: 'auto' }}>
            {items.map(({ entry }) => (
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
      </Popover>
    </>
  );
}
