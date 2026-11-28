import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import type { SvgIconComponent } from '@mui/icons-material';
import { NavLink, useLocation } from 'react-router';
import type { NavItem } from '../../app/navigation';
import { PRIMARY_COLOUR } from '../../app/theme';
import { TAB_BAR_HEIGHT } from './tab-bar';

/** Names short enough for five across a narrow phone. */
const SHORT_LABELS: Readonly<Record<string, string>> = {
  '/entries/new': 'New',
  '/history': 'History',
  '/profile': 'Profile',
};

const TAB = {
  flex: 1,
  minWidth: 0,
  height: TAB_BAR_HEIGHT,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.25,
  color: 'text.secondary',
  '&.active': { color: PRIMARY_COLOUR, boxShadow: `inset 0 3px 0 ${PRIMARY_COLOUR}` },
  '&.Mui-focusVisible': { bgcolor: 'action.selected' },
} as const;

function TabContent({ icon: Icon, label }: { icon: SvgIconComponent; label: string }) {
  return (
    <>
      <Icon aria-hidden fontSize="small" />
      <Typography component="span" sx={{ fontSize: '0.75rem', fontWeight: 700 }}>
        {label}
      </Typography>
    </>
  );
}

/**
 * DEC-047: on a phone or small tablet, a person's own screens are one tap away along the bottom.
 * More opens the menu, with the Team and Admin screens and Sign out (EMP16).
 */
export function BottomTabs({ items, onMore }: { items: readonly NavItem[]; onMore: () => void }) {
  const { pathname } = useLocation();
  const elsewhere = !items.some((item) => item.path === pathname);

  return (
    <Box
      component="nav"
      aria-label="Tabs"
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 'appBar',
        display: 'flex',
        bgcolor: 'background.paper',
        borderTop: 1,
        borderColor: 'divider',
        pb: 'env(safe-area-inset-bottom)',
      }}
    >
      {items.map((item) => (
        <ButtonBase key={item.path} component={NavLink} to={item.path} end sx={TAB}>
          <TabContent icon={item.icon} label={SHORT_LABELS[item.path] ?? item.label} />
        </ButtonBase>
      ))}
      <ButtonBase
        onClick={onMore}
        aria-haspopup="dialog"
        className={elsewhere ? 'active' : ''}
        sx={TAB}
      >
        <TabContent icon={MoreHorizRounded} label="More" />
      </ButtonBase>
    </Box>
  );
}
