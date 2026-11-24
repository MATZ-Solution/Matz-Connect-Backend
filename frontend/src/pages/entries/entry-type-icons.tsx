import BeachAccessOutlined from '@mui/icons-material/BeachAccessOutlined';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import EventSeatOutlined from '@mui/icons-material/EventSeatOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import WorkOutlineRounded from '@mui/icons-material/WorkOutlineRounded';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import type { EntryType } from '@matz/shared';
import type { ComponentType } from 'react';

/** One icon per entry type, used wherever an entry type is chosen or listed. */
export const ENTRY_TYPE_ICONS: Readonly<Record<EntryType, ComponentType<SvgIconProps>>> = {
  project_work: WorkOutlineRounded,
  learning: SchoolOutlined,
  meeting: GroupsOutlined,
  admin_documentation: DescriptionOutlined,
  leave_off: BeachAccessOutlined,
  bench: EventSeatOutlined,
  team_talk: ChatBubbleOutlineRounded,
  other: MoreHorizRounded,
};
