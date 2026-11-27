import { useCogniteSdk } from '@cognite/app-sdk/react';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo } from 'react';

import { createLatestValueService, type LatestValueService } from './LatestValueService';
import { refKey, type InstanceRef, type LatestValue } from './types';

export type LatestValueSource = {
  service: LatestValueService;
  /** Distinguishes cached values of different CDF projects. */
  scope: string;
};

function useLatestValueSource(): LatestValueSource {
  const client = useCogniteSdk();
  return useMemo(
    () => ({ service: createLatestValueService(client.timeseries.data), scope: client.project }),
    [client]
  );
}

const defaultDeps = { useLatestValueSource };
export type LatestValuesStorageContextType = typeof defaultDeps;
export const LatestValuesStorageContext = createContext<LatestValuesStorageContextType>(defaultDeps);

export type LatestValuesStorage = {
  /** `idle` when there is nothing to look up. */
  status: 'idle' | 'pending' | 'error' | 'success';
  /** Latest value per `space:externalId`; time series without a value are absent. */
  values: ReadonlyMap<string, LatestValue>;
};

const NO_VALUES: ReadonlyMap<string, LatestValue> = new Map();

/** Latest values change, so they are cached for a minute, far less than the metadata. */
const LATEST_STALE_TIME_MS = 60_000;

export function useLatestValuesStorage(refs: InstanceRef[]): LatestValuesStorage {
  const { useLatestValueSource } = useContext(LatestValuesStorageContext);
  const { service, scope } = useLatestValueSource();

  // Order does not matter for the lookup, so the key is the sorted set of time series.
  const keys = useMemo(() => refs.map(refKey).sort().join('|'), [refs]);

  const query = useQuery({
    queryKey: ['cdf-latest', scope, keys],
    queryFn: () => service.retrieveLatest(refs),
    enabled: refs.length > 0,
    staleTime: LATEST_STALE_TIME_MS,
  });

  if (refs.length === 0) return { status: 'idle', values: NO_VALUES };
  return { status: query.status, values: query.data ?? NO_VALUES };
}
