import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { todayIn, type DashboardSelectionDto, type DashboardTilesDto } from '@matz/shared';
import { StatTile, StatTileGrid } from '../../../components/data/StatTile';
import { useAppSettings } from '../../../hooks/useAppSettings';
import { formatDateRange, formatHours } from '../../../utils/format/format';

/**
 * Section 7, TL01, ADM01: every dashboard leads with stat tiles. They always cover this week
 * (Monday to Sunday) and this month in the company timezone, whatever the date-range filter.
 */
export function StatTiles({ tiles }: { tiles: DashboardTilesDto }) {
  const week = formatDateRange(tiles.week.from, tiles.week.to);
  return (
    <StatTileGrid label="Summary">
      <StatTile
        icon={AccessTimeOutlined}
        label="Hours this week"
        value={formatHours(tiles.hoursThisWeek)}
        detail={week}
      />
      <StatTile
        icon={CalendarMonthOutlined}
        label="Hours this month"
        value={formatHours(tiles.hoursThisMonth)}
        detail={formatDateRange(tiles.month.from, tiles.month.to)}
      />
      <StatTile
        icon={FolderOpenOutlined}
        label="Active projects"
        value={String(tiles.activeProjects)}
        detail="Active, Starting or Reviving"
      />
      <StatTile
        icon={ListAltOutlined}
        label="Entries this week"
        value={String(tiles.entriesThisWeek)}
        detail={week}
      />
    </StatTileGrid>
  );
}

/**
 * The Today and single-date views: the same measures for exactly the day chosen, ahead of the
 * fixed week and month tiles. Hours exclude Leave/Off (D17).
 */
export function DayTiles({ day, selected }: { day: string; selected: DashboardSelectionDto }) {
  const settings = useAppSettings();
  const timeZone = settings.data?.companyTimezone;
  const isToday = timeZone !== undefined && todayIn(timeZone) === day;
  const when = isToday ? 'today' : 'on this day';
  const date = formatDateRange(day, day);
  return (
    <StatTileGrid label={isToday ? 'Today' : 'Selected day'}>
      <StatTile
        icon={AccessTimeOutlined}
        label={`Hours ${when}`}
        value={formatHours(selected.hours)}
        detail={date}
      />
      <StatTile
        icon={ListAltOutlined}
        label={`Entries ${when}`}
        value={String(selected.entries)}
        detail={date}
      />
      <StatTile
        icon={PeopleAltOutlined}
        label={isToday ? 'People who logged today' : 'People who logged'}
        value={String(selected.people)}
        detail={date}
      />
    </StatTileGrid>
  );
}
