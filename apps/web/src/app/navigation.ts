import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import AddCircleOutlineRounded from '@mui/icons-material/AddCircleOutlineRounded';
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import ManageSearchOutlined from '@mui/icons-material/ManageSearchOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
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

/**
 * Section 4 site map: everyone's own area, the Team area (Team Leads, and Admins for a team they
 * choose, D20) and the Admin area.
 */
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
    title: 'Team',
    items: [
      {
        label: 'Team dashboard',
        path: '/team/dashboard',
        icon: InsightsOutlined,
        permission: PERMISSIONS.TEAM_DASHBOARD_VIEW,
      },
      {
        label: 'Team members',
        path: '/team/members',
        icon: PeopleAltOutlined,
        permission: PERMISSIONS.TEAM_ENTRIES_VIEW,
      },
    ],
  },
  {
    title: 'Admin',
    items: [
      {
        label: 'Company dashboard',
        path: '/admin/dashboard',
        icon: DashboardOutlined,
        permission: PERMISSIONS.COMPANY_DASHBOARD_VIEW,
      },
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
      {
        // Section 4 places Reports & Export in the Admin area; Team Leads export their team's
        // views from the Team Dashboard instead (TL05, D19).
        label: 'Reports & export',
        path: '/admin/reports',
        icon: AssessmentOutlined,
        permission: PERMISSIONS.COMPANY_DASHBOARD_VIEW,
      },
      {
        label: 'Audit log',
        path: '/admin/audit-log',
        icon: ManageSearchOutlined,
        permission: PERMISSIONS.AUDIT_LOG_VIEW,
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
