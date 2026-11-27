import { useCogniteSdk } from '@cognite/app-sdk/react';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo } from 'react';

import { createCdfDataService, type CdfDataService } from './CdfDataService';
import { linkDataset, type LinkedDataset } from './linkDataset';

export type CdfDataSource = {
  service: CdfDataService;
  /** Distinguishes cached datasets of different CDF projects. */
  scope: string;
};

function useCdfDataSource(): CdfDataSource {
  const client = useCogniteSdk();
  return useMemo(() => ({ service: createCdfDataService(client.instances), scope: client.project }), [client]);
}

const defaultDeps = { useCdfDataSource };
export type CdfDatasetStorageContextType = typeof defaultDeps;
export const CdfDatasetStorageContext = createContext<CdfDatasetStorageContextType>(defaultDeps);

export type CdfDatasetStorage = {
  status: 'pending' | 'error' | 'success';
  data: LinkedDataset | undefined;
  error: unknown;
  refetch: () => void;
};

/** Loads and links all assets, time series, activities and files; cached and shared via React Query. */
export function useCdfDatasetStorage(): CdfDatasetStorage {
  const { useCdfDataSource } = useContext(CdfDatasetStorageContext);
  const { service, scope } = useCdfDataSource();

  const query = useQuery({
    queryKey: ['cdf-dataset', scope],
    queryFn: () => service.loadDataset(),
    select: linkDataset,
  });

  return {
    status: query.status,
    data: query.data,
    error: query.error,
    refetch: () => void query.refetch(),
  };
}
