import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { Link as RouterLink } from 'react-router';

export interface RouteTab {
  value: string;
  label: string;
  to: string;
}

/**
 * Tabs that are links, so each view has its own address, the back button works and a link can be
 * shared. Keyboard users move between them with the arrow keys.
 */
export function RouteTabs({
  label,
  tabs,
  active,
}: {
  label: string;
  tabs: readonly RouteTab[];
  active: string;
}) {
  return (
    <Tabs
      value={active}
      aria-label={label}
      variant="scrollable"
      scrollButtons={false}
      sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.value}
          value={tab.value}
          label={tab.label}
          component={RouterLink}
          to={tab.to}
        />
      ))}
    </Tabs>
  );
}
