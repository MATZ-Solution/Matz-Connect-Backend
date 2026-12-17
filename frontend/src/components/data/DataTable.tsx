import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { ReactNode } from 'react';
import { EmptyState } from '../feedback/EmptyState';
import { ErrorState } from '../feedback/ErrorState';
import { CardList } from './CardList';

/**
 * Figures are short, so their columns stay narrow: tighter sides, and a long heading wraps onto a
 * second line instead of widening the column. Wide reports (one column per entry type) then fit
 * the page instead of scrolling sideways, which also cut a row's highlight in half.
 */
const NUMBER_CELL = { px: 0.75 } as const;
const NUMBER_HEADING = { px: 0.75, whiteSpace: 'normal', minWidth: 56, maxWidth: 104 } as const;

export interface Column<T> {
  id: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Field name the API sorts by; omit for columns that cannot be sorted. */
  sortField?: string;
  align?: 'left' | 'right';
  /** Hides the column on narrow screens to avoid horizontal scrolling. */
  hideBelow?: 'sm' | 'md' | 'xl';
  /**
   * Where the value goes on a phone's card (DEC-042): beside its name, on its own full-width
   * line, or folded under "More details". By default, a column a narrow table hides is folded.
   */
  onPhone?: 'main' | 'block' | 'extra';
  width?: number | string;
  /** What a grouped table shows instead, when the group's own row already says part of it. */
  whenGrouped?: { header: string; render: (row: T) => ReactNode };
}

/** Rows that belong together, e.g. one day's entries, under a row of their own (DEC-046). */
export interface RowGroups<T> {
  /** Neighbouring rows with the same key make one group. */
  key: (row: T) => string;
  /** `partial`: the group may continue on another page. */
  heading: (rows: readonly T[], partial: boolean) => ReactNode;
  /** A phone's compact card for one row. */
  card: (row: T, actions: ReactNode) => ReactNode;
  /** What the phone's order button says for each direction. */
  order: { ascending: string; descending: string };
}

export interface DataTableProps<T> {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[] | undefined;
  getRowId: (row: T) => string;
  emptyMessage: ReactNode;
  isLoading?: boolean;
  /** True while a newer page loads over the current rows. */
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  sort?: string;
  onSortChange?: (sort: string) => void;
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  rowActions?: (row: T) => ReactNode;
  /** Groups the rows of the wide table and keeps its column headings in view. */
  groups?: RowGroups<T> | undefined;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const SKELETON_ROWS = 5;

/** Splits rows into runs of neighbours with the same key; one unnamed run when not grouping. */
function groupRows<T>(rows: readonly T[], key: ((row: T) => string) | undefined) {
  const runs: { key: string; rows: T[] }[] = [];
  for (const row of rows) {
    const name = key?.(row) ?? '';
    const last = runs.at(-1);
    if (last && last.key === name) last.rows.push(row);
    else runs.push({ key: name, rows: [row] });
  }
  return runs;
}

// Only where the table fits without scrolling sideways, which sticking to the window rules out.
const STICKY_HEADING = {
  position: { lg: 'sticky' },
  top: 0,
  zIndex: 2,
  bgcolor: 'background.paper',
} as const;

function responsiveDisplay(hideBelow: Column<unknown>['hideBelow']) {
  return hideBelow ? { display: { xs: 'none', [hideBelow]: 'table-cell' } } : undefined;
}

/**
 * Server-paginated, sortable table with loading, empty and error states (UI06, UI07).
 * Sorting is announced to screen readers through aria-sort on the header cell.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  emptyMessage,
  isLoading = false,
  isFetching = false,
  error,
  onRetry,
  sort,
  onSortChange,
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  rowActions,
  groups,
}: DataTableProps<T>) {
  const sortField = sort?.replace(/^-/, '');
  const sortDirection = sort?.startsWith('-') ? 'desc' : 'asc';
  const columnCount = columns.length + (rowActions ? 1 : 0);
  // DEC-042: on a phone a table becomes one column of cards, so nothing is off screen.
  const theme = useTheme();
  const onPhone = useMediaQuery(theme.breakpoints.down('sm'));

  if (error && !rows) return <ErrorState error={error} onRetry={onRetry} />;

  const shown = groups ? columns.map((column) => ({ ...column, ...column.whenGrouped })) : columns;
  const runs = groupRows(rows ?? [], groups?.key).map((run, index, all) => ({
    ...run,
    // The first and last groups of a page may carry on beyond it.
    partial:
      (index === 0 && page > 1) || (index === all.length - 1 && page * pageSize < totalItems),
  }));
  const dataRow = (row: T) => (
    <TableRow key={getRowId(row)} hover>
      {shown.map((column) => (
        <TableCell
          key={column.id}
          align={column.align}
          sx={{
            ...(column.align === 'right' && NUMBER_CELL),
            ...responsiveDisplay(column.hideBelow),
          }}
        >
          {column.render(row)}
        </TableCell>
      ))}
      {rowActions && <TableCell align="right">{rowActions(row)}</TableCell>}
    </TableRow>
  );

  return (
    <Box sx={{ position: 'relative' }}>
      {isFetching && !isLoading && (
        <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} aria-hidden />
      )}
      {onPhone ? (
        <CardList
          caption={caption}
          columns={columns}
          rows={rows}
          getRowId={getRowId}
          emptyMessage={emptyMessage}
          isLoading={isLoading}
          sort={sort}
          onSortChange={onSortChange}
          rowActions={rowActions}
          grouped={groups && { ...groups, runs }}
        />
      ) : (
        /* A wide table scrolls inside its card on small tablets. Positioned, so that the screen-reader-only
          header text (absolutely placed) is clipped here too instead of widening the page. */
        <TableContainer
          sx={{ position: 'relative', ...(groups && { overflowX: { lg: 'visible' } }) }}
        >
          <Table aria-label={caption} size="medium">
            <TableHead>
              <TableRow>
                {shown.map((column) => {
                  const active = column.sortField !== undefined && column.sortField === sortField;
                  return (
                    <TableCell
                      key={column.id}
                      align={column.align}
                      sortDirection={active ? sortDirection : false}
                      sx={{
                        width: column.width,
                        ...(column.align === 'right' && NUMBER_HEADING),
                        ...(groups && STICKY_HEADING),
                        ...responsiveDisplay(column.hideBelow),
                      }}
                    >
                      {column.sortField && onSortChange ? (
                        <TableSortLabel
                          active={active}
                          direction={active ? sortDirection : 'asc'}
                          onClick={() => {
                            const field = column.sortField ?? column.id;
                            onSortChange(active && sortDirection === 'asc' ? `-${field}` : field);
                          }}
                        >
                          {column.header}
                        </TableSortLabel>
                      ) : (
                        column.header
                      )}
                    </TableCell>
                  );
                })}
                {rowActions && (
                  <TableCell align="right" sx={{ width: 64, ...(groups && STICKY_HEADING) }}>
                    <Box component="span" sx={visuallyHidden}>
                      Actions
                    </Box>
                  </TableCell>
                )}
              </TableRow>
            </TableHead>
            {groups && runs.length > 0 ? (
              runs.map((run, index) => (
                <TableBody key={`${run.key}-${index}`}>
                  <TableRow>
                    <TableCell
                      component="th"
                      scope="rowgroup"
                      colSpan={columnCount}
                      sx={{ bgcolor: 'action.hover', py: 1 }}
                    >
                      {groups.heading(run.rows, run.partial)}
                    </TableCell>
                  </TableRow>
                  {run.rows.map(dataRow)}
                </TableBody>
              ))
            ) : (
              <TableBody>
                {isLoading && !rows ? (
                  <TableRow>
                    <TableCell colSpan={columnCount} sx={{ p: 0 }}>
                      <Box role="status" aria-label="Loading" sx={{ px: 2, py: 1 }}>
                        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                          <Skeleton key={index} height={40} />
                        ))}
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : rows && rows.length > 0 ? (
                  rows.map(dataRow)
                ) : (
                  <TableRow>
                    <TableCell colSpan={columnCount} sx={{ borderBottom: 0 }}>
                      <EmptyState title={emptyMessage} />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            )}
          </Table>
        </TableContainer>
      )}
      {totalItems > 0 && (
        <TablePagination
          component="div"
          count={totalItems}
          page={page - 1}
          rowsPerPage={pageSize}
          rowsPerPageOptions={PAGE_SIZE_OPTIONS}
          onPageChange={(_event, nextPage) => onPageChange(nextPage + 1)}
          onRowsPerPageChange={(event) => onPageSizeChange(Number(event.target.value))}
          // A phone has room for the page figures and both arrows only.
          sx={{
            '& .MuiTablePagination-selectLabel, & .MuiTablePagination-input': {
              display: { xs: 'none', sm: 'flex' },
            },
            '& .MuiTablePagination-toolbar': { px: { xs: 1, sm: 2 } },
          }}
        />
      )}
    </Box>
  );
}

// Text for screen readers only. Sizes are strings on purpose: in `sx`, a number from 0 to 1 means a
// percentage, so `width: 1` would be 100% wide and push the page sideways on phones (NFR15).
const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;
