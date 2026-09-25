import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { ENTRY_STATUS_LABELS, ENTRY_TYPE_LABELS, type LogEntryDto } from '@matz/shared';
import { RowActionsMenu, type RowAction } from '../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { formatHours, formatTimeRange } from '../../core/format/format';

/** The day's entries as a compact list that reads well on a phone (EMP05, EMP12). */
export function EntryList({
  entries,
  actionsFor,
}: {
  entries: readonly LogEntryDto[];
  actionsFor: (entry: LogEntryDto) => RowAction[];
}) {
  return (
    <List disablePadding aria-label="Today's entries">
      {entries.map((entry, index) => {
        const timeRange = formatTimeRange(entry.startTime, entry.endTime);
        const reference = entry.project?.name ?? entry.skill?.name;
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
            sx={{ py: 1.5, alignItems: 'flex-start' }}
          >
            <Box
              sx={{
                display: 'grid',
                gap: { xs: 0.75, sm: 2 },
                gridTemplateColumns: { xs: '1fr', sm: '120px 1fr auto' },
                alignItems: 'start',
                width: '100%',
                pr: 5,
              }}
            >
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{timeRange}</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {formatHours(entry.hours)} hours
                </Typography>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={ENTRY_TYPE_LABELS[entry.entryType]}
                  />
                  {reference && <Typography sx={{ fontWeight: 600 }}>{reference}</Typography>}
                </Box>
                <Typography
                  variant="body2"
                  sx={{ mt: 0.5, color: 'text.secondary', overflowWrap: 'anywhere' }}
                >
                  {entry.description}
                </Typography>
              </Box>
              <Box>
                <StatusChip
                  tone={STATUS_TONES.entry[entry.status]}
                  label={ENTRY_STATUS_LABELS[entry.status]}
                />
              </Box>
            </Box>
          </ListItem>
        );
      })}
    </List>
  );
}
