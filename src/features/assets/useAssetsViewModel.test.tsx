import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AssetsViewModelContext,
  MAX_LATEST_REFS,
  useAssetsViewModel,
  type AssetsViewModelContextType,
  type Timers,
} from './useAssetsViewModel';

import { makeActivity, makeAsset, makeFile, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';
import { linkDataset } from '@/cdf/linkDataset';
import type { SeriesRequest } from '@/cdf/SeriesService';
import type { CdfDataset, InstanceRef, LatestValue } from '@/cdf/types';
import type { CdfDatasetStorage } from '@/cdf/useCdfDatasetStorage';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import type { HostApi, HostConnection } from '@/host/hostConnectionContext';
import { DEFAULT_ASSETS_STATE, type AssetsState } from '@/state/assetsState';
import { useAssetsState } from '@/state/assetsStateContext';
import { AssetsStateProvider } from '@/state/AssetsStateProvider';

describe(useAssetsViewModel.name, () => {
  let storage: CdfDatasetStorage;
  let latestStorage: LatestValuesStorage;
  let requestedRefs: InstanceRef[][];
  let seriesStorage: SeriesStorage;
  let requestedSeries: Array<Omit<SeriesRequest, 'now'> | null>;
  let api: HostApi;
  let connection: HostConnection;
  let manualTimers: ManualTimers;
  let wrapper: ComponentType<{ children: ReactNode }>;

  beforeEach(() => {
    storage = successStorage(makeDataset());
    latestStorage = { status: 'idle', values: new Map() };
    requestedRefs = [];
    seriesStorage = { status: 'idle', data: undefined, isRefreshing: false, refetch: vi.fn() };
    requestedSeries = [];
    api = { syncInternalState: vi.fn<HostApi['syncInternalState']>(() => Promise.resolve(true)) };
    connection = { api };
    manualTimers = makeManualTimers();
    wrapper = makeWrapper({
      getStorage: () => storage,
      getLatest: (refs) => {
        requestedRefs.push(refs);
        return latestStorage;
      },
      getSeries: (request) => {
        requestedSeries.push(request);
        return seriesStorage;
      },
      getConnection: () => connection,
      timers: manualTimers.timers,
    });
  });

  describe('loading and errors', () => {
    it('reports loading while the dataset is pending', () => {
      // Arrange
      storage = { status: 'pending', data: undefined, error: null, refetch: vi.fn() };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.status).toBe('loading');
      expect(result.current.assets).toEqual([]);
      expect(result.current.totals).toBeNull();
    });

    it('exposes sorted assets, totals and unlinked counts once loaded', () => {
      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.status).toBe('ready');
      expect(result.current.assets.map(({ asset }) => asset.name)).toEqual(['Alpha pump', 'Beta valve']);
      expect(result.current.totals).toEqual({ assets: 2, timeSeries: 3, activities: 2, files: 1 });
      expect(result.current.unlinked).toEqual({ timeSeries: 1, activities: 1, files: 0 });
    });

    it('reports the error message and retries through the storage', () => {
      // Arrange
      const refetch = vi.fn();
      storage = { status: 'error', data: undefined, error: new Error('Forbidden'), refetch };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.retry());

      // Assert
      expect(result.current.status).toBe('error');
      expect(result.current.errorMessage).toBe('Forbidden');
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('falls back to a generic message for non-Error failures', () => {
      // Arrange
      storage = { status: 'error', data: undefined, error: { status: 500 }, refetch: vi.fn() };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.errorMessage).toBe('Failed to load data from CDF.');
    });
  });

  describe('views and lists', () => {
    it('lists only the items of the current view', () => {
      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.view).toBe('assets');
      expect(result.current.assets).toHaveLength(2);
      expect(result.current.timeSeries).toEqual([]);
      expect(result.current.activities).toEqual([]);
    });

    it('lists every time series, including those without an asset, sorted by name', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setView('timeSeries'));

      // Assert
      expect(result.current.timeSeries.map(({ timeSeries }) => timeSeries.name)).toEqual(['Flow', 'Orphan', 'Pressure']);
      expect(result.current.assets).toEqual([]);
    });

    it('lists every activity, including those without an asset, sorted by name', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setView('activities'));

      // Assert
      expect(result.current.activities.map(({ activity }) => activity.name)).toEqual(['Inspection', 'Standalone']);
    });

    it('filters the current list by search and clears the search when the view changes', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.setView('timeSeries'));

      // Act
      act(() => result.current.setSearch('press'));
      const filtered = result.current.timeSeries.map(({ timeSeries }) => timeSeries.name);
      act(() => result.current.setView('activities'));

      // Assert
      expect(filtered).toEqual(['Pressure']);
      expect(result.current.search).toBe('');
      expect(result.current.activities).toHaveLength(2);
    });
  });

  describe('selection and navigation', () => {
    it('selects an item in the current view without changing the view', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.selectAsset('sp.test:a1'));

      // Assert
      expect(result.current.view).toBe('assets');
      expect(result.current.selectedAsset?.asset.name).toBe('Alpha pump');
      expect(result.current.selectedTimeSeries).toBeNull();
    });

    it('selects a time series and an activity in their own views', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setView('timeSeries'));
      act(() => result.current.selectTimeSeries('sp.test:ts1'));
      act(() => result.current.setView('activities'));
      act(() => result.current.selectActivity('sp.test:act1'));

      // Assert
      expect(result.current.selectedActivity?.activity.name).toBe('Inspection');
      expect(result.current.selectedTimeSeries?.timeSeries.name).toBe('Pressure');
    });

    it.each([
      ['asset', 'sp.test:a2', 'assets'],
      ['timeSeries', 'sp.test:ts2', 'timeSeries'],
      ['activity', 'sp.test:act1', 'activities'],
    ] as const)('opens a linked %s in its own view, selected, with the search cleared', (kind, key, expectedView) => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.setSearch('something'));

      // Act
      act(() => {
        if (kind === 'asset') result.current.openAsset(key);
        if (kind === 'timeSeries') result.current.openTimeSeries(key);
        if (kind === 'activity') result.current.openActivity(key);
      });

      // Assert
      expect(result.current.view).toBe(expectedView);
      expect(result.current.search).toBe('');
      expect(result.current.selectedAsset?.asset.key ?? result.current.selectedTimeSeries?.timeSeries.key ?? result.current.selectedActivity?.activity.key).toBe(key);
    });

    it('keeps the selected asset tab', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setTab('files'));

      // Assert
      expect(result.current.tab).toBe('files');
    });

    it('shows nothing selected when the stored key no longer exists', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.selectAsset('sp.test:gone'));

      // Assert
      expect(result.current.selectedAsset).toBeNull();
    });
  });

  describe('latest values', () => {
    it('asks for the latest values of the selected asset’s time series on the time series tab', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.selectAsset('sp.test:a1'));

      // Assert
      expect(lastRefs()).toEqual([ref('ts1'), ref('ts2')]);
    });

    it('does not ask for latest values when the asset tab does not show time series', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => {
        result.current.selectAsset('sp.test:a1');
        result.current.setTab('files');
      });

      // Assert
      expect(lastRefs()).toEqual([]);
    });

    it('asks for the latest value of the selected time series', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts2'));

      // Assert
      expect(lastRefs()).toEqual([ref('ts2')]);
    });

    it('asks for the latest values of the time series an activity is related to', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openActivity('sp.test:act1'));

      // Assert
      expect(lastRefs()).toEqual([ref('ts1')]);
    });

    it('asks for nothing when no item is selected', () => {
      // Act
      renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(lastRefs()).toEqual([]);
    });

    it('limits how many time series are looked up at once', () => {
      // Arrange
      const many = Array.from({ length: MAX_LATEST_REFS + 50 }, (_, index) => makeTimeSeries(`m${index}`, { assets: [ref('big')] }));
      storage = successStorage({ ...makeDataset(), assets: [makeAsset('big', { name: 'Big' })], timeSeries: many });
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.selectAsset('sp.test:big'));

      // Assert
      expect(lastRefs()).toHaveLength(MAX_LATEST_REFS);
    });

    it('exposes the latest values and their status from the storage', () => {
      // Arrange
      const values = new Map<string, LatestValue>([['sp.test:ts1', { timestamp: 1_000, value: 7 }]]);
      latestStorage = { status: 'success', values };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.latest).toBe(values);
      expect(result.current.latestStatus).toBe('success');
    });
  });

  describe('time series chart', () => {
    it('does not request a series until a time series is selected', () => {
      // Act
      renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(lastSeriesRequest()).toBeNull();
    });

    it('does not request a series for a time series selected outside the time series view', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.selectTimeSeries('sp.test:ts1'));

      // Assert
      expect(lastSeriesRequest()).toBeNull();
    });

    it('requests the selected time series over the default range of 24 hours', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.range).toBe('24h');
      expect(lastSeriesRequest()).toEqual({ ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h' });
    });

    it('passes the value type and step flag of the time series', () => {
      // Arrange
      storage = successStorage({
        ...makeDataset(),
        timeSeries: [makeTimeSeries('ts-state', { name: 'Pump state', valueType: 'state', isStep: true })],
      });
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts-state'));

      // Assert
      expect(lastSeriesRequest()).toMatchObject({ valueType: 'state', isStep: true });
    });

    it('requests the series again for the range the user picks and syncs it to the host', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Act
      act(() => result.current.setRange('7d'));
      act(() => manualTimers.flush());

      // Assert
      expect(result.current.range).toBe('7d');
      expect(lastSeriesRequest()).toMatchObject({ range: '7d' });
      expect(api.syncInternalState).toHaveBeenLastCalledWith(
        stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts1', range: '7d' })
      );
    });

    it('exposes the series storage to the screen', () => {
      // Arrange
      seriesStorage = {
        status: 'success',
        data: { kind: 'numeric', points: [{ timestamp: 1_000, value: 2, label: null }] },
        isRefreshing: true,
        refetch: vi.fn(),
      };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.series).toBe(seriesStorage);
    });
  });

  describe('empty trend', () => {
    const DAY = 86_400_000;
    const emptySeries = (): SeriesStorage => ({
      status: 'success',
      data: { kind: 'numeric', points: [] },
      isRefreshing: false,
      refetch: vi.fn(),
    });
    const latestAt = (timestamp: number): LatestValuesStorage => ({
      status: 'success',
      values: new Map<string, LatestValue>([['sp.test:ts1', { timestamp, value: 0 }]]),
    });

    it('reports when the latest datapoint is and suggests the shortest range that reaches it', () => {
      // Arrange
      seriesStorage = emptySeries();
      latestStorage = latestAt(CLOCK_NOW - 20 * DAY);
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.lastDatapointAt).toBe(CLOCK_NOW - 20 * DAY);
      expect(result.current.suggestedRange).toBe('30d');
    });

    it('suggests nothing when the datapoint is older than the longest range', () => {
      // Arrange
      seriesStorage = emptySeries();
      latestStorage = latestAt(CLOCK_NOW - 400 * DAY);
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.lastDatapointAt).toBe(CLOCK_NOW - 400 * DAY);
      expect(result.current.suggestedRange).toBeNull();
    });

    it('suggests nothing when the chart already has points', () => {
      // Arrange
      seriesStorage = { ...emptySeries(), data: { kind: 'numeric', points: [{ timestamp: 1, value: 1, label: null }] } };
      latestStorage = latestAt(CLOCK_NOW - 20 * DAY);
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.suggestedRange).toBeNull();
    });

    it('suggests nothing while the series is still loading or when no latest value is known', () => {
      // Arrange
      seriesStorage = { status: 'pending', data: undefined, isRefreshing: false, refetch: vi.fn() };
      latestStorage = latestAt(CLOCK_NOW - 20 * DAY);
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.suggestedRange).toBeNull();
    });

    it('has no datapoint time when the latest value is unknown', () => {
      // Arrange
      seriesStorage = emptySeries();
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Assert
      expect(result.current.lastDatapointAt).toBeNull();
      expect(result.current.suggestedRange).toBeNull();
    });

    it('has none outside the time series view', () => {
      // Arrange
      seriesStorage = emptySeries();
      latestStorage = latestAt(CLOCK_NOW - 20 * DAY);

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      expect(result.current.lastDatapointAt).toBeNull();
      expect(result.current.suggestedRange).toBeNull();
    });
  });

  describe('host state', () => {
    it('filters assets by search and syncs the new state to the host', async () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setSearch('valve'));
      act(() => manualTimers.flush());

      // Assert
      await waitFor(() => expect(result.current.assets.map(({ asset }) => asset.name)).toEqual(['Beta valve']));
      expect(api.syncInternalState).toHaveBeenCalledWith(stateJson({ search: 'valve' }));
    });

    it('keeps both changes when two updates happen in the same tick', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => {
        result.current.selectAsset('sp.test:a1');
        result.current.setTab('files');
      });
      act(() => manualTimers.flush());

      // Assert
      expect(result.current.selectedAsset?.asset.name).toBe('Alpha pump');
      expect(result.current.tab).toBe('files');
      expect(api.syncInternalState).toHaveBeenCalledTimes(1);
      expect(api.syncInternalState).toHaveBeenCalledWith(stateJson({ selectedAssetKey: 'sp.test:a1', tab: 'files' }));
    });

    it('syncs the view and selection when navigating to a linked item', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts2'));
      act(() => manualTimers.flush());

      // Assert
      expect(api.syncInternalState).toHaveBeenCalledWith(
        stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts2' })
      );
    });

    it('syncs to the host once, with the latest state, after a burst of changes', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => {
        result.current.setSearch('v');
        result.current.setSearch('va');
        result.current.setSearch('val');
      });

      // Assert
      expect(api.syncInternalState).not.toHaveBeenCalled();
      expect(result.current.search).toBe('val');
      act(() => manualTimers.flush());
      expect(api.syncInternalState).toHaveBeenCalledTimes(1);
      expect(api.syncInternalState).toHaveBeenCalledWith(stateJson({ search: 'val' }));
    });

    it('restores the whole state from the host initialState', async () => {
      // Arrange
      const saved: AssetsState = {
        view: 'activities',
        selectedAssetKey: 'sp.test:a2',
        selectedTimeSeriesKey: 'sp.test:ts1',
        selectedActivityKey: 'sp.test:act1',
        tab: 'activities',
        range: '90d',
        search: 'insp',
      };
      connection = { api, initialState: JSON.stringify(saved) };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.selectedActivity?.activity.name).toBe('Inspection'));
      expect(result.current.view).toBe('activities');
      expect(result.current.selectedAsset?.asset.name).toBe('Beta valve');
      expect(result.current.selectedTimeSeries?.timeSeries.name).toBe('Pressure');
      expect(result.current.tab).toBe('activities');
      expect(result.current.range).toBe('90d');
      expect(result.current.search).toBe('insp');
    });

    it('does not overwrite a change the user made before the initialState arrived', () => {
      // Arrange
      const { result, rerender } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.setSearch('alpha'));

      // Act
      connection = { api, initialState: stateJson({ selectedAssetKey: 'sp.test:a2', tab: 'files', search: 'beta' }) };
      rerender();

      // Assert
      expect(result.current.search).toBe('alpha');
      expect(result.current.selectedAsset).toBeNull();
      expect(result.current.tab).toBe('timeSeries');
    });

    it('ignores an invalid initialState', async () => {
      // Arrange
      connection = { api, initialState: '{not json' };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.search).toBe('');
      expect(result.current.selectedAsset).toBeNull();
    });

    it('works without a host connection', async () => {
      // Arrange
      connection = { api: null };
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper });

      // Act
      act(() => result.current.setSearch('alpha'));
      act(() => manualTimers.flush());

      // Assert
      await waitFor(() => expect(result.current.assets).toHaveLength(1));
    });

    it('does not sync a pending change after unmount', () => {
      // Arrange
      const { result, unmount } = renderHook(() => useAssetsViewModel(), { wrapper });
      act(() => result.current.setSearch('alpha'));

      // Act
      unmount();
      manualTimers.flush();

      // Assert
      expect(api.syncInternalState).not.toHaveBeenCalled();
    });
  });

  function lastRefs(): InstanceRef[] {
    return requestedRefs[requestedRefs.length - 1] ?? [];
  }

  function lastSeriesRequest(): Omit<SeriesRequest, 'now'> | null {
    return requestedSeries[requestedSeries.length - 1] ?? null;
  }
});

type ManualTimers = { timers: Timers; flush: () => void };

/** The injected clock: 15 June 2024, 12:00 UTC. */
const CLOCK_NOW = Date.UTC(2024, 5, 15, 12, 0);

function stateJson(patch: Partial<AssetsState>): string {
  return JSON.stringify({ ...DEFAULT_ASSETS_STATE, ...patch });
}

function makeDataset(): CdfDataset {
  return {
    assets: [makeAsset('a2', { name: 'Beta valve' }), makeAsset('a1', { name: 'Alpha pump' })],
    timeSeries: [
      makeTimeSeries('ts1', { name: 'Pressure', assets: [ref('a1')] }),
      makeTimeSeries('ts2', { name: 'Flow', assets: [ref('a1')] }),
      makeTimeSeries('ts-orphan', { name: 'Orphan' }),
    ],
    activities: [
      makeActivity('act1', { name: 'Inspection', assets: [ref('a2')], timeSeries: [ref('ts1')] }),
      makeActivity('act-orphan', { name: 'Standalone' }),
    ],
    files: [makeFile('f1', { assets: [ref('a1')] })],
  };
}

function successStorage(dataset: CdfDataset): CdfDatasetStorage {
  return { status: 'success', data: linkDataset(dataset), error: null, refetch: vi.fn() };
}

/** Timers that only fire when the test calls `flush`, so debouncing is deterministic. */
function makeManualTimers(): ManualTimers {
  const pending = new Map<number, () => void>();
  let nextId = 0;
  return {
    timers: {
      now: () => CLOCK_NOW,
      setTimeout: (callback) => {
        nextId += 1;
        pending.set(nextId, callback);
        return nextId;
      },
      clearTimeout: (handle) => {
        if (typeof handle === 'number') pending.delete(handle);
      },
    },
    flush: () => {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback());
    },
  };
}

type WrapperOptions = {
  getStorage: () => CdfDatasetStorage;
  getLatest: (refs: InstanceRef[]) => LatestValuesStorage;
  getSeries: (request: Omit<SeriesRequest, 'now'> | null) => SeriesStorage;
  getConnection: () => HostConnection;
  timers: Timers;
};

function makeWrapper({ getStorage, getLatest, getSeries, getConnection, timers }: WrapperOptions) {
  const deps: AssetsViewModelContextType = {
    useCdfDatasetStorage: getStorage,
    useLatestValuesStorage: getLatest,
    useSeriesStorage: getSeries,
    useAssetsState,
    useHostConnection: () => getConnection(),
    timers,
  };
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AssetsStateProvider>
        <AssetsViewModelContext.Provider value={deps}>{children}</AssetsViewModelContext.Provider>
      </AssetsStateProvider>
    );
  };
}
