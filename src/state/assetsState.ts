import { DEFAULT_RANGE, isRangePreset, type RangePreset } from '@/cdf/chartRange';

/** Tabs of the asset detail. */
export type AssetsTab = 'timeSeries' | 'activities' | 'files';

/** Top-level lists the analyst can browse. */
export type BrowseView = 'assets' | 'timeSeries' | 'activities';

/** Host-synced UI state: restored on reload and from shared links. */
export type AssetsState = {
  view: BrowseView;
  selectedAssetKey: string | null;
  selectedTimeSeriesKey: string | null;
  selectedActivityKey: string | null;
  tab: AssetsTab;
  /** Time range of the time series chart. */
  range: RangePreset;
  search: string;
};

export const DEFAULT_ASSETS_STATE: AssetsState = {
  view: 'assets',
  selectedAssetKey: null,
  selectedTimeSeriesKey: null,
  selectedActivityKey: null,
  tab: 'timeSeries',
  range: DEFAULT_RANGE,
  search: '',
};

export function isAssetsTab(value: unknown): value is AssetsTab {
  return value === 'timeSeries' || value === 'activities' || value === 'files';
}

export function isBrowseView(value: unknown): value is BrowseView {
  return value === 'assets' || value === 'timeSeries' || value === 'activities';
}

function readKey(source: object, field: string): string | null | undefined {
  if (!(field in source)) return null;
  const value: unknown = Object.getOwnPropertyDescriptor(source, field)?.value;
  if (value === null || typeof value === 'string') return value;
  return undefined; // present but invalid
}

function readField(source: object, field: string, fallback: unknown): unknown {
  return field in source ? Object.getOwnPropertyDescriptor(source, field)?.value : fallback;
}

/** Parses the host's `initialState` JSON string; returns null if it is not valid state. */
export function parseAssetsState(raw: string): AssetsState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const view = readField(parsed, 'view', DEFAULT_ASSETS_STATE.view);
  const tab = readField(parsed, 'tab', DEFAULT_ASSETS_STATE.tab);
  const range = readField(parsed, 'range', DEFAULT_ASSETS_STATE.range);
  const search = readField(parsed, 'search', DEFAULT_ASSETS_STATE.search);
  const selectedAssetKey = readKey(parsed, 'selectedAssetKey');
  const selectedTimeSeriesKey = readKey(parsed, 'selectedTimeSeriesKey');
  const selectedActivityKey = readKey(parsed, 'selectedActivityKey');

  if (!isBrowseView(view) || !isAssetsTab(tab) || !isRangePreset(range) || typeof search !== 'string') return null;
  if (selectedAssetKey === undefined || selectedTimeSeriesKey === undefined || selectedActivityKey === undefined) {
    return null;
  }

  return { view, selectedAssetKey, selectedTimeSeriesKey, selectedActivityKey, tab, range, search };
}
