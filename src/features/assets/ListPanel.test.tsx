import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Column } from './DataTable';
import { ListPanel } from './ListPanel';

import type { ListStorage } from '@/cdf/useListStorage';

type Row = { id: string; name: string };

const columns: Column<Row>[] = [{ header: 'Name', cell: (row) => row.name }];

describe(ListPanel.name, () => {
  it('shows a loading placeholder while the first page loads', () => {
    // Act
    renderPanel({ list: makeList([], { status: 'loading' }) });

    // Assert
    expect(screen.getByRole('status', { name: 'Loading assets' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the error and retries when asked', async () => {
    // Arrange
    const retry = vi.fn();
    renderPanel({ list: makeList([], { status: 'error', retry }) });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    // Assert
    expect(screen.getByText('Could not load the assets.')).toBeInTheDocument();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('lists the rows of the loaded pages', () => {
    // Act
    renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }]) });

    // Assert
    const rows = within(screen.getByRole('table', { name: 'assets' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(screen.getByRole('cell', { name: 'Alpha' })).toBeInTheDocument();
  });

  it('marks the selected row', () => {
    // Act
    renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }]), isSelected: (row) => row.id === 'b' });

    // Assert
    expect(screen.getByRole('cell', { name: 'Beta' }).closest('tr')).toHaveClass('bg-muted-background');
    expect(screen.getByRole('cell', { name: 'Alpha' }).closest('tr')).not.toHaveClass('bg-muted-background');
  });

  it('says there are none when the list is empty and there is no search', () => {
    // Act
    renderPanel({ list: makeList([]) });

    // Assert
    expect(screen.getByText('No assets found.')).toBeInTheDocument();
  });

  it('says nothing matched when the list is empty because of a search', () => {
    // Act
    renderPanel({ list: makeList([]), search: 'zzz' });

    // Assert
    expect(screen.getByText('No assets match your search.')).toBeInTheDocument();
  });

  describe('more pages', () => {
    it('offers to load more when there is another page, and asks for it when clicked', async () => {
      // Arrange
      const loadMore = vi.fn();
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }], { canLoadMore: true, loadMore }) });

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

      // Assert
      expect(loadMore).toHaveBeenCalledTimes(1);
    });

    it('does not offer more on the last page', () => {
      // Act
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }]) });

      // Assert
      expect(screen.queryByRole('button', { name: /Load more/ })).not.toBeInTheDocument();
    });

    it('disables the button while the next page loads', () => {
      // Act
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }], { canLoadMore: true, isLoadingMore: true }) });

      // Assert
      expect(screen.getByRole('button', { name: 'Loading more…' })).toBeDisabled();
    });
  });

  describe('search', () => {
    it('passes the text the user types, and clears it', async () => {
      // Arrange
      const onSearch = vi.fn();
      renderPanel({ onSearch, search: 'a' });

      // Act
      await userEvent.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'b');
      await userEvent.click(screen.getByRole('button', { name: /clear/i }));

      // Assert
      expect(onSearch).toHaveBeenCalledWith('ab');
      expect(onSearch).toHaveBeenLastCalledWith('');
    });

    it('says when the search only shows the best matches, so more may exist', () => {
      // Act
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }], { limited: true }), search: 'a' });

      // Assert
      expect(screen.getByText('Showing the best matches only. Refine your search to narrow them down.')).toBeInTheDocument();
    });

    it('keeps the previous results on screen, marked busy and dimmed, while a new search loads', () => {
      // Act
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }], { isRefreshing: true }) });

      // Assert
      const frame = screen.getByRole('group', { name: 'Results' });
      expect(frame).toHaveAttribute('aria-busy', 'true');
      expect(frame).toHaveClass('opacity-60');
      expect(screen.getByRole('cell', { name: 'Alpha' })).toBeInTheDocument();
    });

    it('is not busy when nothing is loading', () => {
      // Act
      renderPanel({ list: makeList([{ id: 'a', name: 'Alpha' }]) });

      // Assert
      expect(screen.getByRole('group', { name: 'Results' })).toHaveAttribute('aria-busy', 'false');
    });
  });
});

type Overrides = {
  list?: ListStorage<Row>;
  search?: string;
  onSearch?: (search: string) => void;
  isSelected?: (row: Row) => boolean;
};

function renderPanel({ list = makeList([]), search = '', onSearch = () => undefined, isSelected = () => false }: Overrides = {}) {
  return render(
    <ListPanel noun="assets" list={list} search={search} onSearch={onSearch} columns={columns} getKey={(row) => row.id} isSelected={isSelected} />
  );
}

function makeList(items: Row[], overrides: Partial<ListStorage<Row>> = {}): ListStorage<Row> {
  return {
    status: 'ready',
    items,
    canLoadMore: false,
    isLoadingMore: false,
    isRefreshing: false,
    limited: false,
    loadMore: () => undefined,
    retry: () => undefined,
    ...overrides,
  };
}
