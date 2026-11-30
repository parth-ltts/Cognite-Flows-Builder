import { keepPreviousData, useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';

import type { PageRequest } from './CatalogService';
import { useServices } from './cdfServices';
import type { CdfActivity, CdfAsset, CdfTimeSeries, Page } from './types';

import { useDebouncedValue } from '@/lib/useDebouncedValue';

export type ListStorage<T> = {
  /** `idle` while the list is not the one on screen. */
  status: 'idle' | 'loading' | 'error' | 'ready';
  /** Every page loaded so far, in the order CDF returned them. */
  items: T[];
  canLoadMore: boolean;
  isLoadingMore: boolean;
  /** True while a new search loads and the previous results are still shown. */
  isRefreshing: boolean;
  /** A search that filled a whole page: there may be more matches than shown. */
  limited: boolean;
  loadMore: () => void;
  retry: () => void;
};

/** Typing fires a request per keystroke otherwise; the list follows the text once it has settled. */
export const SEARCH_DEBOUNCE_MS = 300;

type ListOptions<T> = {
  scope: string;
  name: string;
  fetchPage: (request: PageRequest) => Promise<Page<T>>;
  search: string;
  enabled: boolean;
};

function useList<T>({ scope, name, fetchPage, search, enabled }: ListOptions<T>): ListStorage<T> {
  const settled = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  const query = useInfiniteQuery<Page<T>, Error, InfiniteData<Page<T>, string | null>, readonly unknown[], string | null>({
    queryKey: ['cdf-list', scope, name, settled],
    queryFn: ({ pageParam }) => fetchPage({ search: settled, cursor: pageParam }),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled,
    // A new search keeps the old results on screen until it answers: no flash of an empty list.
    placeholderData: keepPreviousData,
  });

  const pages = query.data?.pages ?? [];
  const status = !enabled ? 'idle' : query.status === 'pending' ? 'loading' : query.status === 'error' ? 'error' : 'ready';

  return {
    status,
    items: pages.flatMap((page) => page.items),
    canLoadMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    isRefreshing: query.isFetching && !query.isFetchingNextPage && query.data !== undefined,
    limited: pages[pages.length - 1]?.limited ?? false,
    loadMore: () => void query.fetchNextPage(),
    retry: () => void query.refetch(),
  };
}

export function useAssetsListStorage(search: string, enabled: boolean): ListStorage<CdfAsset> {
  const { catalog, scope } = useServices();
  return useList({ scope, name: 'assets', fetchPage: (request) => catalog.assets(request), search, enabled });
}

export function useTimeSeriesListStorage(search: string, enabled: boolean): ListStorage<CdfTimeSeries> {
  const { catalog, scope } = useServices();
  return useList({ scope, name: 'timeSeries', fetchPage: (request) => catalog.timeSeries(request), search, enabled });
}

export function useActivitiesListStorage(search: string, enabled: boolean): ListStorage<CdfActivity> {
  const { catalog, scope } = useServices();
  return useList({ scope, name: 'activities', fetchPage: (request) => catalog.activities(request), search, enabled });
}
