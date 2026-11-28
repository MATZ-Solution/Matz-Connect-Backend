import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { todayIn, type DashboardSelectionDto, type DateRangeDto } from '@matz/shared';
import { StatTile, StatTileGrid } from '../../../components/data/StatTile';
import { useAppSettings } from '../../../hooks/useAppSettings';
import { formatDateRange, formatHours } from '../../../utils/format/format';
import { periodOf, type OtherChoice, type Period } from '../report-periods';

/** How each choice of period reads after "Hours", "Entries" and "People who logged". */
const WHEN: Readonly<Record<Period | OtherChoice, string>> = {
  today: 'today',
  'this-week': 'this week',
  'this-month': 'this month',
  'last-week': 'last week',
  'last-month': 'last month',
  'this-year': 'this year',
  date: 'on this day',
  custom: 'in these dates',
};

/**
 * The stat tiles every dashboard leads with (Section 7, TL01, ADM01), for exactly the period
 * chosen, so they always agree with the charts below (DEC-045). Hours exclude Leave/Off (D17).
 * Active projects is the one figure about now rather than the period.
 */
export function StatTiles({
  range,
  selected,
  activeProjects,
}: {
  range: DateRangeDto;
  selected: DashboardSelectionDto;
  activeProjects: number;
}) {
  const settings = useAppSettings();
  const timeZone = settings.data?.companyTimezone;
  // Until the company timezone is known, the period cannot be named.
  const when = WHEN[timeZone ? periodOf(range, todayIn(timeZone)) : 'custom'];
  const dates = formatDateRange(range.from, range.to);
  return (
    <StatTileGrid label="Summary">
      <StatTile
        icon={AccessTimeOutlined}
        label={`Hours ${when}`}
        value={formatHours(selected.hours)}
        detail={dates}
      />
      <StatTile
        icon={ListAltOutlined}
        label={`Entries ${when}`}
        value={selected.entries.toLocaleString('en-GB')}
        detail={dates}
      />
      <StatTile
        icon={PeopleAltOutlined}
        label={`People who logged ${when}`}
        value={String(selected.people)}
        detail={dates}
      />
      <StatTile
        icon={FolderOpenOutlined}
        label="Active projects"
        value={String(activeProjects)}
        detail="As of now"
      />
    </StatTileGrid>
  );
}
