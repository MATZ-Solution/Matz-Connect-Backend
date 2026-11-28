import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import type { NavSection } from '../../app/navigation';

/**
 * Space above and below each link: a little roomier on a tall window, closing up on a short one
 * so the whole menu, an Admin's thirteen links included, still fits without a scrollbar.
 */
const LINK_PADDING_Y = 'clamp(0px, calc((100vh - 615px) / 26), 8px)';

/**
 * The menu the signed-in role may use (UI01), one list per section. It only draws what it is given.
 * A titled section (Team, Admin) opens and closes from its title; the one holding the current page
 * starts open (DEC-048).
 */
export function SidebarNav({
  sections,
  onNavigate,
}: {
  sections: readonly NavSection[];
  /** Called after a link is chosen, so a phone's drawer can close. */
  onNavigate: (() => void) | undefined;
}) {
  const { pathname } = useLocation();
  const [chosen, setChosen] = useState<Readonly<Record<string, boolean>>>({});
  const isOpen = ({ title, items }: NavSection) =>
    !title || (chosen[title] ?? items.some((item) => pathname.startsWith(item.path)));

  return (
    <Box component="nav" aria-label="Main" sx={{ flex: 1, overflowY: 'auto', px: 1.5 }}>
      {sections.map((section) => (
        <List
          key={section.title ?? 'main'}
          subheader={
            section.title ? (
              <ListSubheader
                disableSticky
                sx={{ bgcolor: 'transparent', lineHeight: '32px', mt: 1, p: 0 }}
              >
                {/* As tall as the plain title was, so an open section takes the same space. */}
                <ButtonBase
                  aria-expanded={isOpen(section)}
                  onClick={() => setChosen({ ...chosen, [section.title ?? '']: !isOpen(section) })}
                  sx={{
                    width: '100%',
                    height: 32,
                    px: 2,
                    justifyContent: 'space-between',
                    borderRadius: 1,
                    font: 'inherit',
                    fontSize: '0.875rem',
                    '&:hover': { bgcolor: 'action.hover' },
                    '&.Mui-focusVisible': { bgcolor: 'action.selected' },
                  }}
                >
                  {section.title}
                  <ExpandMoreRounded
                    fontSize="small"
                    sx={{ transform: isOpen(section) ? 'rotate(180deg)' : 'none' }}
                  />
                </ButtonBase>
              </ListSubheader>
            ) : undefined
          }
        >
          {(isOpen(section) ? section.items : []).map((item) => (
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
