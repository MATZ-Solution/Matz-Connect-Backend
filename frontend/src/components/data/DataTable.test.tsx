import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('DataTable on a phone: one column of cards, nothing off screen (DEC-042)', () => {
  const cards: Column<Row & { hours: string }>[] = [
    { id: 'name', header: 'Name', sortField: 'name', render: (row) => row.name },
    { id: 'hours', header: 'Duration', sortField: 'hours', render: (row) => row.hours },
  ];
  const rows = [
    { id: '1', name: 'Research', hours: '1h 30m' },
    { id: '2', name: 'MERN Stack', hours: '45m' },
  ];

  const onPhone = () =>
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('max-width:599.95px'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

  afterEach(() => vi.unstubAllGlobals());

  const show = (onSortChange = vi.fn()) => {
    onPhone();
    render(
      <DataTable
        {...baseProps}
        columns={cards}
        rows={rows}
        totalItems={2}
        sort="name"
        onSortChange={onSortChange}
        rowActions={(row) => <button type="button">Actions for {row.name}</button>}
      />,
    );
    return onSortChange;
  };

  it('shows each row as a card with every value labelled, instead of a table', () => {
    show();

    expect(screen.queryByRole('table')).toBeNull();
    const items = within(screen.getByRole('list', { name: 'Teams' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Research');
    expect(items[0]).toHaveTextContent('Duration');
    expect(items[0]).toHaveTextContent('1h 30m');
    expect(within(items[1]!).getByRole('button', { name: 'Actions for MERN Stack' })).toBeVisible();
  });

  it('can still be sorted, with a "Sort by" choice', async () => {
    const onSortChange = show();

    await userEvent.click(screen.getByRole('combobox', { name: /Sort by/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Duration, descending' }));

    expect(onSortChange).toHaveBeenCalledWith('-hours');
  });

  it('keeps the secondary columns under "More details", so cards stay short', async () => {
    onPhone();
    render(
      <DataTable
        {...baseProps}
        columns={[
          ...cards,
          { id: 'extra', header: 'Meeting', hideBelow: 'md', render: () => '3h' },
        ]}
        rows={rows.slice(0, 1)}
        totalItems={1}
      />,
    );

    const card = within(screen.getByRole('list', { name: 'Teams' })).getByRole('listitem');
    expect(within(card).getByText('1h 30m')).toBeVisible();
    expect(within(card).getByText('3h')).not.toBeVisible();

    await userEvent.click(within(card).getByText('More details'));

    expect(within(card).getByText('3h')).toBeVisible();
  });

  it('can keep a column in view that a narrow table would hide', () => {
    onPhone();
    render(
      <DataTable
        {...baseProps}
        columns={[
          ...cards,
          {
            id: 'note',
            header: 'Note',
            hideBelow: 'sm',
            onPhone: 'block',
            render: () => 'Built it',
          },
        ]}
        rows={rows.slice(0, 1)}
        totalItems={1}
      />,
    );

    expect(screen.getByText('Built it')).toBeVisible();
    expect(screen.queryByText('More details')).toBeNull();
  });
});
