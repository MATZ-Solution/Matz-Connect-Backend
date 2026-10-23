import type { SaveEntryResponse } from '@matz/shared';
import type { AlertColor } from '@mui/material/Alert';
import { formatHours } from '../../utils/format/format';

/** The confirmation after saving an entry, including any D03 warning (UI04). */
export function savedMessage(
  prefix: string,
  result: SaveEntryResponse,
): { message: string; severity: AlertColor } {
  const saved = `${prefix}: ${formatHours(result.data.hours)} hours.`;
  const [warning] = result.meta.warnings;
  return warning
    ? { message: `${saved} ${warning.message}`, severity: 'warning' }
    : { message: saved, severity: 'success' };
}
