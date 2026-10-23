import { ENTRY_TYPES, isWorkedTime, type EntryType } from '@matz/shared';
import type { ChartPalette } from '../../app/theme';
import { useThemeVars } from '../../app/useThemeVars';

const SLOTS: readonly (keyof ChartPalette)[] = [
  'series1',
  'series2',
  'series3',
  'series4',
  'series5',
];

/**
 * Worked entry types take the categorical slots in ENTRY_TYPES order, so a type keeps its colour
 * in every chart, whatever the data or filters (Project Work blue, Learning orange). Leave/Off is
 * not worked time and is never charted (D17); it appears in the tables.
 */
const SLOT_BY_TYPE = new Map<EntryType, keyof ChartPalette>(
  ENTRY_TYPES.filter(isWorkedTime).map((type, index) => {
    const slot = SLOTS[index];
    if (!slot) throw new Error(`Add a chart colour for the "${type}" entry type`);
    return [type, slot];
  }),
);

/** The chart colour of each entry type, as a theme CSS variable (light and dark schemes). */
export function useEntryTypeColour(): (type: EntryType) => string {
  const vars = useThemeVars();
  return (type) => {
    const slot = SLOT_BY_TYPE.get(type);
    return slot ? vars.palette.chart[slot] : vars.palette.text.disabled;
  };
}
