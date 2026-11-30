import { createContext, useCallback, useContext, useMemo } from 'react';

import type { AssetsViewModel } from './assetsViewModelType';
import { useHostSyncedUpdate, type Timers } from './useHostSyncedUpdate';

import type { RangePreset } from '@/cdf/chartRange';
import type { SeriesRequest } from '@/cdf/SeriesService';
import type { InstanceRef } from '@/cdf/types';
import { useActivityDetail, useAssetDetail, useTimeSeriesDetail } from '@/cdf/useDetailStorage';
import { useLatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { useActivitiesListStorage, useAssetsListStorage, useTimeSeriesListStorage } from '@/cdf/useListStorage';
import { useOverviewStorage } from '@/cdf/useOverviewStorage';
import { useSeriesStorage } from '@/cdf/useSeriesStorage';
import { useHostConnection } from '@/host/hostConnectionContext';
import type { AssetsTab, BrowseView } from '@/state/assetsState';
import { useAssetsState } from '@/state/assetsStateContext';

export type { AssetsViewModel, Timers };

const defaultTimers: Timers = {
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (handle) => {
    if (typeof handle === 'number') window.clearTimeout(handle);
  },
};

/** Upper bound of time series whose latest value is read for one screen. */
export const MAX_LATEST_REFS = 500;

const defaultDeps = {
  useOverviewStorage,
  useAssetsListStorage,
  useTimeSeriesListStorage,
  useActivitiesListStorage,
  useAssetDetail,
  useTimeSeriesDetail,
  useActivityDetail,
  useLatestValuesStorage,
  useSeriesStorage,
  useAssetsState,
  useHostConnection,
  timers: defaultTimers,
};
export type AssetsViewModelContextType = typeof defaultDeps;
export const AssetsViewModelContext = createContext<AssetsViewModelContextType>(defaultDeps);

const FALLBACK_ERROR = 'Failed to load data from CDF.';

function describeError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : FALLBACK_ERROR;
}

/**
 * Stateless: data comes from the overview, list, detail and latest-value storages, UI state from the
 * shared assets state. Owns the host contract: seeds from `initialState` and pushes changes via
 * `syncInternalState` (debounced, always with the latest state). Call once, at the top of the view tree.
 */
export function useAssetsViewModel(): AssetsViewModel {
  const {
    useOverviewStorage,
    useAssetsListStorage,
    useTimeSeriesListStorage,
    useActivitiesListStorage,
    useAssetDetail,
    useTimeSeriesDetail,
    useActivityDetail,
    useLatestValuesStorage,
    useSeriesStorage,
    useAssetsState,
    useHostConnection,
    timers,
  } = useContext(AssetsViewModelContext);
  const overview = useOverviewStorage();
  const { state, setState } = useAssetsState();
  const { api, initialState } = useHostConnection();

  const update = useHostSyncedUpdate({ state, setState, api, initialState, timers });

  const { view, search } = state;

  // Only the list and the detail of the view on screen are loaded.
  const assets = useAssetsListStorage(search, view === 'assets');
  const timeSeries = useTimeSeriesListStorage(search, view === 'timeSeries');
  const activities = useActivitiesListStorage(search, view === 'activities');
  const selectedAsset = useAssetDetail(view === 'assets' ? state.selectedAssetKey : null);
  const selectedTimeSeries = useTimeSeriesDetail(view === 'timeSeries' ? state.selectedTimeSeriesKey : null);
  const selectedActivity = useActivityDetail(view === 'activities' ? state.selectedActivityKey : null);

  // Latest values are only read for the time series the current screen shows.
  const latestRefs = useMemo<InstanceRef[]>(() => {
    if (view === 'assets' && selectedAsset.data && state.tab === 'timeSeries') {
      return selectedAsset.data.timeSeries.slice(0, MAX_LATEST_REFS).map((series) => series.ref);
    }
    if (view === 'timeSeries' && selectedTimeSeries.data) return [selectedTimeSeries.data.timeSeries.ref];
    if (view === 'activities' && selectedActivity.data) {
      return selectedActivity.data.timeSeries.slice(0, MAX_LATEST_REFS).map((series) => series.ref);
    }
    return [];
  }, [view, state.tab, selectedAsset.data, selectedTimeSeries.data, selectedActivity.data]);
  const latest = useLatestValuesStorage(latestRefs);

  // The chart belongs to the time series view, so nothing is requested elsewhere.
  const seriesRequest = useMemo<SeriesRequest | null>(() => {
    if (view !== 'timeSeries' || !selectedTimeSeries.data) return null;
    const { ref, valueType, isStep } = selectedTimeSeries.data.timeSeries;
    return { ref, valueType, isStep, range: state.range };
  }, [view, selectedTimeSeries.data, state.range]);
  const series = useSeriesStorage(seriesRequest);

  const setView = useCallback((next: BrowseView) => update({ view: next, search: '' }), [update]);
  const setRange = useCallback((range: RangePreset) => update({ range }), [update]);
  const setSearch = useCallback((next: string) => update({ search: next }), [update]);
  const setTab = useCallback((tab: AssetsTab) => update({ tab }), [update]);
  const selectAsset = useCallback((key: string | null) => update({ selectedAssetKey: key }), [update]);
  const selectTimeSeries = useCallback((key: string | null) => update({ selectedTimeSeriesKey: key }), [update]);
  const selectActivity = useCallback((key: string | null) => update({ selectedActivityKey: key }), [update]);
  const openAsset = useCallback((key: string) => update({ view: 'assets', selectedAssetKey: key, search: '' }), [update]);
  const openTimeSeries = useCallback(
    (key: string) => update({ view: 'timeSeries', selectedTimeSeriesKey: key, search: '' }),
    [update]
  );
  const openActivity = useCallback(
    (key: string) => update({ view: 'activities', selectedActivityKey: key, search: '' }),
    [update]
  );

  return {
    status: overview.status === 'pending' ? 'loading' : overview.status === 'error' ? 'error' : 'ready',
    errorMessage: overview.status === 'error' ? describeError(overview.error) : null,
    totals: overview.data?.totals ?? null,
    unlinked: overview.data?.unlinked ?? null,
    view,
    assets,
    timeSeries,
    activities,
    search,
    tab: state.tab,
    selectedAssetKey: state.selectedAssetKey,
    selectedTimeSeriesKey: state.selectedTimeSeriesKey,
    selectedActivityKey: state.selectedActivityKey,
    selectedAsset,
    selectedTimeSeries,
    selectedActivity,
    latest: latest.values,
    latestStatus: latest.status,
    range: state.range,
    series,
    setView,
    setRange,
    setSearch,
    setTab,
    selectAsset,
    selectTimeSeries,
    selectActivity,
    openAsset,
    openTimeSeries,
    openActivity,
    retry: overview.refetch,
  };
}
