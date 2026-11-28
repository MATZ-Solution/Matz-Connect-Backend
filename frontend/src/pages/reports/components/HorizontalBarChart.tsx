import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useId } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useThemeVars } from '../../../app/useThemeVars';
import { axisTicks } from '../chart-scale';
import {
  ChartLegend,
  ChartTooltip,
  SeriesGradients,
  seriesGradientUrl,
  type ChartDatum,
  type ChartSeries,
} from './chart-parts';

export type { ChartDatum, ChartSeries };

const BAR_SIZE = 20;
const ROW_HEIGHT = 36;
const AXIS_BAND = 32;
const LABEL_WIDTH = 190;
const LABEL_MAX_CHARS = 28;
/** A phone has less room to give the names. */
const NARROW_LABEL_WIDTH = 120;
const NARROW_LABEL_MAX_CHARS = 16;

const total = (datum: ChartDatum, series: readonly ChartSeries[]) =>
  series.reduce((sum, item) => sum + (datum.values[item.key] ?? 0), 0);

const truncate = (label: string, max: number) =>
  label.length > max ? `${label.slice(0, max - 1)}…` : label;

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
  formatValue,
  maxBars = 10,
}: {
  /** Names the chart for screen readers. */
  title: string;
  data: readonly ChartDatum[];
  series: readonly ChartSeries[];
  formatValue: (value: number) => string;
  maxBars?: number;
}) {
  const vars = useThemeVars();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const narrow = useMediaQuery('(max-width: 599.95px)');
  const labelMax = narrow ? NARROW_LABEL_MAX_CHARS : LABEL_MAX_CHARS;
  const gradientId = useId();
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
      {stacked && <ChartLegend series={series} />}
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 640, height }}>
        <BarChart
          data={bars}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
          barSize={BAR_SIZE}
        >
          <SeriesGradients id={gradientId} series={series} direction="horizontal" />
          <CartesianGrid horizontal={false} stroke={hairline} />
          <XAxis
            type="number"
            tick={{ fill: muted, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            // Whole, round hours read cleanly; exact figures are in the table and the tooltip.
            ticks={ticks}
            tickFormatter={formatValue}
            domain={[0, ticks.at(-1) ?? 1]}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={narrow ? NARROW_LABEL_WIDTH : LABEL_WIDTH}
            tick={{ fill: muted, fontSize: 13 }}
            tickFormatter={(label: string) => truncate(label, labelMax)}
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
                formatValue={formatValue}
              />
            )}
          />
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={(datum: ChartDatum) => datum.values[item.key] ?? 0}
              name={item.label}
              fill={seriesGradientUrl(gradientId, item.key)}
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
