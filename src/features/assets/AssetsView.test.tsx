import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AssetsView } from './AssetsView';
import { AssetsViewModelContext, type AssetsViewModelContextType } from './useAssetsViewModel';

import { makeActivity, makeAsset, makeFile, makeTimeSeries } from '@/__mocks__/cdfNodes';
import { stubChartLayout } from '@/__mocks__/chartLayout';
import type { SeriesRequest } from '@/cdf/SeriesService';
import type { CdfActivity, CdfAsset, CdfTimeSeries, InstanceRef, LinkedActivity, LinkedAsset, LinkedTimeSeries, Overview } from '@/cdf/types';
import type { DetailStorage } from '@/cdf/useDetailStorage';
import type { ListStorage } from '@/cdf/useListStorage';
import type { OverviewStorage } from '@/cdf/useOverviewStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import { useAssetsState } from '@/state/assetsStateContext';
import { AssetsStateProvider } from '@/state/AssetsStateProvider';

const OVERVIEW: Overview = {
  totals: { assets: 1103, timeSeries: 363, activities: 2850, files: 25 },
  unlinked: { timeSeries: 0, activities: 0, files: 15 },
};

const PUMP = makeAsset('a1', { name: 'Pump A' });
const VALVE = makeAsset('a2', { name: 'Valve B' });
const PRESSURE = makeTimeSeries('ts1', { name: 'Pressure', assets: [{ space: 'sp.test', externalId: 'a1' }] });
const FLOW = makeTimeSeries('ts2', { name: 'Flow' });
const INSPECTION = makeActivity('act1', { name: 'Inspection' });

describe(AssetsView.name, () => {
  let overview: OverviewStorage;
  let lists: { assets: ListStorage<CdfAsset>; timeSeries: ListStorage<CdfTimeSeries>; activities: ListStorage<CdfActivity> };
  let seriesStorage: SeriesStorage;
  let requestedSeries: Array<SeriesRequest | null>;
  let searches: { assets: string[]; timeSeries: string[]; activities: string[] };

  beforeEach(() => {
    overview = { status: 'success', data: OVERVIEW, error: null, refetch: vi.fn() };
    lists = { assets: list([PUMP, VALVE]), timeSeries: list([PRESSURE, FLOW]), activities: list([INSPECTION]) };
    seriesStorage = { status: 'idle', data: undefined, isRefreshing: false, refetch: vi.fn() };
    requestedSeries = [];
    searches = { assets: [], timeSeries: [], activities: [] };
    details.assetLoading = false;
    stubChartLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('states', () => {
    it('shows a loading message while the totals load', () => {
      // Arrange
      overview = { status: 'pending', data: undefined, error: null, refetch: vi.fn() };

      // Act
      renderView();

      // Assert
      expect(screen.getByText('Loading assets, time series, activities and files...')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('shows the error and retries when asked', async () => {
      // Arrange
      const refetch = vi.fn();
      overview = { status: 'error', data: undefined, error: new Error('Request failed'), refetch };
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

      // Assert
      expect(screen.getByText('Request failed')).toBeInTheDocument();
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('shows an empty state when the project has no data at all', () => {
      // Arrange
      overview = { status: 'success', data: { totals: { assets: 0, timeSeries: 0, activities: 0, files: 0 }, unlinked: { timeSeries: 0, activities: 0, files: 0 } }, error: null, refetch: vi.fn() };

      // Act
      renderView();

      // Assert
      expect(screen.getByText('No data found')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('page', () => {
    it('has the app title and says what it shows', () => {
      // Act
      renderView();

      // Assert
      expect(screen.getByRole('heading', { level: 1, name: 'Assets 360' })).toBeInTheDocument();
      expect(screen.getByText(/Assets, time series, activities and files from the Cognite Core Data Model/)).toBeInTheDocument();
    });

    it('shows the exact totals of all four views from the counts, not from what is loaded', () => {
      // Act
      renderView();

      // Assert
      const tiles = within(screen.getByRole('list', { name: 'Totals' })).getAllByRole('listitem');
      expect(tiles.map((tile) => tile.textContent)).toEqual(['Assets1,103', 'Time series363', 'Activities2,850', 'Files25']);
      expect(within(screen.getByRole('tablist', { name: 'Browse by' })).getByRole('tab', { name: /^Assets/ })).toHaveTextContent('1103');
    });

    it('names only what is not linked to an asset', () => {
      // Act
      renderView();

      // Assert
      expect(screen.getByText('Not linked to any asset: 15 files.')).toBeInTheDocument();
    });

    it('says nothing about unlinked items when everything is linked', () => {
      // Arrange
      overview = { status: 'success', data: { ...OVERVIEW, unlinked: { timeSeries: 0, activities: 0, files: 0 } }, error: null, refetch: vi.fn() };

      // Act
      renderView();

      // Assert
      expect(screen.queryByText(/Not linked to any asset/)).not.toBeInTheDocument();
    });
  });

  describe('assets view', () => {
    it('lists the assets of the loaded page and asks to select one', () => {
      // Act
      renderView();

      // Assert
      const table = within(screen.getByRole('table', { name: 'assets' }));
      expect(table.getAllByRole('row')).toHaveLength(3);
      expect(table.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(screen.getByText('Select an asset')).toBeInTheDocument();
    });

    it('loads and shows the details of the selected asset, and highlights its row', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(screen.getByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pump A' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Pump A' }).closest('tr')).toHaveClass('bg-muted-background');
      expect(screen.getByRole('button', { name: 'Valve B' }).closest('tr')).not.toHaveClass('bg-muted-background');
      expect(within(screen.getByRole('region', { name: 'Details for Pump A' })).getByRole('cell', { name: 'Pressure' })).toBeInTheDocument();
    });

    it('hands what the user types to the server-side search', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'pump');

      // Assert
      expect(searches.assets[searches.assets.length - 1]).toBe('pump');
    });

    it('shows a loading placeholder in place of the details while the selected asset loads', async () => {
      // Arrange
      details.assetLoading = true;
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(screen.getByRole('status', { name: 'Loading details' })).toBeInTheDocument();
    });
  });

  describe('time series view', () => {
    it('lists the time series of the loaded page, with type badges', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(browseTab(/^Time series/));

      // Assert
      const row = within(screen.getByRole('table', { name: 'time series' })).getByRole('row', { name: /^Pressure/ });
      expect(within(row).getByText('numeric')).toBeInTheDocument();
      expect(screen.getByText('Select a time series')).toBeInTheDocument();
    });

    it('requests the trend of the selected time series for the default range, and again for another range', async () => {
      // Arrange
      seriesStorage = { status: 'pending', data: undefined, isRefreshing: false, refetch: vi.fn() };
      renderView();
      await userEvent.click(browseTab(/^Time series/));

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));
      await userEvent.click(screen.getByRole('tab', { name: '30d' }));

      // Assert
      expect(requestedSeries.filter((request) => request !== null)[0]).toEqual({ ref: { space: 'sp.test', externalId: 'ts1' }, valueType: 'numeric', isStep: false, range: '24h' });
      expect(requestedSeries[requestedSeries.length - 1]).toMatchObject({ range: '30d' });
    });

    it('shows the chart of the loaded series inside the time series details', async () => {
      // Arrange
      seriesStorage = {
        status: 'success',
        data: { kind: 'numeric', points: [1, 2, 3].map((value, index) => ({ timestamp: Date.UTC(2024, 0, 2, index), value, label: null })), windowEnd: Date.UTC(2024, 0, 2, 3) },
        isRefreshing: false,
        refetch: vi.fn(),
      };
      renderView();
      await userEvent.click(browseTab(/^Time series/));

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

      // Assert
      const trend = within(screen.getByRole('region', { name: 'Trend' }));
      expect(trend.getByRole('img', { name: /^Pressure over 24 hours up to 2024-01-02 03:00 UTC/ })).toBeInTheDocument();
    });

    it('opens a linked asset in the assets view', async () => {
      // Arrange
      renderView();
      await userEvent.click(browseTab(/^Time series/));
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

      // Act
      await userEvent.click(within(screen.getByRole('region', { name: 'Details for Pressure' })).getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(browseTab(/^Assets/)).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
    });
  });

  describe('activities view', () => {
    it('lists the activities of the loaded page with their times', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(browseTab(/^Activities/));

      // Assert
      expect(within(screen.getByRole('table', { name: 'activities' })).getByRole('button', { name: 'Inspection' })).toBeInTheDocument();
      expect(screen.getByText('Select an activity')).toBeInTheDocument();
    });

    it('shows the selected activity with its assets and the time series it is related to', async () => {
      // Arrange
      renderView();
      await userEvent.click(browseTab(/^Activities/));

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Inspection' }));

      // Assert
      const detail = within(screen.getByRole('region', { name: 'Details for Inspection' }));
      expect(detail.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(detail.getByRole('button', { name: 'Pressure' })).toBeInTheDocument();
    });

    it('opens a related time series in the time series view', async () => {
      // Arrange
      renderView();
      await userEvent.click(browseTab(/^Activities/));
      await userEvent.click(screen.getByRole('button', { name: 'Inspection' }));

      // Act
      await userEvent.click(within(screen.getByRole('region', { name: 'Details for Inspection' })).getByRole('button', { name: 'Pressure' }));

      // Assert
      expect(browseTab(/^Time series/)).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('region', { name: 'Details for Pressure' })).toBeInTheDocument();
    });
  });

  describe('paging', () => {
    it('offers to load more of the current list and asks for it', async () => {
      // Arrange
      const loadMore = vi.fn();
      lists.assets = list([PUMP], { canLoadMore: true, loadMore });
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

      // Assert
      expect(loadMore).toHaveBeenCalledTimes(1);
    });
  });

  /** What the fake detail storages know: each looks an item up by key, like the real ones do. */
  const details: { assetLoading: boolean } = { assetLoading: false };

  function renderView() {
    const known = {
      assets: new Map<string, LinkedAsset>([
        [PUMP.key, { asset: PUMP, timeSeries: [PRESSURE], activities: [], files: [makeFile('f1')], truncated: false }],
        [VALVE.key, { asset: VALVE, timeSeries: [], activities: [], files: [], truncated: false }],
      ]),
      timeSeries: new Map<string, LinkedTimeSeries>([
        [PRESSURE.key, { timeSeries: PRESSURE, assets: [PUMP], activities: [INSPECTION], files: [], truncated: false }],
        [FLOW.key, { timeSeries: FLOW, assets: [], activities: [], files: [], truncated: false }],
      ]),
      activities: new Map<string, LinkedActivity>([
        [INSPECTION.key, { activity: INSPECTION, assets: [PUMP], timeSeries: [PRESSURE], files: [], truncated: false }],
      ]),
    };

    const detailOf = <T,>(key: string | null, items: Map<string, T>, loading = false): DetailStorage<T> => {
      if (key === null) return { status: 'idle', data: null, refetch: vi.fn() };
      if (loading) return { status: 'loading', data: null, refetch: vi.fn() };
      const data = items.get(key) ?? null;
      return { status: data ? 'ready' : 'not-found', data, refetch: vi.fn() };
    };

    const deps: AssetsViewModelContextType = {
      useOverviewStorage: () => overview,
      useAssetsListStorage: (search) => {
        searches.assets.push(search);
        return lists.assets;
      },
      useTimeSeriesListStorage: (search) => {
        searches.timeSeries.push(search);
        return lists.timeSeries;
      },
      useActivitiesListStorage: (search) => {
        searches.activities.push(search);
        return lists.activities;
      },
      useAssetDetail: (key) => detailOf(key, known.assets, details.assetLoading),
      useTimeSeriesDetail: (key) => detailOf(key, known.timeSeries),
      useActivityDetail: (key) => detailOf(key, known.activities),
      useLatestValuesStorage: (refs: InstanceRef[]) => {
        void refs;
        return { status: 'idle', values: new Map() };
      },
      useSeriesStorage: (request) => {
        requestedSeries.push(request);
        return seriesStorage;
      },
      useAssetsState,
      useHostConnection: () => ({ api: null }),
      timers: { setTimeout: () => 0, clearTimeout: () => undefined },
    };

    return render(
      <AssetsStateProvider>
        <AssetsViewModelContext.Provider value={deps}>
          <AssetsView />
        </AssetsViewModelContext.Provider>
      </AssetsStateProvider>
    );
  }
});

/** One of the three top-level tabs (Assets, Time series, Activities). */
function browseTab(name: RegExp): HTMLElement {
  return within(screen.getByRole('tablist', { name: 'Browse by' })).getByRole('tab', { name });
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
