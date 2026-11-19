import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { ENTRY_STATUS_LABELS, ENTRY_TYPE_LABELS, usesStatus, type LogEntryDto } from '@matz/shared';
import { RowActionsMenu, type RowAction } from '../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { formatHours, formatTimeRange } from '../../utils/format/format';
import { useEntryTypeColour } from '../reports/chart-colours';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';

/**
 * The day's entries as a compact list that reads well on a phone (EMP05, EMP12). A bar in the
 * entry type's colour starts each row; the type is also written out, never shown by colour alone.
 */
export function EntryList({
  entries,
  actionsFor,
}: {
  entries: readonly LogEntryDto[];
  actionsFor: (entry: LogEntryDto) => RowAction[];
}) {
  const colourFor = useEntryTypeColour();
  return (
    <List disablePadding aria-label="Today's entries">
      {entries.map((entry, index) => {
        const timeRange = formatTimeRange(entry.startTime, entry.endTime);
        const reference = entry.project?.name ?? entry.skill?.name;
        const TypeIcon = ENTRY_TYPE_ICONS[entry.entryType];
        return (
          <ListItem
            key={entry.id}
            divider={index < entries.length - 1}
            secondaryAction={
              <RowActionsMenu
                label={`Actions for the ${timeRange} entry`}
                actions={actionsFor(entry)}
              />
            }
            sx={{ py: 1.5, alignItems: 'stretch' }}
          >
            <Box
              aria-hidden
              sx={{
                width: 4,
                borderRadius: 4,
                flexShrink: 0,
                mr: 2,
                bgcolor: colourFor(entry.entryType),
              }}
            />
            <Box
              sx={{
                display: 'grid',
                gap: { xs: 0.75, sm: 2 },
                gridTemplateColumns: { xs: '1fr', sm: '112px minmax(0, 1fr) auto' },
                alignItems: 'center',
                width: '100%',
                pr: 5,
              }}
            >
              <Box>
                <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {timeRange}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {formatHours(entry.hours)} hours
                </Typography>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {entry.description}
                </Typography>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}
                >
                  <TypeIcon sx={{ fontSize: 16 }} />
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {ENTRY_TYPE_LABELS[entry.entryType]}
                    {reference && ` · ${reference}`}
                  </Typography>
                </Box>
              </Box>
              <Box>
                {usesStatus(entry.entryType) && (
                  <StatusChip
                    tone={STATUS_TONES.entry[entry.status]}
                    label={ENTRY_STATUS_LABELS[entry.status]}
                  />
                )}
              </Box>
            </Box>
          </ListItem>
        );
      })}
    </List>
  );
}
