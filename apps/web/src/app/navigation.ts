import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import AddCircleOutlineRounded from '@mui/icons-material/AddCircleOutlineRounded';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import TodayOutlined from '@mui/icons-material/TodayOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import { PERMISSIONS, type Permission } from '@matz/shared';

export interface NavItem {
  label: string;
  path: string;
  icon: SvgIconComponent;
  /** Hidden unless the user holds this permission; the server enforces it regardless. */
  permission?: Permission;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

/** Section 4 site map. The Team area (Phase 3) is added here when it is built. */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    items: [
      { label: 'Today', path: '/', icon: TodayOutlined },
      {
        label: 'New entry',
        path: '/entries/new',
        icon: AddCircleOutlineRounded,
        permission: PERMISSIONS.ENTRIES_LOG_OWN,
      },
      {
        label: 'My history',
        path: '/history',
        icon: HistoryRounded,
        permission: PERMISSIONS.ENTRIES_VIEW_OWN,
      },
      { label: 'My profile', path: '/profile', icon: AccountCircleOutlined },
    ],
  },
  {
    title: 'Admin',
    items: [
      {
        label: 'Employees',
        path: '/admin/employees',
        icon: BadgeOutlined,
        permission: PERMISSIONS.EMPLOYEES_MANAGE,
      },
      {
        label: 'Teams',
        path: '/admin/teams',
        icon: GroupsOutlined,
        permission: PERMISSIONS.TEAMS_MANAGE,
      },
      {
        label: 'Projects',
        path: '/admin/projects',
        icon: FolderOutlined,
        permission: PERMISSIONS.PROJECTS_MANAGE,
      },
      {
        label: 'Skills',
        path: '/admin/skills',
        icon: SchoolOutlined,
        permission: PERMISSIONS.SKILLS_MANAGE,
      },
    ],
  },
];

/** UI01: each role sees only the menu items it may use. */
export function visibleNavigation(permissions: readonly Permission[]): NavSection[] {
  const granted = new Set(permissions);
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.permission || granted.has(item.permission)),
  })).filter((section) => section.items.length > 0);
}
