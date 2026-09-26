import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import { NavLink } from 'react-router';
import type { NavSection } from '../../app/navigation';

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
    <Box component="nav" aria-label="Main" sx={{ flex: 1, overflowY: 'auto', px: 1.5 }}>
      {sections.map((section) => (
        <List
          key={section.title ?? 'main'}
          dense
          subheader={
            section.title ? (
              <ListSubheader
                disableSticky
                sx={{ bgcolor: 'transparent', lineHeight: '32px', mt: 1 }}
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
                  '&.active': {
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    '& .MuiListItemIcon-root': { color: 'primary.main' },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <item.icon fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  slotProps={{ primary: { sx: { fontWeight: 600 } } }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      ))}
    </Box>
  );
}
