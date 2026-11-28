import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import type { ProfileDto } from '@matz/shared';
import { SectionTabs } from '../../../components/layout/SectionTabs';
import { ActivityCalendar } from './ActivityCalendar';
import { ProjectsCard } from './ProjectsCard';
import { SkillsCard } from './SkillsCard';
import { TimeSpentCard } from './TimeSpentCard';

/** The detail behind the headline figures, one part at a time (DEC-057). */
export function ProfileSections({ profile }: { profile: ProfileDto }) {
  return (
    <SectionTabs
      label="What to look at"
      sections={[
        {
          id: 'time',
          label: 'Time',
          icon: ScheduleOutlined,
          content: <TimeSpentCard profile={profile} />,
        },
        {
          id: 'days',
          label: 'Days',
          icon: CalendarMonthOutlined,
          content: <ActivityCalendar profile={profile} />,
        },
        {
          id: 'projects',
          label: 'Projects',
          icon: FolderOutlined,
          content: <ProjectsCard profile={profile} />,
        },
        {
          id: 'skills',
          label: 'Skills',
          icon: SchoolOutlined,
          content: <SkillsCard profile={profile} />,
        },
      ]}
    />
  );
}
