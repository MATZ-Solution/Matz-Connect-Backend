import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { STANDARD_DAY_HOURS, type ProfileDto } from '@matz/shared';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useThemeVars } from '../../../app/useThemeVars';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import { formatDateRange, formatHours } from '../../../utils/format/format';
import { axisTicks } from '../../reports/chart-scale';
import { ChartLegend, ChartTooltip, type ChartSeries } from '../../reports/components/chart-parts';
import { ReportCard } from '../../reports/components/ReportCard';
import { buildBurndown, type Burndown, type BurndownPoint } from '../burndown';
import { shortDate } from '../profile-format';

const HEIGHT = 240;

const COLUMNS: LocalColumn<BurndownPoint>[] = [
  {
    id: 'date',
    header: 'Day',
    sortValue: (point) => point.date,
    render: (point) => shortDate(point.date),
  },
  {
    id: 'ideal',
    header: 'Even pace',
    align: 'right',
    sortValue: (point) => point.ideal,
    render: (point) => formatHours(point.ideal),
  },
  {
    id: 'remaining',
    header: 'Left',
    align: 'right',
    sortValue: (point) => point.remaining ?? 0,
    render: (point) => (point.remaining === null ? '—' : formatHours(point.remaining)),
  },
];

/** What the chart says, in words, so it never rests on the picture or its colours (UI08). */
function summaryOf(chart: Burndown): string {
  if (chart.extraHours > 0) {
    return `Target reached, with ${formatHours(chart.extraHours)} beyond it.`;
  }
  const pace =
    chart.aheadHours === 0
      ? 'on the even pace'
      : `${formatHours(Math.abs(chart.aheadHours))} ${chart.aheadHours > 0 ? 'ahead of' : 'behind'} the even pace`;
  return `${formatHours(chart.remainingHours)} left, ${pace}.`;
}

function Lines({ points }: { points: readonly BurndownPoint[] }) {
  const vars = useThemeVars();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const series: ChartSeries[] = [
    { key: 'remaining', label: 'Hours left', colour: vars.palette.primary.main },
    { key: 'ideal', label: 'Even pace', colour: vars.palette.text.secondary },
  ];
  const ticks = axisTicks(Math.max(1, ...points.map((point) => point.ideal)));
  const muted = vars.palette.text.secondary;
  const hairline = vars.palette.divider;

  return (
    <Box component="figure" aria-label="Burndown of the period's hours" sx={{ m: 0 }}>
      <ChartLegend series={series} />
      <ResponsiveContainer
        width="100%"
        height={HEIGHT}
        initialDimension={{ width: 640, height: HEIGHT }}
      >
        <LineChart data={[...points]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={hairline} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: hairline }}
            minTickGap={16}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks.at(-1) ?? 1]}
            tickFormatter={formatHours}
            width={48}
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                payload={payload}
                series={series}
                formatValue={formatHours}
              />
            )}
          />
          <Line
            dataKey="ideal"
            name="Even pace"
            stroke={vars.palette.text.secondary}
            strokeDasharray="5 5"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={!reduceMotion}
          />
          <Line
            dataKey="remaining"
            name="Hours left"
            stroke={vars.palette.primary.main}
            strokeWidth={2.5}
            dot={false}
            connectNulls={false}
            isAnimationActive={!reduceMotion}
          />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}

/** DEC-041: the Admin's burndown of one employee's period. */
export function BurndownCard({ profile }: { profile: ProfileDto }) {
  const chart = buildBurndown(profile);

  return (
    <ReportCard
      title="Burndown chart"
      description={`${formatDateRange(profile.range.from, profile.range.to)}. Target ${formatHours(chart.targetHours)}: ${STANDARD_DAY_HOURS} hours for each Monday to Friday${chart.leaveHours > 0 ? `, less ${formatHours(chart.leaveHours)} of leave` : ''}. Public holidays are not taken out.`}
      chart={<Lines points={chart.points} />}
    >
      <Typography sx={{ px: 2.5, pb: 2, fontWeight: 600 }}>{summaryOf(chart)}</Typography>
      <LocalDataTable
        caption="Burndown by day"
        columns={COLUMNS}
        rows={chart.points}
        getRowId={(point) => point.date}
        emptyMessage="No days in this period."
        defaultSort="-date"
      />
    </ReportCard>
  );
}
