import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CdfDataService } from './CdfDataService';
import type { CdfDataset } from './types';
import {
  CdfDatasetStorageContext,
  useCdfDatasetStorage,
  type CdfDataSource,
} from './useCdfDatasetStorage';

import { makeAsset, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';

describe(useCdfDatasetStorage.name, () => {
  let loadDataset: ReturnType<typeof vi.fn<CdfDataService['loadDataset']>>;
  let scope: string;
  let queryClient: QueryClient;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    loadDataset = vi.fn<CdfDataService['loadDataset']>(() => Promise.resolve(makeDataset()));
    scope = 'project-a';
    // main.tsx caches for 5 minutes; an infinite stale time keeps these tests independent of the clock.
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    wrapper = makeWrapper(() => queryClient, () => ({ service: { loadDataset }, scope }));
  });

  it('is pending until the dataset has loaded', async () => {
    // Act
    const { result } = renderHook(() => useCdfDatasetStorage(), { wrapper });

    // Assert
    expect(result.current.status).toBe('pending');
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.status).toBe('success'));
  });

  it('returns the dataset linked and counted', async () => {
    // Act
    const { result } = renderHook(() => useCdfDatasetStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data?.totals).toEqual({ assets: 1, timeSeries: 1, activities: 0, files: 0 });
    expect(result.current.data?.assets[0]?.timeSeries.map((series) => series.ref.externalId)).toEqual(['ts1']);
  });

  it('reports the error when loading fails', async () => {
    // Arrange
    const failure = new Error('Forbidden');
    loadDataset.mockRejectedValue(failure);

    // Act
    const { result } = renderHook(() => useCdfDatasetStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe(failure);
    expect(result.current.data).toBeUndefined();
  });

  it('loads again when refetch is called', async () => {
    // Arrange
    const { result } = renderHook(() => useCdfDatasetStorage(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    act(() => result.current.refetch());

    // Assert
    await waitFor(() => expect(loadDataset).toHaveBeenCalledTimes(2));
  });

  it('shares the cached dataset between consumers of the same project', async () => {
    // Arrange
    const first = renderHook(() => useCdfDatasetStorage(), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));

    // Act
    const second = renderHook(() => useCdfDatasetStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(loadDataset).toHaveBeenCalledTimes(1);
  });

  it('does not reuse a dataset cached for a different project', async () => {
    // Arrange
    const first = renderHook(() => useCdfDatasetStorage(), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));
    scope = 'project-b';

    // Act
    const second = renderHook(() => useCdfDatasetStorage(), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(loadDataset).toHaveBeenCalledTimes(2);
  });
});

function makeDataset(): CdfDataset {
  return {
    assets: [makeAsset('a1')],
    timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] })],
    activities: [],
    files: [],
  };
}

function makeWrapper(getQueryClient: () => QueryClient, getSource: () => CdfDataSource) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={getQueryClient()}>
        <CdfDatasetStorageContext.Provider value={{ useCdfDataSource: getSource }}>
          {children}
        </CdfDatasetStorageContext.Provider>
      </QueryClientProvider>
    );
  };
}
