import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Button } from '@cognite/aura/components/button';
import { Card, CardContent } from '@cognite/aura/components/card';
import { Search } from '@cognite/aura/components/search';
import { Skeleton } from '@cognite/aura/components/skeleton';

import { DataTable, type Column } from './DataTable';

import type { ListStorage } from '@/cdf/useListStorage';

const SELECTED_ROW_CLASS = 'bg-muted-background';
const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];

type ListPanelProps<T> = {
  /** Plural name used in labels, e.g. "time series". */
  noun: string;
  list: ListStorage<T>;
  search: string;
  onSearch: (search: string) => void;
  columns: Column<T>[];
  getKey: (row: T) => string;
  isSelected: (row: T) => boolean;
};

/** A searchable list that loads one page at a time. The search and the paging both happen on the server. */
export function ListPanel<T>({ noun, list, search, onSearch, columns, getKey, isSelected }: ListPanelProps<T>) {
  return (
    <section aria-label={`List of ${noun}`}>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <Search
            aria-label={`Search ${noun}`}
            placeholder="Search by name or description"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            onClear={() => onSearch('')}
          />
          <Body noun={noun} list={list} hasSearch={search.trim() !== ''} columns={columns} getKey={getKey} isSelected={isSelected} />
        </CardContent>
      </Card>
    </section>
  );
}

type BodyProps<T> = Pick<ListPanelProps<T>, 'noun' | 'list' | 'columns' | 'getKey' | 'isSelected'> & { hasSearch: boolean };

function Body<T>({ noun, list, hasSearch, columns, getKey, isSelected }: BodyProps<T>) {
  if (list.status === 'loading' || list.status === 'idle') {
    return (
      <div role="status" aria-label={`Loading ${noun}`} className="flex flex-col gap-2">
        {SKELETON_ROWS.map((row) => (
          <Skeleton key={row} className="h-8 w-full" />
        ))}
      </div>
    );
  }

  if (list.status === 'error') {
    return (
      <Alert variant="error">
        <AlertDescription>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{`Could not load the ${noun}.`}</span>
            <Button variant="outline" size="sm" onClick={list.retry}>
              Retry
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  // While a new search loads the previous results stay put, dimmed: no skeleton, no layout jump.
  return (
    <div
      role="group"
      aria-label="Results"
      aria-busy={list.isRefreshing}
      className={list.isRefreshing ? 'flex flex-col gap-3 opacity-60 transition-opacity' : 'flex flex-col gap-3 transition-opacity'}
    >
      <div className="max-h-[60vh] overflow-y-auto">
        <DataTable
          caption={noun}
          rows={list.items}
          getKey={getKey}
          getRowClassName={(row) => (isSelected(row) ? SELECTED_ROW_CLASS : undefined)}
          emptyMessage={hasSearch ? `No ${noun} match your search.` : `No ${noun} found.`}
          columns={columns}
        />
      </div>
      {list.limited ? (
        <p className="text-sm text-muted-foreground">Showing the best matches only. Refine your search to narrow them down.</p>
      ) : null}
      {list.canLoadMore ? (
        <Button variant="outline" size="sm" disabled={list.isLoadingMore} onClick={list.loadMore} className="self-start">
          {list.isLoadingMore ? 'Loading more…' : 'Load more'}
        </Button>
      ) : null}
    </div>
  );
}
