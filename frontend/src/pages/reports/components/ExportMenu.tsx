import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import {
  EXPORT_FORMATS,
  EXPORT_FORMAT_LABELS,
  EXPORT_KIND_LABELS,
  type ExportFormat,
  type ExportKind,
} from '@matz/shared';
import { useId, useState } from 'react';
import { useNotify } from '../../../components/feedback/Notifier';
import { errorMessage } from '../../../api/api-error';
import { useExportReport, type ReportFilters } from '../../../api/hooks/reports.api';

/**
 * D19, TL05, ADM03: export the view on screen, with the same filters, to CSV or Excel. The server
 * limits the file to the data the user may see.
 */
export function ExportMenu({ kind, filters }: { kind: ExportKind; filters: ReportFilters }) {
  const notify = useNotify();
  const exportReport = useExportReport();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();

  const download = (format: ExportFormat) => {
    setAnchor(null);
    exportReport.mutate(
      { kind, format, filters },
      { onError: (error) => notify(errorMessage(error), 'error') },
    );
  };

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        startIcon={<FileDownloadOutlined />}
        loading={exportReport.isPending}
        aria-label={`Export ${EXPORT_KIND_LABELS[kind].toLowerCase()}`}
        aria-haspopup="menu"
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Export
      </Button>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {EXPORT_FORMATS.map((format) => (
          <MenuItem key={format} onClick={() => download(format)}>
            {EXPORT_FORMAT_LABELS[format]}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
