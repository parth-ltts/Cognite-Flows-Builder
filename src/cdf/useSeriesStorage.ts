import { useCogniteSdk } from '@cognite/app-sdk/react';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo } from 'react';

import { createSeriesService, type SeriesRequest, type SeriesService } from './SeriesService';
import { refKey, type SeriesData } from './types';

export type SeriesSource = {
  service: SeriesService;
  /** Distinguishes cached series of different CDF projects. */
  scope: string;
  /** Injected clock: the window of a range ends "now". */
  now: () => number;
};

function useSeriesSource(): SeriesSource {
  const client = useCogniteSdk();
  return useMemo(
    () => ({ service: createSeriesService(client.timeseries.data), scope: client.project, now: () => Date.now() }),
    [client]
  );
}

const defaultDeps = { useSeriesSource };
export type SeriesStorageContextType = typeof defaultDeps;
export const SeriesStorageContext = createContext<SeriesStorageContextType>(defaultDeps);

export type SeriesStorage = {
  /** `idle` when no time series is selected. */
  status: 'idle' | 'pending' | 'error' | 'success';
  data: SeriesData | undefined;
  /** True while a new range loads and the previous chart is still shown. */
  isRefreshing: boolean;
  refetch: () => void;
};

/** A series is fresh for a minute: long enough to flip between ranges, short enough to stay current. */
const SERIES_STALE_TIME_MS = 60_000;

/** Index of the series key inside the query key below. */
const SERIES_KEY_INDEX = 2;

export function useSeriesStorage(request: Omit<SeriesRequest, 'now'> | null): SeriesStorage {
  const { useSeriesSource } = useContext(SeriesStorageContext);
  const { service, scope, now } = useSeriesSource();
  const seriesKey = request ? refKey(request.ref) : null;

  const query = useQuery({
    queryKey: ['cdf-series', scope, seriesKey, request?.range, request?.valueType, request?.isStep],
    queryFn: () => {
      if (!request) throw new Error('No time series selected');
      return service.retrieveSeries({ ...request, now: now() });
    },
    enabled: request !== null,
    staleTime: SERIES_STALE_TIME_MS,
    // Changing the range keeps the frame; switching to another series must not show the old one.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[SERIES_KEY_INDEX] === seriesKey ? previousData : undefined,
  });

  if (!request) return { status: 'idle', data: undefined, isRefreshing: false, refetch: () => undefined };
  return {
    status: query.status,
    data: query.data,
    isRefreshing: query.isFetching && query.data !== undefined,
    refetch: () => void query.refetch(),
  };
}
