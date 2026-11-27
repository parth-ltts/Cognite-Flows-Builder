import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';

import {
  filterActivities,
  filterAssets,
  filterTimeSeries,
  sortActivitiesByName,
  sortAssetsByName,
  sortTimeSeriesByName,
} from './filterItems';

import { suggestRange, type RangePreset } from '@/cdf/chartRange';
import type { LinkedActivity, LinkedAsset, LinkedDataset, LinkedTimeSeries } from '@/cdf/linkDataset';
import type { SeriesRequest } from '@/cdf/SeriesService';
import type { InstanceRef, LatestValue } from '@/cdf/types';
import { useCdfDatasetStorage } from '@/cdf/useCdfDatasetStorage';
import { useLatestValuesStorage, type LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import { useSeriesStorage, type SeriesStorage } from '@/cdf/useSeriesStorage';
import { useHostConnection } from '@/host/hostConnectionContext';
import { parseAssetsState, type AssetsState, type AssetsTab, type BrowseView } from '@/state/assetsState';
import { useAssetsState } from '@/state/assetsStateContext';

/** Injected so tests can control debouncing without real time. */
export type Timers = {
  /** Current time in epoch milliseconds. */
  now: () => number;
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

const defaultTimers: Timers = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (handle) => {
    if (typeof handle === 'number') window.clearTimeout(handle);
  },
};

/** Typing in the search box changes state on every keystroke; the URL only needs the settled value. */
const HOST_SYNC_DEBOUNCE_MS = 250;

/** Upper bound of time series whose latest value is read for one screen. */
export const MAX_LATEST_REFS = 500;

const defaultDeps = {
  useCdfDatasetStorage,
  useLatestValuesStorage,
  useSeriesStorage,
  useAssetsState,
  useHostConnection,
  timers: defaultTimers,
};
export type AssetsViewModelContextType = typeof defaultDeps;
export const AssetsViewModelContext = createContext<AssetsViewModelContextType>(defaultDeps);

export type AssetsViewModel = {
  status: 'loading' | 'error' | 'ready';
  errorMessage: string | null;
  totals: LinkedDataset['totals'] | null;
  unlinked: LinkedDataset['unlinked'] | null;
  view: BrowseView;
  /** Matches of the search, sorted by name. Only the list of the current view is filled. */
  assets: LinkedAsset[];
  timeSeries: LinkedTimeSeries[];
  activities: LinkedActivity[];
  search: string;
  tab: AssetsTab;
  selectedAsset: LinkedAsset | null;
  selectedTimeSeries: LinkedTimeSeries | null;
  selectedActivity: LinkedActivity | null;
  /** Latest datapoint per `space:externalId` for the time series on screen. */
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  /** Time range of the chart of the selected time series. */
  range: RangePreset;
  /** Plotted points of the selected time series in the time series view. */
  series: SeriesStorage;
  /** When the selected time series last received a datapoint (time series view only). */
  lastDatapointAt: number | null;
  /** When the chart is empty: the shortest range that reaches the latest datapoint, if any. */
  suggestedRange: RangePreset | null;
  setView: (view: BrowseView) => void;
  setRange: (range: RangePreset) => void;
  setSearch: (search: string) => void;
  setTab: (tab: AssetsTab) => void;
  /** Select an item in the current view. */
  selectAsset: (key: string | null) => void;
  selectTimeSeries: (key: string | null) => void;
  selectActivity: (key: string | null) => void;
  /** Go to an item in its own view (used by links between items). */
  openAsset: (key: string) => void;
  openTimeSeries: (key: string) => void;
  openActivity: (key: string) => void;
  retry: () => void;
};

const FALLBACK_ERROR = 'Failed to load data from CDF.';

function describeError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : FALLBACK_ERROR;
}

/**
 * Stateless: data comes from the dataset and latest-value storages, UI state from the shared
 * assets state. Owns the host contract: seeds from `initialState` and pushes changes via
 * `syncInternalState` (debounced, always with the latest state). Call once, at the top of the view tree.
 */
export function useAssetsViewModel(): AssetsViewModel {
  const { useCdfDatasetStorage, useLatestValuesStorage, useSeriesStorage, useAssetsState, useHostConnection, timers } =
    useContext(AssetsViewModelContext);
  const storage = useCdfDatasetStorage();
  const { state, setState } = useAssetsState();
  const { api, initialState } = useHostConnection();
  const data = storage.data;

  // Bookkeeping, not UI state: the latest state (so same-tick updates merge instead of
  // overwriting each other), whether the user already changed something, and the pending sync.
  const latestState = useRef(state);
  const changedByUser = useRef(false);
  const seeded = useRef(false);
  const pendingSync = useRef<unknown>(null);

  useEffect(() => {
    latestState.current = state;
  }, [state]);

  useEffect(() => {
    if (seeded.current || !initialState) return;
    seeded.current = true;
    if (changedByUser.current) return; // never overwrite what the user did while the host was connecting
    const restored = parseAssetsState(initialState);
    if (restored) setState(restored);
  }, [initialState, setState]);

  useEffect(
    () => () => {
      if (pendingSync.current !== null) timers.clearTimeout(pendingSync.current);
    },
    [timers]
  );

  const update = useCallback(
    (patch: Partial<AssetsState>) => {
      changedByUser.current = true;
      const next = { ...latestState.current, ...patch };
      latestState.current = next;
      setState(next);

      if (!api) return;
      if (pendingSync.current !== null) timers.clearTimeout(pendingSync.current);
      pendingSync.current = timers.setTimeout(() => {
        pendingSync.current = null;
        void api.syncInternalState(JSON.stringify(latestState.current));
      }, HOST_SYNC_DEBOUNCE_MS);
    },
    [setState, api, timers]
  );

  const { view, search } = state;
  const assets = useMemo(
    () => (view === 'assets' ? sortAssetsByName(filterAssets(data?.assets ?? [], search)) : []),
    [data, view, search]
  );
  const timeSeries = useMemo(
    () => (view === 'timeSeries' ? sortTimeSeriesByName(filterTimeSeries(data?.timeSeries ?? [], search)) : []),
    [data, view, search]
  );
  const activities = useMemo(
    () => (view === 'activities' ? sortActivitiesByName(filterActivities(data?.activities ?? [], search)) : []),
    [data, view, search]
  );

  const selectedAsset = useMemo(
    () => data?.assets.find(({ asset }) => asset.key === state.selectedAssetKey) ?? null,
    [data, state.selectedAssetKey]
  );
  const selectedTimeSeries = useMemo(
    () => data?.timeSeries.find((item) => item.timeSeries.key === state.selectedTimeSeriesKey) ?? null,
    [data, state.selectedTimeSeriesKey]
  );
  const selectedActivity = useMemo(
    () => data?.activities.find(({ activity }) => activity.key === state.selectedActivityKey) ?? null,
    [data, state.selectedActivityKey]
  );

  // Latest values are only read for the time series the current screen shows.
  const latestRefs = useMemo<InstanceRef[]>(() => {
    if (view === 'assets' && selectedAsset && state.tab === 'timeSeries') {
      return selectedAsset.timeSeries.slice(0, MAX_LATEST_REFS).map((series) => series.ref);
    }
    if (view === 'timeSeries' && selectedTimeSeries) return [selectedTimeSeries.timeSeries.ref];
    if (view === 'activities' && selectedActivity) {
      return selectedActivity.timeSeries.slice(0, MAX_LATEST_REFS).map((series) => series.ref);
    }
    return [];
  }, [view, state.tab, selectedAsset, selectedTimeSeries, selectedActivity]);
  const latest = useLatestValuesStorage(latestRefs);

  // The chart belongs to the time series view, so nothing is requested elsewhere.
  const seriesRequest = useMemo<Omit<SeriesRequest, 'now'> | null>(() => {
    if (view !== 'timeSeries' || !selectedTimeSeries) return null;
    const { ref, valueType, isStep } = selectedTimeSeries.timeSeries;
    return { ref, valueType, isStep, range: state.range };
  }, [view, selectedTimeSeries, state.range]);
  const series = useSeriesStorage(seriesRequest);

  // An empty chart is usually a stale series: say when it last had data and offer a range that shows it.
  const lastDatapointAt =
    view === 'timeSeries' && selectedTimeSeries ? (latest.values.get(selectedTimeSeries.timeSeries.key)?.timestamp ?? null) : null;
  const isEmptyChart =
    series.status === 'success' && series.data !== undefined && series.data.kind !== 'string' && series.data.points.length === 0;
  const suggested = isEmptyChart && lastDatapointAt !== null ? suggestRange(lastDatapointAt, timers.now()) : null;
  const suggestedRange = suggested !== state.range ? suggested : null;

  const setView = useCallback((next: BrowseView) => update({ view: next, search: '' }), [update]);
  const setRange = useCallback((range: RangePreset) => update({ range }), [update]);
  const setSearch = useCallback((next: string) => update({ search: next }), [update]);
  const setTab = useCallback((tab: AssetsTab) => update({ tab }), [update]);
  const selectAsset = useCallback((key: string | null) => update({ selectedAssetKey: key }), [update]);
  const selectTimeSeries = useCallback((key: string | null) => update({ selectedTimeSeriesKey: key }), [update]);
  const selectActivity = useCallback((key: string | null) => update({ selectedActivityKey: key }), [update]);
  const openAsset = useCallback(
    (key: string) => update({ view: 'assets', selectedAssetKey: key, search: '' }),
    [update]
  );
  const openTimeSeries = useCallback(
    (key: string) => update({ view: 'timeSeries', selectedTimeSeriesKey: key, search: '' }),
    [update]
  );
  const openActivity = useCallback(
    (key: string) => update({ view: 'activities', selectedActivityKey: key, search: '' }),
    [update]
  );

  return {
    status: storage.status === 'pending' ? 'loading' : storage.status === 'error' ? 'error' : 'ready',
    errorMessage: storage.status === 'error' ? describeError(storage.error) : null,
    totals: data?.totals ?? null,
    unlinked: data?.unlinked ?? null,
    view,
    assets,
    timeSeries,
    activities,
    search,
    tab: state.tab,
    selectedAsset,
    selectedTimeSeries,
    selectedActivity,
    latest: latest.values,
    latestStatus: latest.status,
    range: state.range,
    series,
    lastDatapointAt,
    suggestedRange,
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
    retry: storage.refetch,
  };
}
