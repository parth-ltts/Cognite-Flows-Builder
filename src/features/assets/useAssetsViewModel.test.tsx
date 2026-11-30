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
import type { SeriesRequest } from '@/cdf/SeriesService';
import type {
  CdfActivity,
  CdfAsset,
  CdfTimeSeries,
  InstanceRef,
  LatestValue,
  LinkedActivity,
  LinkedAsset,
  LinkedTimeSeries,
  Overview,
} from '@/cdf/types';
import type { DetailStorage } from '@/cdf/useDetailStorage';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { ListStorage } from '@/cdf/useListStorage';
import type { OverviewStorage } from '@/cdf/useOverviewStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import type { HostApi, HostConnection } from '@/host/hostConnectionContext';
import { DEFAULT_ASSETS_STATE, type AssetsState } from '@/state/assetsState';
import { useAssetsState } from '@/state/assetsStateContext';
import { AssetsStateProvider } from '@/state/AssetsStateProvider';

const OVERVIEW: Overview = {
  totals: { assets: 1103, timeSeries: 363, activities: 2850, files: 25 },
  unlinked: { timeSeries: 0, activities: 2, files: 15 },
};

describe(useAssetsViewModel.name, () => {
  let h: Harness;

  beforeEach(() => {
    h = makeHarness();
  });

  describe('overview', () => {
    it('reports loading while the counts are pending', () => {
      // Arrange
      h.overview = { status: 'pending', data: undefined, error: null, refetch: vi.fn() };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.status).toBe('loading');
      expect(result.current.totals).toBeNull();
      expect(result.current.unlinked).toBeNull();
    });

    it('exposes the totals and the not-linked counts once loaded', () => {
      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.status).toBe('ready');
      expect(result.current.totals).toEqual(OVERVIEW.totals);
      expect(result.current.unlinked).toEqual(OVERVIEW.unlinked);
    });

    it('reports the error message and retries through the storage', () => {
      // Arrange
      const refetch = vi.fn();
      h.overview = { status: 'error', data: undefined, error: new Error('Forbidden'), refetch };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.retry());

      // Assert
      expect(result.current.status).toBe('error');
      expect(result.current.errorMessage).toBe('Forbidden');
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('falls back to a generic message for non-Error failures', () => {
      // Arrange
      h.overview = { status: 'error', data: undefined, error: { status: 500 }, refetch: vi.fn() };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.errorMessage).toBe('Failed to load data from CDF.');
    });
  });

  describe('lists', () => {
    it('only the list of the current view is active', () => {
      // Act
      renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(last(h.listCalls.assets)).toEqual({ search: '', enabled: true });
      expect(last(h.listCalls.timeSeries)).toEqual({ search: '', enabled: false });
      expect(last(h.listCalls.activities)).toEqual({ search: '', enabled: false });
    });

    it('hands the lists to the screen as the storage returns them', () => {
      // Arrange
      h.assets = list([makeAsset('a1')], { canLoadMore: true });

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.assets).toBe(h.assets);
      expect(result.current.timeSeries).toBe(h.timeSeries);
      expect(result.current.activities).toBe(h.activities);
    });

    it('switching view activates that list and clears the search', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.setSearch('pump'));

      // Act
      act(() => result.current.setView('timeSeries'));

      // Assert
      expect(result.current.view).toBe('timeSeries');
      expect(result.current.search).toBe('');
      expect(last(h.listCalls.timeSeries)).toEqual({ search: '', enabled: true });
      expect(last(h.listCalls.assets)).toEqual({ search: '', enabled: false });
    });

    it('passes the search to the active list, so the server does the searching', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.setView('activities'));

      // Act
      act(() => result.current.setSearch('inspection'));

      // Assert
      expect(result.current.search).toBe('inspection');
      expect(last(h.listCalls.activities)).toEqual({ search: 'inspection', enabled: true });
    });
  });

  describe('selection and navigation', () => {
    it('selecting an asset loads its detail, in the assets view only', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.selectAsset('sp.test:a1'));

      // Assert
      expect(result.current.selectedAssetKey).toBe('sp.test:a1');
      expect(last(h.detailCalls.asset)).toBe('sp.test:a1');
      expect(last(h.detailCalls.timeSeries)).toBeNull();
      expect(last(h.detailCalls.activity)).toBeNull();
    });

    it('a selection made in another view does not load until that view is open', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.selectTimeSeries('sp.test:ts1'));

      // Assert
      expect(last(h.detailCalls.timeSeries)).toBeNull();
      act(() => result.current.setView('timeSeries'));
      expect(last(h.detailCalls.timeSeries)).toBe('sp.test:ts1');
    });

    it.each([
      ['asset', 'sp.test:a2', 'assets'],
      ['timeSeries', 'sp.test:ts2', 'timeSeries'],
      ['activity', 'sp.test:act1', 'activities'],
    ] as const)('opens a linked %s in its own view, selected, with the search cleared', (kind, key, expectedView) => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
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
      const loaded = { asset: h.detailCalls.asset, timeSeries: h.detailCalls.timeSeries, activity: h.detailCalls.activity }[kind];
      expect(last(loaded)).toBe(key);
    });

    it('exposes the detail of the selected item as the storage returns it', () => {
      // Arrange
      h.assetDetail = detail<LinkedAsset>('ready', linkedAsset());

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.selectedAsset).toBe(h.assetDetail);
    });

    it('keeps the selected tab', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setTab('files'));

      // Assert
      expect(result.current.tab).toBe('files');
    });
  });

  describe('latest values', () => {
    it('asks for the latest values of the selected asset’s time series on the time series tab', () => {
      // Arrange
      h.assetDetail = detail<LinkedAsset>('ready', linkedAsset({ timeSeries: [makeTimeSeries('ts1'), makeTimeSeries('ts2')] }));

      // Act
      renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(h.lastRefs()).toEqual([ref('ts1'), ref('ts2')]);
    });

    it('does not ask when the asset tab does not show time series', () => {
      // Arrange
      h.assetDetail = detail<LinkedAsset>('ready', linkedAsset({ timeSeries: [makeTimeSeries('ts1')] }));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setTab('files'));

      // Assert
      expect(h.lastRefs()).toEqual([]);
    });

    it('asks for the latest value of the selected time series in the time series view', () => {
      // Arrange
      h.timeSeriesDetail = detail<LinkedTimeSeries>('ready', linkedTimeSeries(makeTimeSeries('ts2')));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setView('timeSeries'));

      // Assert
      expect(h.lastRefs()).toEqual([ref('ts2')]);
    });

    it('asks for the latest values of the time series an activity is related to', () => {
      // Arrange
      h.activityDetail = detail<LinkedActivity>('ready', linkedActivity({ timeSeries: [makeTimeSeries('ts1')] }));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setView('activities'));

      // Assert
      expect(h.lastRefs()).toEqual([ref('ts1')]);
    });

    it('asks for nothing while no detail has loaded', () => {
      // Act
      renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(h.lastRefs()).toEqual([]);
    });

    it('limits how many time series are looked up at once', () => {
      // Arrange
      const many = Array.from({ length: MAX_LATEST_REFS + 50 }, (_, index) => makeTimeSeries(`m${index}`));
      h.assetDetail = detail<LinkedAsset>('ready', linkedAsset({ timeSeries: many }));

      // Act
      renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(h.lastRefs()).toHaveLength(MAX_LATEST_REFS);
    });

    it('exposes the latest values and their status from the storage', () => {
      // Arrange
      const values = new Map<string, LatestValue>([['sp.test:ts1', { timestamp: 1_000, value: 7 }]]);
      h.latest = { status: 'success', values };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.latest).toBe(values);
      expect(result.current.latestStatus).toBe('success');
    });
  });

  describe('time series chart', () => {
    it('does not request a series until a time series has loaded in the time series view', () => {
      // Act
      renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(h.lastSeriesRequest()).toBeNull();
    });

    it('requests the selected time series over the default range of 24 hours', () => {
      // Arrange
      h.timeSeriesDetail = detail<LinkedTimeSeries>('ready', linkedTimeSeries(makeTimeSeries('ts1', { valueType: 'numeric', isStep: false })));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setView('timeSeries'));

      // Assert
      expect(result.current.range).toBe('24h');
      expect(h.lastSeriesRequest()).toEqual({ ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h' });
    });

    it('passes the value type and step flag of the time series', () => {
      // Arrange
      h.timeSeriesDetail = detail<LinkedTimeSeries>('ready', linkedTimeSeries(makeTimeSeries('ts-state', { valueType: 'state', isStep: true })));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setView('timeSeries'));

      // Assert
      expect(h.lastSeriesRequest()).toMatchObject({ valueType: 'state', isStep: true });
    });

    it('requests the series again for the range the user picks and syncs it to the host', () => {
      // Arrange
      h.timeSeriesDetail = detail<LinkedTimeSeries>('ready', linkedTimeSeries(makeTimeSeries('ts1')));
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.openTimeSeries('sp.test:ts1'));

      // Act
      act(() => result.current.setRange('7d'));
      act(() => h.manualTimers.flush());

      // Assert
      expect(result.current.range).toBe('7d');
      expect(h.lastSeriesRequest()).toMatchObject({ range: '7d' });
      expect(h.api.syncInternalState).toHaveBeenLastCalledWith(
        stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts1', range: '7d' })
      );
    });

    it('exposes the series storage to the screen', () => {
      // Arrange
      h.series = { status: 'success', data: { kind: 'numeric', points: [], windowEnd: null }, isRefreshing: true, refetch: vi.fn() };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      expect(result.current.series).toBe(h.series);
    });
  });

  describe('host state', () => {
    it('syncs the search to the host once it settles', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setSearch('valve'));
      act(() => h.manualTimers.flush());

      // Assert
      expect(h.api.syncInternalState).toHaveBeenCalledWith(stateJson({ search: 'valve' }));
    });

    it('keeps both changes when two updates happen in the same tick', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => {
        result.current.selectAsset('sp.test:a1');
        result.current.setTab('files');
      });
      act(() => h.manualTimers.flush());

      // Assert
      expect(result.current.selectedAssetKey).toBe('sp.test:a1');
      expect(result.current.tab).toBe('files');
      expect(h.api.syncInternalState).toHaveBeenCalledTimes(1);
      expect(h.api.syncInternalState).toHaveBeenCalledWith(stateJson({ selectedAssetKey: 'sp.test:a1', tab: 'files' }));
    });

    it('syncs the view and selection when navigating to a linked item', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.openTimeSeries('sp.test:ts2'));
      act(() => h.manualTimers.flush());

      // Assert
      expect(h.api.syncInternalState).toHaveBeenCalledWith(stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts2' }));
    });

    it('syncs once, with the latest state, after a burst of changes', () => {
      // Arrange
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => {
        result.current.setSearch('v');
        result.current.setSearch('va');
        result.current.setSearch('val');
      });

      // Assert
      expect(h.api.syncInternalState).not.toHaveBeenCalled();
      expect(result.current.search).toBe('val');
      act(() => h.manualTimers.flush());
      expect(h.api.syncInternalState).toHaveBeenCalledTimes(1);
      expect(h.api.syncInternalState).toHaveBeenCalledWith(stateJson({ search: 'val' }));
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
      h.connection = { api: h.api, initialState: JSON.stringify(saved) };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      await waitFor(() => expect(result.current.view).toBe('activities'));
      expect(result.current.selectedActivityKey).toBe('sp.test:act1');
      expect(result.current.selectedAssetKey).toBe('sp.test:a2');
      expect(result.current.selectedTimeSeriesKey).toBe('sp.test:ts1');
      expect(result.current.tab).toBe('activities');
      expect(result.current.range).toBe('90d');
      expect(result.current.search).toBe('insp');
      expect(last(h.detailCalls.activity)).toBe('sp.test:act1');
    });

    it('does not overwrite a change the user made before the initialState arrived', () => {
      // Arrange
      const { result, rerender } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.setSearch('alpha'));

      // Act
      h.connection = { api: h.api, initialState: stateJson({ selectedAssetKey: 'sp.test:a2', tab: 'files', search: 'beta' }) };
      rerender();

      // Assert
      expect(result.current.search).toBe('alpha');
      expect(result.current.selectedAssetKey).toBeNull();
      expect(result.current.tab).toBe('timeSeries');
    });

    it('ignores an invalid initialState', async () => {
      // Arrange
      h.connection = { api: h.api, initialState: '{not json' };

      // Act
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Assert
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(result.current.search).toBe('');
      expect(result.current.selectedAssetKey).toBeNull();
    });

    it('works without a host connection', () => {
      // Arrange
      h.connection = { api: null };
      const { result } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });

      // Act
      act(() => result.current.setSearch('alpha'));
      act(() => h.manualTimers.flush());

      // Assert
      expect(result.current.search).toBe('alpha');
    });

    it('does not sync a pending change after unmount', () => {
      // Arrange
      const { result, unmount } = renderHook(() => useAssetsViewModel(), { wrapper: h.wrapper });
      act(() => result.current.setSearch('alpha'));

      // Act
      unmount();
      h.manualTimers.flush();

      // Assert
      expect(h.api.syncInternalState).not.toHaveBeenCalled();
    });
  });
});

type ManualTimers = { timers: Timers; flush: () => void };

type ListCall = { search: string; enabled: boolean };

type Harness = {
  overview: OverviewStorage;
  assets: ListStorage<CdfAsset>;
  timeSeries: ListStorage<CdfTimeSeries>;
  activities: ListStorage<CdfActivity>;
  assetDetail: DetailStorage<LinkedAsset>;
  timeSeriesDetail: DetailStorage<LinkedTimeSeries>;
  activityDetail: DetailStorage<LinkedActivity>;
  latest: LatestValuesStorage;
  series: SeriesStorage;
  api: HostApi;
  connection: HostConnection;
  manualTimers: ManualTimers;
  listCalls: { assets: ListCall[]; timeSeries: ListCall[]; activities: ListCall[] };
  detailCalls: { asset: Array<string | null>; timeSeries: Array<string | null>; activity: Array<string | null> };
  refsAsked: InstanceRef[][];
  seriesAsked: Array<Omit<SeriesRequest, 'now'> | null>;
  lastRefs: () => InstanceRef[];
  lastSeriesRequest: () => Omit<SeriesRequest, 'now'> | null;
  wrapper: ComponentType<{ children: ReactNode }>;
};

/** Everything the view model takes from its context, with spies that record how it was called. */
function makeHarness(): Harness {
  const manualTimers = makeManualTimers();
  const h: Harness = {
    overview: { status: 'success', data: OVERVIEW, error: null, refetch: vi.fn() },
    assets: list<CdfAsset>([]),
    timeSeries: list<CdfTimeSeries>([]),
    activities: list<CdfActivity>([]),
    assetDetail: detail<LinkedAsset>('idle', null),
    timeSeriesDetail: detail<LinkedTimeSeries>('idle', null),
    activityDetail: detail<LinkedActivity>('idle', null),
    latest: { status: 'idle', values: new Map() },
    series: { status: 'idle', data: undefined, isRefreshing: false, refetch: vi.fn() },
    api: { syncInternalState: vi.fn<HostApi['syncInternalState']>(() => Promise.resolve(true)) },
    connection: { api: null },
    manualTimers,
    listCalls: { assets: [], timeSeries: [], activities: [] },
    detailCalls: { asset: [], timeSeries: [], activity: [] },
    refsAsked: [],
    seriesAsked: [],
    lastRefs: () => last(h.refsAsked) ?? [],
    lastSeriesRequest: () => last(h.seriesAsked) ?? null,
    wrapper: ({ children }) => children,
  };
  h.connection = { api: h.api };

  const deps: AssetsViewModelContextType = {
    useOverviewStorage: () => h.overview,
    useAssetsListStorage: (search, enabled) => {
      h.listCalls.assets.push({ search, enabled });
      return h.assets;
    },
    useTimeSeriesListStorage: (search, enabled) => {
      h.listCalls.timeSeries.push({ search, enabled });
      return h.timeSeries;
    },
    useActivitiesListStorage: (search, enabled) => {
      h.listCalls.activities.push({ search, enabled });
      return h.activities;
    },
    useAssetDetail: (key) => {
      h.detailCalls.asset.push(key);
      return h.assetDetail;
    },
    useTimeSeriesDetail: (key) => {
      h.detailCalls.timeSeries.push(key);
      return h.timeSeriesDetail;
    },
    useActivityDetail: (key) => {
      h.detailCalls.activity.push(key);
      return h.activityDetail;
    },
    useLatestValuesStorage: (refs) => {
      h.refsAsked.push(refs);
      return h.latest;
    },
    useSeriesStorage: (request) => {
      h.seriesAsked.push(request);
      return h.series;
    },
    useAssetsState,
    useHostConnection: () => h.connection,
    timers: manualTimers.timers,
  };

  h.wrapper = function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AssetsStateProvider>
        <AssetsViewModelContext.Provider value={deps}>{children}</AssetsViewModelContext.Provider>
      </AssetsStateProvider>
    );
  };
  return h;
}

function list<T>(items: T[], overrides: Partial<ListStorage<T>> = {}): ListStorage<T> {
  return {
    status: 'ready',
    items,
    canLoadMore: false,
    isLoadingMore: false,
    isRefreshing: false,
    limited: false,
    loadMore: vi.fn(),
    retry: vi.fn(),
    ...overrides,
  };
}

function detail<T>(status: DetailStorage<T>['status'], data: T | null): DetailStorage<T> {
  return { status, data, refetch: vi.fn() };
}

function linkedAsset(overrides: Partial<LinkedAsset> = {}): LinkedAsset {
  return { asset: makeAsset('a1', { name: 'Alpha pump' }), timeSeries: [], activities: [makeActivity('act1')], files: [makeFile('f1')], truncated: false, ...overrides };
}

function linkedTimeSeries(timeSeries: CdfTimeSeries): LinkedTimeSeries {
  return { timeSeries, assets: [], activities: [], files: [], truncated: false };
}

function linkedActivity(overrides: Partial<LinkedActivity> = {}): LinkedActivity {
  return { activity: makeActivity('act1'), assets: [], timeSeries: [], files: [], truncated: false, ...overrides };
}

const last = <T,>(items: T[]): T | undefined => items[items.length - 1];

function stateJson(patch: Partial<AssetsState>): string {
  return JSON.stringify({ ...DEFAULT_ASSETS_STATE, ...patch });
}

/** Timers that only fire when the test calls `flush`, so debouncing is deterministic. */
function makeManualTimers(): ManualTimers {
  const pending = new Map<number, () => void>();
  let nextId = 0;
  return {
    timers: {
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
