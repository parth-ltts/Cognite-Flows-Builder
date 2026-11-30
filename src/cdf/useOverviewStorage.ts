import { useQuery } from '@tanstack/react-query';

import { useServices } from './cdfServices';
import type { Overview } from './types';

export type OverviewStorage = {
  status: 'pending' | 'error' | 'success';
  data: Overview | undefined;
  error: unknown;
  refetch: () => void;
};

/** The four totals and the not-linked counts. A handful of aggregate requests, cached and shared. */
export function useOverviewStorage(): OverviewStorage {
  const { catalog, scope } = useServices();

  const query = useQuery({
    queryKey: ['cdf-overview', scope],
    queryFn: () => catalog.overview(),
  });

  return { status: query.status, data: query.data, error: query.error, refetch: () => void query.refetch() };
}
