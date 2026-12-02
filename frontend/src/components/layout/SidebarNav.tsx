import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import { NavLink } from 'react-router';
import type { NavSection } from '../../app/navigation';
import { PRIMARY_COLOUR, thinScrollbar } from '../../app/theme';

/**
 * Space above and below each link: a little roomier on a tall window, closing up on a short one
 * so the whole menu, an Admin's thirteen links included, still fits without a scrollbar.
 */
const LINK_PADDING_Y = 'clamp(0px, calc((100vh - 615px) / 26), 8px)';

/** The menu the signed-in role may use (UI01), one list per section. It only draws what it is given. */
export function SidebarNav({
  sections,
  onNavigate,
}: {
  sections: readonly NavSection[];
  /** Called after a link is chosen, so a phone's drawer can close. */
  onNavigate: (() => void) | undefined;
}) {
  return (
    <Box
      component="nav"
      aria-label="Main"
      // The same scrollbar as the page's own, for when the menu is taller than the window.
      sx={{ flex: 1, overflowY: 'auto', px: 1.5, ...thinScrollbar('&') }}
    >
      {sections.map((section) => (
        <List
          key={section.title ?? 'main'}
          subheader={
            section.title ? (
              <ListSubheader
                disableSticky
                sx={{ bgcolor: 'transparent', lineHeight: '32px', mt: 1, fontSize: '0.875rem' }}
              >
                {section.title}
              </ListSubheader>
            ) : undefined
          }
        >
          {section.items.map((item) => (
            // Each link sits in its own list item, so screen readers announce a proper list.
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                component={NavLink}
                to={item.path}
                end={item.path === '/'}
                onClick={onNavigate}
                sx={{
                  borderRadius: 1,
                  mb: 0.25,
                  py: LINK_PADDING_Y,
                  minHeight: 0,
                  '&.active': {
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    boxShadow: `inset 4px 0 0 ${PRIMARY_COLOUR}`,
                    '& .MuiListItemIcon-root': { color: 'primary.main' },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <item.icon />
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  sx={{ my: 0 }}
                  slotProps={{ primary: { sx: { fontWeight: 600, fontSize: '1rem' } } }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      ))}
    </Box>
  );
}
