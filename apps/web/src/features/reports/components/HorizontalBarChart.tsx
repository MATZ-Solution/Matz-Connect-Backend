import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { useThemeVars } from '../../../app/useThemeVars';
import { axisTicks } from '../chart-scale';

export interface ChartSeries {
  key: string;
  label: string;
  /** A theme colour variable; the same entity keeps the same colour everywhere. */
  colour: string;
}

export interface ChartDatum {
  id: string;
  label: string;
  values: Readonly<Record<string, number>>;
}

const BAR_SIZE = 20;
const ROW_HEIGHT = 36;
const AXIS_BAND = 32;
const LABEL_WIDTH = 132;
const LABEL_MAX_CHARS = 18;

const total = (datum: ChartDatum, series: readonly ChartSeries[]) =>
  series.reduce((sum, item) => sum + (datum.values[item.key] ?? 0), 0);

const truncate = (label: string) =>
  label.length > LABEL_MAX_CHARS ? `${label.slice(0, LABEL_MAX_CHARS - 1)}…` : label;

/** A mark's colour beside its label: the text itself always wears text colours. */
function Swatch({ colour, shape }: { colour: string; shape: 'box' | 'line' }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: 'inline-block',
        flexShrink: 0,
        bgcolor: colour,
        borderRadius: shape === 'box' ? '3px' : '1px',
        width: shape === 'box' ? 10 : 12,
        height: shape === 'box' ? 10 : 3,
      }}
    />
  );
}

function ChartTooltip({
  active,
  payload,
  series,
  unit,
  formatValue,
}: Pick<TooltipContentProps<number, string>, 'active' | 'payload'> & {
  series: readonly ChartSeries[];
  unit: string;
  formatValue: (value: number) => string;
}) {
  const datum = payload?.[0]?.payload as ChartDatum | undefined;
  if (!active || !datum) return null;
  return (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1, boxShadow: 2, minWidth: 160 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.5 }}>
        {datum.label}
      </Typography>
      {series.map((item) => (
        <Box key={item.key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Swatch colour={item.colour} shape="line" />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {formatValue(datum.values[item.key] ?? 0)} {unit}
          </Typography>
          {series.length > 1 && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {item.label}
            </Typography>
          )}
        </Box>
      ))}
    </Paper>
  );
}

/**
 * Horizontal bars, one row per employee, project or skill; several series stack (part of a
 * whole). Marks follow the dataviz specs: bars at most 24px thick with a 4px rounded end, a 2px
 * surface gap between stacked segments, hairline gridlines and a legend for two or more series.
 * The chart pictures the table that always sits beside it (UI08), so it shows at most `maxBars`
 * rows, the largest first. A single bar compares nothing, so a one-series chart needs at least two
 * rows to appear; the table then carries the figure alone. A stacked bar still shows one row's
 * split by type.
 */
export function HorizontalBarChart({
  title,
  data,
  series,
  unit,
  formatValue,
  maxBars = 10,
}: {
  /** Names the chart for screen readers. */
  title: string;
  data: readonly ChartDatum[];
  series: readonly ChartSeries[];
  unit: string;
  formatValue: (value: number) => string;
  maxBars?: number;
}) {
  const vars = useThemeVars();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const stacked = series.length > 1;
  const plotted = data.filter((datum) => total(datum, series) > 0);
  if (plotted.length < (stacked ? 1 : 2)) return null;

  const bars = [...plotted].sort((a, b) => total(b, series) - total(a, series)).slice(0, maxBars);
  const height = bars.length * ROW_HEIGHT + AXIS_BAND;
  const ticks = axisTicks(Math.max(...bars.map((datum) => total(datum, series))));
  const muted = vars.palette.text.secondary;
  const hairline = vars.palette.divider;

  return (
    <Box component="figure" aria-label={title} sx={{ m: 0 }}>
      {stacked && (
        <Box
          component="ul"
          aria-label="Legend"
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, listStyle: 'none', p: 0, m: 0, mb: 1 }}
        >
          {series.map((item) => (
            <Box
              component="li"
              key={item.key}
              sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
            >
              <Swatch colour={item.colour} shape="box" />
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {item.label}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 640, height }}>
        <BarChart
          data={bars}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
          barSize={BAR_SIZE}
        >
          <CartesianGrid horizontal={false} stroke={hairline} />
          <XAxis
            type="number"
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            // Whole, round hours read cleanly; exact figures are in the table and the tooltip.
            ticks={ticks}
            domain={[0, ticks.at(-1) ?? 1]}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={LABEL_WIDTH}
            tick={{ fill: muted, fontSize: 13 }}
            tickFormatter={truncate}
            tickLine={false}
            axisLine={{ stroke: hairline }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: vars.palette.action.hover }}
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                payload={payload}
                series={series}
                unit={unit}
                formatValue={formatValue}
              />
            )}
          />
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={(datum: ChartDatum) => datum.values[item.key] ?? 0}
              name={item.label}
              fill={item.colour}
              stackId={stacked ? 'total' : undefined}
              // The data end is rounded; the baseline end stays square.
              radius={index === series.length - 1 ? [0, 4, 4, 0] : 0}
              stroke={stacked ? vars.palette.background.paper : undefined}
              strokeWidth={stacked ? 2 : 0}
              activeBar={{ fillOpacity: 0.85 }}
              isAnimationActive={!reduceMotion}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      {plotted.length > bars.length && (
        <Typography component="figcaption" variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
          Showing the top {bars.length} of {plotted.length}. The table lists them all.
        </Typography>
      )}
    </Box>
  );
}
