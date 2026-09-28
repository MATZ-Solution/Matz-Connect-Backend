import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { TooltipContentProps } from 'recharts';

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

/**
 * A subtle sheen along each series' own bars, fading toward the baseline: the same colour as the
 * legend and tooltip swatch, just a touch more transparent at the base than at the data end, for
 * depth on an otherwise flat fill. Purely a rendering touch on the mark itself, so identity
 * recognition still rests on the flat swatch colour, never on the gradient (dataviz's "colour
 * follows the entity"). `id` scopes it to one chart instance (usually `useId()`), so several
 * charts on one page never share an SVG gradient id.
 */
export function SeriesGradients({
  id,
  series,
  direction,
}: {
  id: string;
  series: readonly ChartSeries[];
  /** 'horizontal' fades left (base) to right (data end); 'vertical' fades top to bottom. */
  direction: 'horizontal' | 'vertical';
}) {
  const [x2, y2] = direction === 'horizontal' ? [1, 0] : [0, 1];
  return (
    <defs>
      {series.map((item) => (
        <linearGradient
          key={item.key}
          id={seriesGradientId(id, item.key)}
          x1="0"
          y1="0"
          x2={x2}
          y2={y2}
        >
          <stop offset="0" stopColor={item.colour} stopOpacity={0.6} />
          <stop offset="1" stopColor={item.colour} stopOpacity={1} />
        </linearGradient>
      ))}
    </defs>
  );
}

export const seriesGradientId = (id: string, key: string) => `${id}-${key}-fill`;
export const seriesGradientUrl = (id: string, key: string) => `url(#${seriesGradientId(id, key)})`;

/** A mark's colour beside its label: the text itself always wears text colours. */
export function Swatch({ colour, shape }: { colour: string; shape: 'box' | 'line' }) {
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

/** The key to a chart with two or more series, so identity never rests on colour alone. */
export function ChartLegend({ series }: { series: readonly ChartSeries[] }) {
  return (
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
  );
}

/** What a mark stands for when hovered or focused: the datum's label, then each series' value. */
export function ChartTooltip({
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
