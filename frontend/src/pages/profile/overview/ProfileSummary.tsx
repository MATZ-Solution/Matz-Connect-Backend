import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import type { ProfileDto } from '@matz/shared';
import { StatTile, StatTileGrid } from '../../../components/data/StatTile';
import { formatHours } from '../../../utils/format/format';
import { compareWithPrevious, share } from '../profile-format';

/**
 * Four figures for the period. Each is set against the person's own previous period, in words,
 * and never against anyone else (no ranking, no score).
 */
export function ProfileSummary({ profile }: { profile: ProfileDto }) {
  const { summary } = profile;
  const comparison = compareWithPrevious(summary.workedHours, summary.previousWorkedHours);
  return (
    <StatTileGrid label="Summary">
      <StatTile
        icon={AccessTimeOutlined}
        label="Worked hours"
        value={formatHours(summary.workedHours)}
        detail={comparison}
      />
      <StatTile
        icon={EventAvailableOutlined}
        label="Days logged"
        value={`${summary.daysLogged} of ${summary.weekdays}`}
        detail="weekdays so far; leave counts"
      />
      <StatTile
        icon={SchoolOutlined}
        label="Learning"
        value={`${formatHours(summary.learningHours)} h`}
        detail={`${share(summary.learningHours, summary.workedHours)} of worked time`}
      />
      <StatTile
        icon={TaskAltOutlined}
        label="Skills completed"
        value={String(summary.completedSkills)}
        detail={
          summary.averageHoursPerCompletedSkill === null
            ? 'None completed in this period'
            : `${formatHours(summary.averageHoursPerCompletedSkill)} h on average each`
        }
      />
    </StatTileGrid>
  );
}
