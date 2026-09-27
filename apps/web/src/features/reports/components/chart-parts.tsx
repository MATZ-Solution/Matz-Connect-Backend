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
