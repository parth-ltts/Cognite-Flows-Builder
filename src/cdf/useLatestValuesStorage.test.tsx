import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LatestValueService } from './LatestValueService';
import type { InstanceRef, LatestValue } from './types';
import {
  LatestValuesStorageContext,
  useLatestValuesStorage,
  type LatestValueSource,
} from './useLatestValuesStorage';

import { ref } from '@/__mocks__/cdfNodes';

describe(useLatestValuesStorage.name, () => {
  let retrieveLatest: ReturnType<typeof vi.fn<LatestValueService['retrieveLatest']>>;
  let scope: string;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    retrieveLatest = vi.fn<LatestValueService['retrieveLatest']>(() =>
      Promise.resolve(new Map<string, LatestValue>([['sp.test:ts1', { timestamp: 1_000, value: 12 }]]))
    );
    scope = 'project-a';
    // main.tsx caches for minutes; an infinite stale time keeps these tests independent of the clock.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    wrapper = makeWrapper(queryClient, () => ({ service: { retrieveLatest }, scope }));
  });

  it('stays idle and makes no request when there are no time series', () => {
    // Act
    const { result } = renderHook(() => useLatestValuesStorage([]), { wrapper });

    // Assert
    expect(result.current.status).toBe('idle');
    expect(result.current.values.size).toBe(0);
    expect(retrieveLatest).not.toHaveBeenCalled();
  });

  it('loads the latest values for the given time series', async () => {
    // Arrange
    const refs = [ref('ts1')];

    // Act
    const { result } = renderHook(() => useLatestValuesStorage(refs), { wrapper });

    // Assert
    expect(result.current.status).toBe('pending');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.values.get('sp.test:ts1')).toEqual({ timestamp: 1_000, value: 12 });
    expect(retrieveLatest).toHaveBeenCalledWith(refs);
  });

  it('reports an error without values when the request fails', async () => {
    // Arrange
    retrieveLatest.mockRejectedValue(new Error('Forbidden'));
    const refs = [ref('ts1')];

    // Act
    const { result } = renderHook(() => useLatestValuesStorage(refs), { wrapper });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.values.size).toBe(0);
  });

  it('shares the cache between consumers asking for the same time series in any order', async () => {
    // Arrange
    const first = renderHook(() => useLatestValuesStorage([ref('a'), ref('b')]), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));

    // Act
    const second = renderHook(() => useLatestValuesStorage([ref('b'), ref('a')]), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(retrieveLatest).toHaveBeenCalledTimes(1);
  });

  it('loads again when a different set of time series is requested', async () => {
    // Arrange
    const { result, rerender } = renderHook(({ refs }: { refs: InstanceRef[] }) => useLatestValuesStorage(refs), {
      wrapper,
      initialProps: { refs: [ref('ts1')] },
    });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    rerender({ refs: [ref('ts1'), ref('ts2')] });

    // Assert
    await waitFor(() => expect(retrieveLatest).toHaveBeenCalledTimes(2));
  });

  it('does not reuse values cached for a different project', async () => {
    // Arrange
    const first = renderHook(() => useLatestValuesStorage([ref('ts1')]), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));
    scope = 'project-b';

    // Act
    const second = renderHook(() => useLatestValuesStorage([ref('ts1')]), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(retrieveLatest).toHaveBeenCalledTimes(2);
  });
});

function makeWrapper(queryClient: QueryClient, getSource: () => LatestValueSource) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <LatestValuesStorageContext.Provider value={{ useLatestValueSource: getSource }}>
          {children}
        </LatestValuesStorageContext.Provider>
      </QueryClientProvider>
    );
  };
}
