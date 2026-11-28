import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { ENTRY_TYPE_LABELS, type NewEntryNoticeDto } from '@matz/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { primaryTint } from '../../app/theme';
import { UserAvatar } from '../data/UserAvatar';

/** Long enough to read, short enough not to pile up. */
const SHOW_MS = 7000;
const LEAVE_MS = 320;

/** Opening and closing its own height, so the cards above glide rather than jump. */
const makeRoom = keyframes`
  from { grid-template-rows: 0fr; }
  to { grid-template-rows: 1fr; }
`;
const closeUp = keyframes`
  from { grid-template-rows: 1fr; margin-top: 10px; }
  to { grid-template-rows: 0fr; margin-top: 0; }
`;
const slideIn = keyframes`
  from { opacity: 0; transform: translateX(110%); }
  to { opacity: 1; transform: none; }
`;
const drain = keyframes`
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
`;
const fadeOut = keyframes`
  from { opacity: 1; transform: none; }
  to { opacity: 0; transform: translateX(32px); }
`;

/**
 * One pop-up: who logged, the start of their description and what kind of work it was. A line along
 * the top runs down the time it has left, then it leaves by itself; pointing at it stops the clock,
 * and the cross dismisses it.
 */
export function NotificationCard({
  entry,
  onGone,
}: {
  entry: NewEntryNoticeDto;
  onGone: (id: string) => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);
  // What is left of its time, so a pause carries on where it stopped, as the line does.
  const remaining = useRef(SHOW_MS);

  useEffect(() => {
    if (held || leaving) return;
    const started = Date.now();
    const timer = setTimeout(leave, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [held, leaving, leave]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => onGone(entry.id), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, onGone, entry.id]);

  const { name } = entry.employee;
  const kind = [ENTRY_TYPE_LABELS[entry.entryType], entry.subject].filter(Boolean).join(' · ');

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateRows: '1fr',
        // Without this a long name or project widens the card past its corner.
        gridTemplateColumns: 'minmax(0, 1fr)',
        mt: '10px',
        '@media (prefers-reduced-motion: no-preference)': {
          animation: leaving
            ? `${closeUp} ${LEAVE_MS}ms ease forwards`
            : `${makeRoom} 280ms ease both`,
        },
      }}
    >
      <Box sx={{ minHeight: 0, minWidth: 0 }}>
        <Paper
          component="article"
          // A mouse resting on it holds it. A finger does not: it never "leaves" again.
          onPointerEnter={(event) => setHeld(event.pointerType === 'mouse')}
          onPointerLeave={() => setHeld(false)}
          sx={(theme) => ({
            pointerEvents: 'auto',
            position: 'relative',
            overflow: 'hidden',
            borderRadius: 1.25,
            bgcolor: 'background.paper',
            boxShadow: 8,
            // A shadow barely shows on the dark page, so an edge marks the card there.
            ...theme.applyStyles('dark', { border: '1px solid', borderColor: 'divider' }),
            '@media (prefers-reduced-motion: no-preference)': {
              animation: leaving
                ? `${fadeOut} ${LEAVE_MS}ms ease forwards`
                : `${slideIn} 420ms cubic-bezier(0.2, 0.9, 0.25, 1) both`,
            },
          })}
        >
          {/* The time left, as a Material progress line that runs down. */}
          <Box
            aria-hidden
            sx={{
              height: 4,
              bgcolor: primaryTint(0.14),
              '@media (prefers-reduced-motion: reduce)': { display: 'none' },
            }}
          >
            <Box
              data-testid="time-left"
              sx={{
                height: '100%',
                bgcolor: 'primary.main',
                transformOrigin: 'left',
                animation: `${drain} ${SHOW_MS}ms linear forwards`,
                animationPlayState: held ? 'paused' : 'running',
              }}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1.75, pl: 2, pr: 1, pt: 1.5, pb: 1.75 }}>
            <Box sx={{ pt: 0.5 }}>
              <UserAvatar name={name} size={40} />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
                <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700, lineHeight: 1.4 }}>
                  {name}
                </Typography>
                <Typography
                  variant="caption"
                  noWrap
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                >
                  just logged
                </Typography>
              </Box>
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
              <Chip
                size="small"
                label={kind}
                sx={{
                  mt: 0.75,
                  maxWidth: '100%',
                  bgcolor: primaryTint(0.12),
                  color: 'primary.main',
                }}
              />
            </Box>
            <IconButton
              size="small"
              aria-label={`Close notification from ${name}`}
              onClick={leave}
              sx={{ alignSelf: 'flex-start', color: 'text.secondary', mt: -0.5 }}
            >
              <CloseRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
