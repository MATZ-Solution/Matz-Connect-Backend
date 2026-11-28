import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ExportKind } from '@matz/shared';
import { useId, type ReactNode } from 'react';
import type { ReportFilters } from '../../../api/hooks/reports.api';
import { DataDisclosure } from '../../../components/data/DataDisclosure';
import { ExportMenu } from './ExportMenu';

/**
 * One report view: its title, an export of exactly this view (D19), then a chart and, folded
 * away, the table that carries the same figures (UI08, DEC-058).
 */
export function ReportCard({
  title,
  description,
  exportKind,
  filters,
  chart,
  tableOpen,
  children,
}: {
  title: string;
  description?: ReactNode;
  exportKind?: ExportKind;
  /** What an export would be limited to; only needed together with `exportKind`. */
  filters?: ReportFilters;
  chart?: ReactNode;
  /** Show the table straight away, when there is too little for the chart to show. */
  tableOpen?: boolean;
  /** The table. */
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <Paper variant="outlined" component="section" aria-labelledby={titleId}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          p: 2.5,
        }}
      >
        <Box sx={{ minWidth: 0, flex: '1 1 280px' }}>
          <Typography variant="h3" component="h2" id={titleId}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
              {description}
            </Typography>
          )}
        </Box>
        {exportKind && filters && <ExportMenu kind={exportKind} filters={filters} />}
      </Box>
      {chart && <Box sx={{ px: 2.5, pb: 2.5 }}>{chart}</Box>}
      {children && <DataDisclosure open={tableOpen}>{children}</DataDisclosure>}
    </Paper>
  );
}
