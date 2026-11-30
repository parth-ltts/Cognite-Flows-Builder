import type { RangePreset } from '@/cdf/chartRange';
import type { CdfActivity, CdfAsset, CdfTimeSeries, LatestValue, LinkedActivity, LinkedAsset, LinkedTimeSeries, Overview } from '@/cdf/types';
import type { DetailStorage } from '@/cdf/useDetailStorage';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { ListStorage } from '@/cdf/useListStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import type { AssetsTab, BrowseView } from '@/state/assetsState';

export type AssetsViewModel = {
  /** Status of the totals; the lists and details have their own. */
  status: 'loading' | 'error' | 'ready';
  errorMessage: string | null;
  totals: Overview['totals'] | null;
  unlinked: Overview['unlinked'] | null;
  view: BrowseView;
  /** One page at a time, searched on the server. Only the list of the current view is active. */
  assets: ListStorage<CdfAsset>;
  timeSeries: ListStorage<CdfTimeSeries>;
  activities: ListStorage<CdfActivity>;
  search: string;
  tab: AssetsTab;
  /** Keys of the selected items, known before their details have loaded. */
  selectedAssetKey: string | null;
  selectedTimeSeriesKey: string | null;
  selectedActivityKey: string | null;
  /** The selected item and what is related to it, loaded when it is selected. */
  selectedAsset: DetailStorage<LinkedAsset>;
  selectedTimeSeries: DetailStorage<LinkedTimeSeries>;
  selectedActivity: DetailStorage<LinkedActivity>;
  /** Latest datapoint per `space:externalId` for the time series on screen. */
  latest: ReadonlyMap<string, LatestValue>;
  latestStatus: LatestValuesStorage['status'];
  /** Time range of the chart of the selected time series. */
  range: RangePreset;
  /** Plotted points of the selected time series in the time series view. */
  series: SeriesStorage;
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
