import { ADMIN_ENTRY_TYPES, type EntryType } from '@matz/shared';

/**
 * DEC-031: the Admin's two entry types are listed in a report only when some hours were logged
 * against them, so every other report looks exactly as it did before they existed.
 */
export function typesWithHours(
  types: readonly EntryType[],
  rows: readonly { hoursByType: Readonly<Record<EntryType, number>> }[],
): EntryType[] {
  return types.filter(
    (type) =>
      !ADMIN_ENTRY_TYPES.some((adminType) => adminType === type) ||
      rows.some((row) => row.hoursByType[type] > 0),
  );
}
