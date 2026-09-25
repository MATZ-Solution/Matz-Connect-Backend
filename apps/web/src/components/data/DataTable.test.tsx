import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from './DataTable';

interface Row {
  id: string;
  name: string;
}

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', sortField: 'name', render: (row) => row.name },
];

const baseProps = {
  caption: 'Teams',
  columns,
  getRowId: (row: Row) => row.id,
  emptyMessage: 'No teams yet.',
  page: 1,
  pageSize: 25,
  totalItems: 0,
  onPageChange: vi.fn(),
  onPageSizeChange: vi.fn(),
};

describe('DataTable (UI06, UI07)', () => {
  it('shows a loading state while data loads', () => {
    render(<DataTable {...baseProps} rows={undefined} isLoading />);
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
  });

  it('explains what to do when there is nothing to show', () => {
    render(<DataTable {...baseProps} rows={[]} />);
    expect(screen.getByText('No teams yet.')).toBeInTheDocument();
  });

  it('shows the error with a retry action', async () => {
    const onRetry = vi.fn();
    render(
      <DataTable {...baseProps} rows={undefined} error={new Error('Boom')} onRetry={onRetry} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders rows and asks to sort by a column when its header is clicked', async () => {
    const onSortChange = vi.fn();
    render(
      <DataTable
        {...baseProps}
        rows={[{ id: '1', name: 'Research' }]}
        totalItems={1}
        sort="name"
        onSortChange={onSortChange}
      />,
    );

    const table = screen.getByRole('table', { name: 'Teams' });
    expect(within(table).getByText('Research')).toBeInTheDocument();

    await userEvent.click(within(table).getByRole('button', { name: 'Name' }));
    expect(onSortChange).toHaveBeenCalledWith('-name');
  });
});
