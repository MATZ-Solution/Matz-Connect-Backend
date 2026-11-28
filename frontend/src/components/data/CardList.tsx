import SwapVertRounded from '@mui/icons-material/SwapVertRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Fragment, type ReactNode } from 'react';
import { EmptyState } from '../feedback/EmptyState';
import type { Column, RowGroups } from './DataTable';

const SKELETON_CARDS = 3;
const CARD = { border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, minWidth: 0 } as const;
const LIST = {
  listStyle: 'none',
  m: 0,
  p: 0,
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: 'minmax(0, 1fr)',
} as const;

/** Rows already split into their groups. */
export type GroupedRows<T> = RowGroups<T> & {
  runs: readonly { key: string; rows: readonly T[]; partial: boolean }[];
};

/** DEC-047: compact cards under a heading for each group, e.g. a day and its total. */
function GroupedCards<T>({
  caption,
  grouped,
  getRowId,
  sort,
  onSortChange,
  rowActions,
}: {
  caption: string;
  grouped: GroupedRows<T>;
  getRowId: (row: T) => string;
  sort: string | undefined;
  onSortChange: ((sort: string) => void) | undefined;
  rowActions: ((row: T) => ReactNode) | undefined;
}) {
  const descending = sort?.startsWith('-') ?? false;
  return (
    <Box sx={{ p: 1.5 }}>
      {onSortChange && sort !== undefined && (
        <Button
          size="small"
          startIcon={<SwapVertRounded />}
          onClick={() => onSortChange(descending ? sort.slice(1) : `-${sort}`)}
          sx={{ mb: 1 }}
        >
          {descending ? grouped.order.descending : grouped.order.ascending}
        </Button>
      )}
      <Box component="ul" aria-label={caption} sx={LIST}>
        {grouped.runs.map((run, index) => (
          <Box component="li" key={`${run.key}-${index}`} sx={{ minWidth: 0 }}>
            <Box sx={{ mb: 0.75, px: 0.5 }}>{grouped.heading(run.rows, run.partial)}</Box>
            <Box component="ul" sx={{ ...LIST, gap: 1 }}>
              {run.rows.map((row) => (
                <Box component="li" key={getRowId(row)} sx={CARD}>
                  {grouped.card(row, rowActions?.(row))}
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Sorting without header cells to click: one choice per sortable column and direction. */
function SortBy<T>({
  columns,
  sort,
  onSortChange,
}: {
  columns: readonly Column<T>[];
  sort: string;
  onSortChange: (sort: string) => void;
}) {
  const sortable = columns.filter((column) => column.sortField !== undefined);
  if (sortable.length === 0) return null;
  const options = sortable.flatMap((column) => {
    const field = column.sortField ?? column.id;
    return [
      { value: field, label: `${column.header}, ascending` },
      { value: `-${field}`, label: `${column.header}, descending` },
    ];
  });

  return (
    <TextField
      select
      size="small"
      label="Sort by"
      value={options.some((option) => option.value === sort) ? sort : ''}
      onChange={(event) => onSortChange(event.target.value)}
      fullWidth
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

/** A card's values, each beside its column's name. */
function Details<T>({ row, columns }: { row: T; columns: readonly Column<T>[] }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        mt: 1,
        display: 'grid',
        rowGap: 0.75,
        columnGap: 1.5,
        gridTemplateColumns: 'minmax(0, auto) minmax(0, 1fr)',
        alignItems: 'center',
      }}
    >
      {columns.map((column) => {
        // A long value gets its own line under its name, the full width of the card.
        const block = column.onPhone === 'block';
        return (
          <Fragment key={column.id}>
            <Typography
              component="dt"
              variant="body2"
              sx={{ color: 'text.secondary', ...(block && { gridColumn: '1 / -1' }) }}
            >
              {column.header}
            </Typography>
            <Box
              component="dd"
              sx={{
                m: 0,
                minWidth: 0,
                overflowWrap: 'anywhere',
                ...(block
                  ? { gridColumn: '1 / -1', mt: -0.5 }
                  : { justifySelf: 'end', textAlign: 'right' }),
              }}
            >
              {column.render(row)}
            </Box>
          </Fragment>
        );
      })}
    </Box>
  );
}

/**
 * The phone form of a table (DEC-042): one column of cards, each value beside its column's name,
 * so nothing is ever off the side of the screen.
 */
export function CardList<T>({
  caption,
  columns,
  rows,
  getRowId,
  emptyMessage,
  isLoading,
  sort,
  onSortChange,
  rowActions,
  grouped,
}: {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[] | undefined;
  getRowId: (row: T) => string;
  emptyMessage: ReactNode;
  isLoading: boolean;
  sort?: string | undefined;
  onSortChange?: ((sort: string) => void) | undefined;
  rowActions?: ((row: T) => ReactNode) | undefined;
  grouped?: GroupedRows<T> | undefined;
}) {
  if (isLoading && !rows) {
    return (
      <Box role="status" aria-label="Loading" sx={{ p: 1.5 }}>
        {Array.from({ length: SKELETON_CARDS }, (_, index) => (
          <Skeleton key={index} height={96} />
        ))}
      </Box>
    );
  }
  if (!rows || rows.length === 0) return <EmptyState title={emptyMessage} />;
  if (grouped) {
    return (
      <GroupedCards
        caption={caption}
        grouped={grouped}
        getRowId={getRowId}
        sort={sort}
        onSortChange={onSortChange}
        rowActions={rowActions}
      />
    );
  }

  const [heading, ...details] = columns;
  // Columns a narrow screen would hide are the secondary ones: kept, but folded away.
  const placeOf = (column: Column<T>) => column.onPhone ?? (column.hideBelow ? 'extra' : 'main');
  const main = details.filter((column) => placeOf(column) !== 'extra');
  const extra = details.filter((column) => placeOf(column) === 'extra');

  return (
    <Box sx={{ display: 'grid', gap: 1.5, p: 1.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {onSortChange && sort !== undefined && (
        <SortBy columns={columns} sort={sort} onSortChange={onSortChange} />
      )}
      <Box component="ul" aria-label={caption} sx={LIST}>
        {rows.map((row) => (
          <Box component="li" key={getRowId(row)} sx={CARD}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>
                {heading?.render(row)}
              </Box>
              {rowActions && <Box sx={{ mt: -0.75, mr: -0.75 }}>{rowActions(row)}</Box>}
            </Box>
            <Details row={row} columns={main} />
            {extra.length > 0 && (
              <Box component="details" sx={{ mt: 1 }}>
                <Box
                  component="summary"
                  sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 600, py: 0.5 }}
                >
                  More details
                </Box>
                <Details row={row} columns={extra} />
              </Box>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
