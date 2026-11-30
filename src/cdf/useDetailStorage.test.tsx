import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { LinkedActivity, LinkedAsset, LinkedTimeSeries } from './types';
import { useActivityDetail, useAssetDetail, useTimeSeriesDetail } from './useDetailStorage';

import { makeActivity, makeAsset, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';
import { makeQueryClient, makeServices, makeServicesWrapper } from '@/__mocks__/cdfServices';

const LINKED_ASSET: LinkedAsset = { asset: makeAsset('a1', { name: 'Pump A' }), timeSeries: [], activities: [], files: [], truncated: false };

describe('detail storage', () => {
  let mocks: ReturnType<typeof makeServices>;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    mocks = makeServices();
    wrapper = makeServicesWrapper(makeQueryClient(), () => mocks.services);
  });

  describe(useAssetDetail.name, () => {
    it('stays idle and requests nothing when no item is selected', () => {
      // Act
      const { result } = renderHook(() => useAssetDetail(null), { wrapper });

      // Assert
      expect(result.current).toMatchObject({ status: 'idle', data: null });
      expect(mocks.related.asset).not.toHaveBeenCalled();
    });

    it('stays idle for a key that is not a valid instance key', () => {
      // Act
      const { result } = renderHook(() => useAssetDetail('garbage'), { wrapper });

      // Assert
      expect(result.current.status).toBe('idle');
      expect(mocks.related.asset).not.toHaveBeenCalled();
    });

    it('loads the asset and what is related to it by its instance reference', async () => {
      // Arrange
      mocks.related.asset.mockResolvedValue(LINKED_ASSET);

      // Act
      const { result } = renderHook(() => useAssetDetail('sp.test:a1'), { wrapper });

      // Assert
      expect(result.current.status).toBe('loading');
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.data).toBe(LINKED_ASSET);
      expect(mocks.related.asset).toHaveBeenCalledWith(ref('a1'));
    });

    it('keeps colons that belong to the external ID', async () => {
      // Arrange
      mocks.related.asset.mockResolvedValue(LINKED_ASSET);

      // Act
      renderHook(() => useAssetDetail('sp.test:WMT:23-KA-9101'), { wrapper });

      // Assert
      await waitFor(() => expect(mocks.related.asset).toHaveBeenCalledWith(ref('WMT:23-KA-9101')));
    });

    it('says not found when the item no longer exists', async () => {
      // Arrange
      mocks.related.asset.mockResolvedValue(null);

      // Act
      const { result } = renderHook(() => useAssetDetail('sp.test:gone'), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.status).toBe('not-found'));
      expect(result.current.data).toBeNull();
    });

    it('reports the error and loads again when asked', async () => {
      // Arrange
      mocks.related.asset.mockRejectedValueOnce(new Error('Forbidden'));
      const { result } = renderHook(() => useAssetDetail('sp.test:a1'), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('error'));
      mocks.related.asset.mockResolvedValue(LINKED_ASSET);

      // Act
      act(() => result.current.refetch());

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
    });

    it('shows nothing of the previous item while another one loads', async () => {
      // Arrange
      mocks.related.asset.mockImplementation((reference) =>
        reference.externalId === 'a1'
          ? Promise.resolve(LINKED_ASSET)
          : new Promise((resolve) => setTimeout(() => resolve({ ...LINKED_ASSET, asset: makeAsset('a2') }), 50))
      );
      const { result, rerender } = renderHook(({ key }: { key: string }) => useAssetDetail(key), { wrapper, initialProps: { key: 'sp.test:a1' } });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      // Act
      rerender({ key: 'sp.test:a2' });

      // Assert
      expect(result.current).toMatchObject({ status: 'loading', data: null });
      await waitFor(() => expect(result.current.data?.asset.ref.externalId).toBe('a2'));
    });

    it('does not reuse an item cached for another project', async () => {
      // Arrange
      mocks.related.asset.mockResolvedValue(LINKED_ASSET);
      const first = renderHook(() => useAssetDetail('sp.test:a1'), { wrapper });
      await waitFor(() => expect(first.result.current.status).toBe('ready'));
      mocks.services.scope = 'project-b';

      // Act
      const second = renderHook(() => useAssetDetail('sp.test:a1'), { wrapper });

      // Assert
      await waitFor(() => expect(second.result.current.status).toBe('ready'));
      expect(mocks.related.asset).toHaveBeenCalledTimes(2);
    });
  });

  describe(useTimeSeriesDetail.name, () => {
    it('loads a time series through the time series service', async () => {
      // Arrange
      const linked: LinkedTimeSeries = { timeSeries: makeTimeSeries('ts1'), assets: [], activities: [], files: [], truncated: false };
      mocks.related.timeSeries.mockResolvedValue(linked);

      // Act
      const { result } = renderHook(() => useTimeSeriesDetail('sp.test:ts1'), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.data).toBe(linked));
      expect(mocks.related.asset).not.toHaveBeenCalled();
    });
  });

  describe(useActivityDetail.name, () => {
    it('loads an activity through the activity service', async () => {
      // Arrange
      const linked: LinkedActivity = { activity: makeActivity('act1'), assets: [], timeSeries: [], files: [], truncated: false };
      mocks.related.activity.mockResolvedValue(linked);

      // Act
      const { result } = renderHook(() => useActivityDetail('sp.test:act1'), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.data).toBe(linked));
    });
  });
});
