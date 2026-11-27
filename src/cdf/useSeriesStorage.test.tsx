import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RangePreset } from './chartRange';
import type { SeriesRequest, SeriesService } from './SeriesService';
import type { SeriesData } from './types';
import { SeriesStorageContext, useSeriesStorage, type SeriesSource } from './useSeriesStorage';

import { ref } from '@/__mocks__/cdfNodes';

type Request = Omit<SeriesRequest, 'now'>;

const NOW = Date.UTC(2024, 5, 15, 12, 0);

describe(useSeriesStorage.name, () => {
  let retrieveSeries: ReturnType<typeof vi.fn<SeriesService['retrieveSeries']>>;
  let scope: string;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    retrieveSeries = vi.fn<SeriesService['retrieveSeries']>((request) =>
      Promise.resolve(dataFor(request.ref.externalId, request.range))
    );
    scope = 'project-a';
    // main.tsx caches for minutes; an infinite stale time keeps these tests independent of the clock.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    wrapper = makeWrapper(queryClient, () => ({ service: { retrieveSeries }, scope, now: () => NOW }));
  });

  it('stays idle and makes no request when no time series is selected', () => {
    // Act
    const { result } = renderHook(() => useSeriesStorage(null), { wrapper });

    // Assert
    expect(result.current.status).toBe('idle');
    expect(result.current.data).toBeUndefined();
    expect(retrieveSeries).not.toHaveBeenCalled();
  });

  it('loads the series for the request and passes the current time', async () => {
    // Arrange
    const request = makeRequest();

    // Act
    const { result } = renderHook(() => useSeriesStorage(request), { wrapper });

    // Assert
    expect(result.current.status).toBe('pending');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual(dataFor('ts1', '24h'));
    expect(retrieveSeries).toHaveBeenCalledWith({ ...request, now: NOW });
  });

  it('reports an error without data when the request fails', async () => {
    // Arrange
    retrieveSeries.mockRejectedValue(new Error('Forbidden'));

    // Act
    const { result } = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBeUndefined();
  });

  it('loads again when refetch is called', async () => {
    // Arrange
    const { result } = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    act(() => result.current.refetch());

    // Assert
    await waitFor(() => expect(retrieveSeries).toHaveBeenCalledTimes(2));
  });

  it('shares the cache between consumers of the same series and range', async () => {
    // Arrange
    const first = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));

    // Act
    const second = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(retrieveSeries).toHaveBeenCalledTimes(1);
  });

  it('does not reuse a series cached for a different project', async () => {
    // Arrange
    const first = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('success'));
    scope = 'project-b';

    // Act
    const second = renderHook(() => useSeriesStorage(makeRequest()), { wrapper });

    // Assert
    await waitFor(() => expect(second.result.current.status).toBe('success'));
    expect(retrieveSeries).toHaveBeenCalledTimes(2);
  });

  it('keeps showing the previous chart while a new range loads, and flags the refresh', async () => {
    // Arrange
    const release = holdNextRequest(retrieveSeries);
    const { result, rerender } = renderHook(({ request }: { request: Request }) => useSeriesStorage(request), {
      wrapper,
      initialProps: { request: makeRequest({ range: '24h' }) },
    });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    rerender({ request: makeRequest({ range: '7d' }) });

    // Assert: still the old frame, marked as refreshing
    await waitFor(() => expect(result.current.isRefreshing).toBe(true));
    expect(result.current.data).toEqual(dataFor('ts1', '24h'));
    release();
    await waitFor(() => expect(result.current.data).toEqual(dataFor('ts1', '7d')));
    expect(result.current.isRefreshing).toBe(false);
  });

  it('does not show another time series’ chart while a different one loads', async () => {
    // Arrange
    const release = holdNextRequest(retrieveSeries);
    const { result, rerender } = renderHook(({ request }: { request: Request }) => useSeriesStorage(request), {
      wrapper,
      initialProps: { request: makeRequest({ externalId: 'ts1' }) },
    });
    await waitFor(() => expect(result.current.status).toBe('success'));

    // Act
    rerender({ request: makeRequest({ externalId: 'ts2' }) });

    // Assert
    expect(result.current.data).toBeUndefined();
    expect(result.current.status).toBe('pending');
    release();
    await waitFor(() => expect(result.current.data).toEqual(dataFor('ts2', '24h')));
  });
});

function makeRequest(overrides: { externalId?: string; range?: RangePreset } = {}): Request {
  return {
    ref: ref(overrides.externalId ?? 'ts1'),
    valueType: 'numeric',
    isStep: false,
    range: overrides.range ?? '24h',
  };
}

/** A distinct result per series and range, so tests can tell which one is on screen. */
function dataFor(externalId: string, range: RangePreset): SeriesData {
  return { kind: 'numeric', points: [{ timestamp: externalId.length * 1_000 + range.length, value: 1, label: externalId + range }] };
}

/** Makes the next request wait until the returned function is called. */
function holdNextRequest(retrieveSeries: ReturnType<typeof vi.fn<SeriesService['retrieveSeries']>>): () => void {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const original = retrieveSeries.getMockImplementation();
  let held = false;
  retrieveSeries.mockImplementation(async (request) => {
    if (!held && original && retrieveSeries.mock.calls.length > 1) {
      held = true;
      await gate;
    }
    return original ? original(request) : dataFor(request.ref.externalId, request.range);
  });
  return release;
}

function makeWrapper(queryClient: QueryClient, getSource: () => SeriesSource) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <SeriesStorageContext.Provider value={{ useSeriesSource: getSource }}>{children}</SeriesStorageContext.Provider>
      </QueryClientProvider>
    );
  };
}
