import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DataTable, type Column } from './DataTable';

type Row = { id: string; name: string; size: number };

const columns: Column<Row>[] = [
  { header: 'Name', cell: (row) => row.name },
  { header: 'Size', cell: (row) => row.size },
];

const rows: Row[] = [
  { id: 'a', name: 'Alpha', size: 1 },
  { id: 'b', name: 'Beta', size: 2 },
];

describe(DataTable.name, () => {
  it('renders an accessible table with headers and one row per item', () => {
    // Act
    renderTable();

    // Assert
    const table = screen.getByRole('table', { name: 'Things' });
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Name', 'Size']);
    expect(within(table).getByRole('cell', { name: 'Alpha' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '2' })).toBeInTheDocument();
    expect(within(table).getAllByRole('row')).toHaveLength(3);
  });

  it('shows the empty message instead of a table when there are no rows', () => {
    // Act
    renderTable({ rows: [] });

    // Assert
    expect(screen.getByText('Nothing here.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('right-aligns numeric columns in both the header and the cells', () => {
    // Act
    renderTable({ columns: [{ header: 'Name', cell: (row) => row.name }, { header: 'Size', cell: (row) => row.size, align: 'right' }] });

    // Assert
    expect(screen.getByRole('columnheader', { name: 'Size' })).toHaveClass('text-right');
    expect(screen.getByRole('cell', { name: '2' })).toHaveClass('text-right', 'tabular-nums');
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveClass('text-right');
    expect(screen.getByRole('cell', { name: 'Alpha' })).not.toHaveClass('text-right');
  });

  it('keeps the header in view while scrolling and highlights the row under the pointer', () => {
    // Act
    renderTable();

    // Assert
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('sticky', 'top-0');
    expect(screen.getByRole('cell', { name: 'Alpha' }).closest('tr')).toHaveClass('hover:bg-muted-background-hover');
  });

  it('applies the class returned for a row', () => {
    // Act
    renderTable({ getRowClassName: (row) => (row.id === 'b' ? 'is-selected' : undefined) });

    // Assert
    expect(screen.getByRole('cell', { name: 'Beta' }).closest('tr')).toHaveClass('is-selected');
    expect(screen.getByRole('cell', { name: 'Alpha' }).closest('tr')).not.toHaveClass('is-selected');
  });
});

function renderTable(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  return render(
    <DataTable caption="Things" columns={columns} rows={rows} getKey={(row) => row.id} emptyMessage="Nothing here." {...props} />
  );
}
