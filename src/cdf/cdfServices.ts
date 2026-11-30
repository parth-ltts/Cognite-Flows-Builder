import { useCogniteSdk } from '@cognite/app-sdk/react';
import { createContext, useContext, useMemo } from 'react';

import { createCatalogService, type CatalogService } from './CatalogService';
import { createRelatedService, type RelatedService } from './RelatedService';

export type CdfServices = {
  catalog: CatalogService;
  related: RelatedService;
  /** Distinguishes cached data of different CDF projects. */
  scope: string;
};

function useCdfServices(): CdfServices {
  const client = useCogniteSdk();
  return useMemo(
    () => ({
      catalog: createCatalogService(client.instances),
      related: createRelatedService(client.instances),
      scope: client.project,
    }),
    [client]
  );
}

const defaultDeps = { useCdfServices };
export type CdfServicesContextType = typeof defaultDeps;
export const CdfServicesContext = createContext<CdfServicesContextType>(defaultDeps);

/** The CDF services of the connected project; swap them in tests through `CdfServicesContext`. */
export function useServices(): CdfServices {
  return useContext(CdfServicesContext).useCdfServices();
}
