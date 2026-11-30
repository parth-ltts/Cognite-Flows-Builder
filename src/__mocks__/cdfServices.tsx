import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType, ReactNode } from 'react';
import { vi } from 'vitest';

import type { CatalogService } from '@/cdf/CatalogService';
import { CdfServicesContext, type CdfServices } from '@/cdf/cdfServices';
import type { RelatedService } from '@/cdf/RelatedService';
import type { Overview } from '@/cdf/types';

export const EMPTY_OVERVIEW: Overview = {
  totals: { assets: 0, timeSeries: 0, activities: 0, files: 0 },
  unlinked: { timeSeries: 0, activities: 0, files: 0 },
};

/** Catalog and related services whose every method is a spy that returns empty results. */
export function makeServices({ scope = 'test-project' }: { scope?: string } = {}) {
  const catalog = {
    overview: vi.fn<CatalogService['overview']>(() => Promise.resolve(EMPTY_OVERVIEW)),
    assets: vi.fn<CatalogService['assets']>(() => Promise.resolve({ items: [], nextCursor: null, limited: false })),
    timeSeries: vi.fn<CatalogService['timeSeries']>(() => Promise.resolve({ items: [], nextCursor: null, limited: false })),
    activities: vi.fn<CatalogService['activities']>(() => Promise.resolve({ items: [], nextCursor: null, limited: false })),
  };
  const related = {
    asset: vi.fn<RelatedService['asset']>(() => Promise.resolve(null)),
    timeSeries: vi.fn<RelatedService['timeSeries']>(() => Promise.resolve(null)),
    activity: vi.fn<RelatedService['activity']>(() => Promise.resolve(null)),
  };
  const services: CdfServices = { catalog, related, scope };
  return { services, catalog, related };
}

/** A fresh query client that never retries and keeps data fresh, so tests do not depend on the clock. */
export function makeQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
}

export function makeServicesWrapper(queryClient: QueryClient, getServices: () => CdfServices): ComponentType<{ children: ReactNode }> {
  return function ServicesWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <CdfServicesContext.Provider value={{ useCdfServices: getServices }}>{children}</CdfServicesContext.Provider>
      </QueryClientProvider>
    );
  };
}
