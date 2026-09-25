import { PAGINATION } from '@matz/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { DataTable, type Column } from './DataTable';

/** A column; one with `sortValue` can be sorted by clicking its header. */
export interface LocalColumn<T> extends Omit<Column<T>, 'sortField'> {
  sortValue?: (row: T) => string | number;
}

const byText = new Intl.Collator('en', { sensitivity: 'base', numeric: true }).compare;

function compare(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number' ? a - b : byText(String(a), String(b));
}

/**
 * A table for data that arrives whole, such as a report (the readable twin of its chart, UI08) or
 * a team's members. Paging and sorting happen in the browser, 25 rows per page by default (UI07);
 * use DataTable for lists the server pages.
 */
export function LocalDataTable<T>({
  caption,
  columns,
  rows,
  isLoading = false,
  getRowId,
  emptyMessage,
  defaultSort,
}: {
  caption: string;
  columns: readonly LocalColumn<T>[];
  /** Undefined while the report loads. */
  rows: readonly T[] | undefined;
  isLoading?: boolean;
  getRowId: (row: T) => string;
  emptyMessage: ReactNode;
  /** A column id, with a leading "-" for descending. */
  defaultSort: string;
}) {
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGINATION.defaultPageSize);

  const sorted = useMemo(() => {
    const column = columns.find((candidate) => candidate.id === sort.replace(/^-/, ''));
    const value = column?.sortValue;
    if (!rows || !value) return rows;
    const direction = sort.startsWith('-') ? -1 : 1;
    return [...rows].sort((a, b) => direction * compare(value(a), value(b)));
  }, [columns, rows, sort]);

  // New filters can shrink the report below the page being shown.
  const total = rows?.length ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, lastPage);

  return (
    <DataTable
      caption={caption}
      columns={columns.map((column) => ({
        ...column,
        sortField: column.sortValue ? column.id : undefined,
      }))}
      rows={sorted?.slice((current - 1) * pageSize, current * pageSize)}
      isLoading={isLoading}
      getRowId={getRowId}
      emptyMessage={emptyMessage}
      sort={sort}
      onSortChange={(next) => {
        setSort(next);
        setPage(1);
      }}
      page={current}
      pageSize={pageSize}
      totalItems={total}
      onPageChange={setPage}
      onPageSizeChange={(next) => {
        setPageSize(next);
        setPage(1);
      }}
    />
  );
}
