import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useActivitiesListStorage, useAssetsListStorage, useTimeSeriesListStorage } from './useListStorage';

import { makeAsset, makeActivity, makeTimeSeries } from '@/__mocks__/cdfNodes';
import { makeQueryClient, makeServices, makeServicesWrapper } from '@/__mocks__/cdfServices';

describe('list storage', () => {
  let mocks: ReturnType<typeof makeServices>;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    mocks = makeServices();
    wrapper = makeServicesWrapper(makeQueryClient(), () => mocks.services);
  });

  describe(useAssetsListStorage.name, () => {
    it('stays idle and requests nothing while disabled', () => {
      // Act
      const { result } = renderHook(() => useAssetsListStorage('', false), { wrapper });

      // Assert
      expect(result.current.status).toBe('idle');
      expect(result.current.items).toEqual([]);
      expect(mocks.catalog.assets).not.toHaveBeenCalled();
    });

    it('loads the first page, with no cursor', async () => {
      // Arrange
      mocks.catalog.assets.mockResolvedValue({ items: [makeAsset('a1'), makeAsset('a2')], nextCursor: 'c2', limited: false });

      // Act
      const { result } = renderHook(() => useAssetsListStorage('', true), { wrapper });

      // Assert
      expect(result.current.status).toBe('loading');
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.items.map((asset) => asset.ref.externalId)).toEqual(['a1', 'a2']);
      expect(mocks.catalog.assets).toHaveBeenCalledWith({ search: '', cursor: null });
      expect(result.current.canLoadMore).toBe(true);
    });

    it('does not load a second page until asked, then appends it using the cursor', async () => {
      // Arrange
      mocks.catalog.assets
        .mockResolvedValueOnce({ items: [makeAsset('a1')], nextCursor: 'c2', limited: false })
        .mockResolvedValueOnce({ items: [makeAsset('a2')], nextCursor: null, limited: false });
      const { result } = renderHook(() => useAssetsListStorage('', true), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(mocks.catalog.assets).toHaveBeenCalledTimes(1);

      // Act
      act(() => result.current.loadMore());

      // Assert
      await waitFor(() => expect(result.current.items).toHaveLength(2));
      expect(mocks.catalog.assets).toHaveBeenLastCalledWith({ search: '', cursor: 'c2' });
      expect(result.current.items.map((asset) => asset.ref.externalId)).toEqual(['a1', 'a2']);
      expect(result.current.canLoadMore).toBe(false);
      expect(result.current.isLoadingMore).toBe(false);
    });

    it('offers no more when the first page is the last', async () => {
      // Arrange
      mocks.catalog.assets.mockResolvedValue({ items: [makeAsset('a1')], nextCursor: null, limited: false });

      // Act
      const { result } = renderHook(() => useAssetsListStorage('', true), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.canLoadMore).toBe(false);
    });

    it('searches on the server once the text has settled, and not once per keystroke', async () => {
      // Arrange
      const { rerender } = renderHook(({ search }: { search: string }) => useAssetsListStorage(search, true), {
        wrapper,
        initialProps: { search: '' },
      });
      await waitFor(() => expect(mocks.catalog.assets).toHaveBeenCalledTimes(1));

      // Act
      for (const search of ['p', 'pu', 'pump']) rerender({ search });

      // Assert
      await waitFor(() => expect(mocks.catalog.assets).toHaveBeenCalledWith({ search: 'pump', cursor: null }));
      const searches = mocks.catalog.assets.mock.calls.map(([request]) => request.search);
      expect(searches).toEqual(['', 'pump']);
    });

    it('keeps showing the previous results while a new search loads', async () => {
      // Arrange
      mocks.catalog.assets.mockImplementation(({ search }) =>
        search === 'pump'
          ? new Promise((resolve) => setTimeout(() => resolve({ items: [makeAsset('pump')], nextCursor: null, limited: false }), 50))
          : Promise.resolve({ items: [makeAsset('all')], nextCursor: null, limited: false })
      );
      const { result, rerender } = renderHook(({ search }: { search: string }) => useAssetsListStorage(search, true), {
        wrapper,
        initialProps: { search: '' },
      });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      // Act
      rerender({ search: 'pump' });

      // Assert: the old list stays until the search answers
      await waitFor(() => expect(result.current.isRefreshing).toBe(true));
      expect(result.current.items.map((asset) => asset.ref.externalId)).toEqual(['all']);
      await waitFor(() => expect(result.current.items.map((asset) => asset.ref.externalId)).toEqual(['pump']));
      expect(result.current.isRefreshing).toBe(false);
    });

    it('reports when a search hit its limit', async () => {
      // Arrange
      mocks.catalog.assets.mockResolvedValue({ items: [makeAsset('a1')], nextCursor: null, limited: true });

      // Act
      const { result } = renderHook(() => useAssetsListStorage('x', true), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.limited).toBe(true);
    });

    it('reports the error and retries when asked', async () => {
      // Arrange
      mocks.catalog.assets.mockRejectedValueOnce(new Error('Forbidden'));
      const { result } = renderHook(() => useAssetsListStorage('', true), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('error'));
      mocks.catalog.assets.mockResolvedValue({ items: [makeAsset('a1')], nextCursor: null, limited: false });

      // Act
      act(() => result.current.retry());

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.items).toHaveLength(1);
    });

    it('does not reuse a list cached for another project', async () => {
      // Arrange
      const first = renderHook(() => useAssetsListStorage('', true), { wrapper });
      await waitFor(() => expect(first.result.current.status).toBe('ready'));
      mocks.services.scope = 'project-b';

      // Act
      const second = renderHook(() => useAssetsListStorage('', true), { wrapper });

      // Assert
      await waitFor(() => expect(second.result.current.status).toBe('ready'));
      expect(mocks.catalog.assets).toHaveBeenCalledTimes(2);
    });
  });

  describe(useTimeSeriesListStorage.name, () => {
    it('lists time series through the time series service', async () => {
      // Arrange
      mocks.catalog.timeSeries.mockResolvedValue({ items: [makeTimeSeries('ts1')], nextCursor: null, limited: false });

      // Act
      const { result } = renderHook(() => useTimeSeriesListStorage('', true), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.items.map((series) => series.ref.externalId)).toEqual(['ts1']));
      expect(mocks.catalog.assets).not.toHaveBeenCalled();
    });
  });

  describe(useActivitiesListStorage.name, () => {
    it('lists activities through the activity service', async () => {
      // Arrange
      mocks.catalog.activities.mockResolvedValue({ items: [makeActivity('act1')], nextCursor: null, limited: false });

      // Act
      const { result } = renderHook(() => useActivitiesListStorage('', true), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.items.map((activity) => activity.ref.externalId)).toEqual(['act1']));
    });
  });
});
