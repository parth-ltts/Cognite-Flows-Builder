import { useQuery } from '@tanstack/react-query';

import { useServices } from './cdfServices';
import { parseRefKey, type InstanceRef, type LinkedActivity, type LinkedAsset, type LinkedTimeSeries } from './types';

export type DetailStorage<T> = {
  /** `idle` when nothing is selected; `not-found` when the selected item no longer exists. */
  status: 'idle' | 'loading' | 'error' | 'ready' | 'not-found';
  data: T | null;
  refetch: () => void;
};

type DetailOptions<T> = {
  scope: string;
  name: string;
  /** `space:externalId` of the selected item, or null. */
  key: string | null;
  load: (ref: InstanceRef) => Promise<T | null>;
};

function useDetail<T>({ scope, name, key, load }: DetailOptions<T>): DetailStorage<T> {
  const ref = key ? parseRefKey(key) : null;

  const query = useQuery({
    queryKey: ['cdf-detail', scope, name, key],
    queryFn: () => (ref ? load(ref) : Promise.resolve(null)),
    enabled: ref !== null,
  });

  if (ref === null) return { status: 'idle', data: null, refetch: () => undefined };
  const refetch = () => void query.refetch();
  if (query.status === 'pending') return { status: 'loading', data: null, refetch };
  if (query.status === 'error') return { status: 'error', data: null, refetch };
  return query.data ? { status: 'ready', data: query.data, refetch } : { status: 'not-found', data: null, refetch };
}

export function useAssetDetail(key: string | null): DetailStorage<LinkedAsset> {
  const { related, scope } = useServices();
  return useDetail({ scope, name: 'asset', key, load: (ref) => related.asset(ref) });
}

export function useTimeSeriesDetail(key: string | null): DetailStorage<LinkedTimeSeries> {
  const { related, scope } = useServices();
  return useDetail({ scope, name: 'timeSeries', key, load: (ref) => related.timeSeries(ref) });
}

export function useActivityDetail(key: string | null): DetailStorage<LinkedActivity> {
  const { related, scope } = useServices();
  return useDetail({ scope, name: 'activity', key, load: (ref) => related.activity(ref) });
}
