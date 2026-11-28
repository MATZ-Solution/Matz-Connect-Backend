import FilterAltOffOutlined from '@mui/icons-material/FilterAltOffOutlined';
import FilterListRounded from '@mui/icons-material/FilterListRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { EntityRef } from '@matz/shared';
import { useState } from 'react';
import { DateRangeFilter, FilterSelect, ListToolbar } from '../../components/data/ListToolbar';
import { RowActionsMenu } from '../../components/data/RowActionsMenu';
import { PageHeader } from '../../components/layout/PageHeader';
import { useListParams } from '../../hooks/useListParams';
import { useAppSettings } from '../../hooks/useAppSettings';
import { EntryTable, entryLabel } from './EntryTable';
import { OWN_ENTRIES, useEntries, useEntryFilters } from '../../api/hooks/entries.api';
import { useEntryEditing } from './useEntryEditing';

const FILTERS = ['from', 'to', 'projectId', 'skillId'] as const;
const LOCKED_HINT =
  'Entries can only be changed on the day they were logged. Ask an Admin to correct it.';

const toOptions = (refs: readonly EntityRef[] | undefined) =>
  (refs ?? []).map((ref) => ({ value: ref.id, label: ref.name }));

/** My History (EMP13–EMP15): only the caller's own entries, filterable, 25 per page (UI07). */
export function HistoryPage() {
  const settings = useAppSettings();
  const list = useListParams(FILTERS, { sort: '-date' });
  const entries = useEntries(OWN_ENTRIES, list.query);
  const filters = useEntryFilters();
  const editing = useEntryEditing(settings.data?.companyTimezone);
  const { from, to, projectId, skillId } = list.filters;
  const isFiltered = Boolean(from || to || projectId || skillId);
  // DEC-047: on a phone the filters open on request, so the entries come first.
  const theme = useTheme();
  const onPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const inUse = [from || to, projectId, skillId].filter(Boolean).length;

  return (
    <>
      <PageHeader
        title="My history"
        description={
          onPhone
            ? undefined
            : 'Everything you have logged. Entries can be changed on the day they were logged.'
        }
      />
      <Paper variant="outlined">
        {onPhone && (
          <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<FilterListRounded />}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {inUse > 0 ? `Filter (${inUse})` : 'Filter'}
            </Button>
          </Box>
        )}
        {(!onPhone || filtersOpen) && (
          <ListToolbar pairsOnPhone>
            <DateRangeFilter
              from={from}
              to={to}
              onFromChange={(value) => list.setFilter('from', value)}
              onToChange={(value) => list.setFilter('to', value)}
            />
            <FilterSelect
              label="Project"
              value={projectId}
              options={toOptions(filters.data?.projects)}
              onChange={(value) => list.setFilter('projectId', value)}
            />
            <FilterSelect
              label="Skill"
              value={skillId}
              options={toOptions(filters.data?.skills)}
              onChange={(value) => list.setFilter('skillId', value)}
            />
            {isFiltered && (
              <Button startIcon={<FilterAltOffOutlined />} onClick={list.clearFilters}>
                Clear filters
              </Button>
            )}
          </ListToolbar>
        )}
        <EntryTable
          caption="My entries"
          list={list}
          entries={entries}
          emptyMessage={
            isFiltered ? 'No entries match these filters.' : 'You have not logged any entries yet.'
          }
          rowActions={(entry) =>
            entry.editable ? (
              <RowActionsMenu
                label={`Actions for ${entryLabel(entry)}`}
                actions={editing.actionsFor(entry)}
              />
            ) : (
              <Tooltip title={LOCKED_HINT}>
                {/* A plain <svg> takes no focus, so without tabIndex the hint would never
                    reach a keyboard user; the span also gives the tooltip a stable anchor. */}
                <Box
                  component="span"
                  tabIndex={0}
                  aria-label="Locked"
                  sx={{ display: 'inline-flex' }}
                >
                  <LockOutlined fontSize="small" sx={{ color: 'text.disabled', mr: 1 }} />
                </Box>
              </Tooltip>
            )
          }
        />
      </Paper>
      {editing.dialogs}
    </>
  );
}
