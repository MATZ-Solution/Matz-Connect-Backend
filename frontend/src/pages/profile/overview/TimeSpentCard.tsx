import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useId } from 'react';
import {
  ENTRY_TYPES,
  ENTRY_TYPE_LABELS,
  isWorkedTime,
  type EntryType,
  type ProfileDto,
  type ProfileWeekDto,
} from '@matz/shared';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useThemeVars } from '../../../app/useThemeVars';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import { EmptyState } from '../../../components/feedback/EmptyState';
import {
  formatDateRange,
  formatHours,
  formatLeaveDays,
  sumHours,
} from '../../../utils/format/format';
import { useEntryTypeColour } from '../../reports/chart-colours';
import { axisTicks } from '../../reports/chart-scale';
import {
  ChartTooltip,
  SeriesGradients,
  Swatch,
  seriesGradientUrl,
  type ChartDatum,
  type ChartSeries,
} from '../../reports/components/chart-parts';
import { ReportCard } from '../../reports/components/ReportCard';
import { typesWithHours } from '../../reports/entry-type-columns';
import { share, shortDate } from '../profile-format';

const WORKED_TYPES = ENTRY_TYPES.filter(isWorkedTime);
const MIN_WEEKS_FOR_TREND = 2;

/** Every worked type keeps its colour in every chart, so a type is the same colour everywhere. */
function useTypeSeries(types: readonly EntryType[]): ChartSeries[] {
  const colour = useEntryTypeColour();
  return types.map((type) => ({
    key: type,
    label: ENTRY_TYPE_LABELS[type],
    colour: colour(type),
  }));
}

const totalWorked = (week: ProfileWeekDto) =>
  sumHours(WORKED_TYPES.map((type) => week.hoursByType[type]));

/** One bar for the whole period, split by type, with each part labelled and its share written out. */
function TimeMix({ profile }: { profile: ProfileDto }) {
  const series = useTypeSeries(typesWithHours(WORKED_TYPES, [profile.summary]));
  const { hoursByType, workedHours } = profile.summary;
  const parts = series.filter((item) => hoursByType[item.key as EntryType] > 0);
  const summary = parts
    .map((item) => `${item.label} ${formatHours(hoursByType[item.key as EntryType])}`)
    .join(', ');

  return (
    <Box>
      <Box
        role="img"
        aria-label={`Worked time by type: ${summary}`}
        sx={{ display: 'flex', gap: '2px', height: 20, borderRadius: '6px', overflow: 'hidden' }}
      >
        {parts.map((item) => (
          <Box
            key={item.key}
            sx={{
              flex: `${hoursByType[item.key as EntryType]} 1 0`,
              minWidth: 4,
              bgcolor: item.colour,
            }}
          />
        ))}
      </Box>
      <Box
        component="ul"
        aria-label="Worked time by type"
        sx={{
          listStyle: 'none',
          p: 0,
          m: 0,
          mt: 1.5,
          display: 'grid',
          columnGap: 4,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {parts.map((item) => {
          const hours = hoursByType[item.key as EntryType];
          return (
            <Box
              component="li"
              key={item.key}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                py: 1,
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Swatch colour={item.colour} shape="box" />
              <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                {item.label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {formatHours(hours)}
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: 'text.secondary', minWidth: 40, textAlign: 'right' }}
              >
                {share(hours, workedHours)}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

/** Worked hours each week by type, in the colours the split above already names. */
function WeeklyTrend({ weeks }: { weeks: readonly ProfileWeekDto[] }) {
  const series = useTypeSeries(typesWithHours(WORKED_TYPES, weeks));
  const vars = useThemeVars();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const gradientId = useId();
  const data: ChartDatum[] = weeks.map((week) => ({
    id: week.weekStart,
    label: `Week of ${shortDate(week.weekStart)}`,
    values: week.hoursByType,
  }));
  const ticks = axisTicks(Math.max(...weeks.map(totalWorked)));
  const muted = vars.palette.text.secondary;
  const hairline = vars.palette.divider;
  const height = 240;

  return (
    <Box component="figure" aria-label="Worked hours each week, by type" sx={{ m: 0 }}>
      <Typography variant="h4" component="p" sx={{ mb: 1 }}>
        Each week
      </Typography>
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 640, height }}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          barCategoryGap="30%"
        >
          <SeriesGradients id={gradientId} series={series} direction="vertical" />
          <CartesianGrid vertical={false} stroke={hairline} />
          <XAxis
            dataKey="id"
            tickFormatter={shortDate}
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: hairline }}
            minTickGap={16}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks.at(-1) ?? 1]}
            width={36}
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: vars.palette.action.hover }}
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                payload={payload}
                series={series}
                formatValue={formatHours}
              />
            )}
          />
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={(datum: ChartDatum) => datum.values[item.key] ?? 0}
              name={item.label}
              fill={seriesGradientUrl(gradientId, item.key)}
              stackId="week"
              // The data end is rounded; the baseline end stays square.
              radius={index === series.length - 1 ? [4, 4, 0, 0] : 0}
              stroke={vars.palette.background.paper}
              strokeWidth={2}
              activeBar={{ fillOpacity: 0.85 }}
              isAnimationActive={!reduceMotion}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}

const weekColumns = (types: readonly EntryType[]): LocalColumn<ProfileWeekDto>[] => [
  {
    id: 'week',
    header: 'Week starting',
    sortValue: (week) => week.weekStart,
    render: (week) => shortDate(week.weekStart),
  },
  ...types.map((type): LocalColumn<ProfileWeekDto> => ({
    id: type,
    header: ENTRY_TYPE_LABELS[type],
    align: 'right',
    hideBelow: 'md',
    sortValue: (week) => week.hoursByType[type],
    render: (week) => formatHours(week.hoursByType[type]),
  })),
  {
    id: 'total',
    header: 'Worked',
    align: 'right',
    sortValue: totalWorked,
    render: (week) => formatHours(totalWorked(week)),
  },
  {
    id: 'leave',
    header: 'Leave/Off (not worked)',
    align: 'right',
    hideBelow: 'sm',
    sortValue: (week) => week.hoursByType.leave_off,
    render: (week) => formatLeaveDays(week.hoursByType.leave_off),
  },
];

/** Where the time went in the period: the split by type, the weeks, and the table behind both. */
export function TimeSpentCard({ profile }: { profile: ProfileDto }) {
  const { weeks, summary, range, asOf } = profile;
  const hasWork = summary.workedHours > 0;
  return (
    <ReportCard
      title="Where the time went"
      description={`${formatDateRange(range.from, asOf)}. Leave/Off is not counted as worked time.`}
      chart={
        hasWork ? (
          <Stack spacing={3}>
            <TimeMix profile={profile} />
            {weeks.length >= MIN_WEEKS_FOR_TREND && <WeeklyTrend weeks={weeks} />}
          </Stack>
        ) : (
          <EmptyState title="No work was logged in this period. Try a longer one." />
        )
      }
    >
      {weeks.length > 0 && (
        <LocalDataTable
          caption="Hours each week"
          columns={weekColumns(typesWithHours(WORKED_TYPES, weeks))}
          rows={weeks}
          getRowId={(week) => week.weekStart}
          emptyMessage="No weeks in this period."
          defaultSort="-week"
        />
      )}
    </ReportCard>
  );
}
