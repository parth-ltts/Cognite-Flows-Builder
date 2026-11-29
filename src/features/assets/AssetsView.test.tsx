import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AssetsView, MAX_LIST_ROWS } from './AssetsView';
import { AssetsViewModelContext, type AssetsViewModelContextType } from './useAssetsViewModel';

import { makeActivity, makeAsset, makeFile, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';
import { stubChartLayout } from '@/__mocks__/chartLayout';
import { linkDataset } from '@/cdf/linkDataset';
import type { SeriesRequest } from '@/cdf/SeriesService';
import type { CdfDataset, InstanceRef, LatestValue } from '@/cdf/types';
import type { CdfDatasetStorage } from '@/cdf/useCdfDatasetStorage';
import type { LatestValuesStorage } from '@/cdf/useLatestValuesStorage';
import type { SeriesStorage } from '@/cdf/useSeriesStorage';
import { useAssetsState } from '@/state/assetsStateContext';
import { AssetsStateProvider } from '@/state/AssetsStateProvider';

describe(AssetsView.name, () => {
  let storage: CdfDatasetStorage;
  let latestStorage: LatestValuesStorage;
  let requestedRefs: InstanceRef[][];
  let seriesStorage: SeriesStorage;
  let requestedSeries: Array<Omit<SeriesRequest, 'now'> | null>;

  beforeEach(() => {
    storage = successStorage(makeDataset());
    latestStorage = { status: 'idle', values: new Map() };
    requestedRefs = [];
    seriesStorage = { status: 'idle', data: undefined, isRefreshing: false, refetch: vi.fn() };
    requestedSeries = [];
    stubChartLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('states', () => {
    it('shows a loading message while the data loads', () => {
      // Arrange
      storage = { status: 'pending', data: undefined, error: null, refetch: vi.fn() };

      // Act
      renderView();

      // Assert
      expect(screen.getByText('Loading assets, time series, activities and files...')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('shows the error and retries when asked', async () => {
      // Arrange
      const refetch = vi.fn();
      storage = { status: 'error', data: undefined, error: new Error('Request failed'), refetch };
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

      // Assert
      expect(screen.getByText('Request failed')).toBeInTheDocument();
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('shows an empty state when the project has no data at all', () => {
      // Arrange
      storage = successStorage({ assets: [], timeSeries: [], activities: [], files: [] });

      // Act
      renderView();

      // Assert
      expect(screen.getByText('No data found')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('still shows the views when there are no assets but there are time series', async () => {
      // Arrange
      storage = successStorage({ assets: [], timeSeries: [makeTimeSeries('ts1', { name: 'Pressure' })], activities: [], files: [] });
      renderView();

      // Act
      await userEvent.click(browseTab(/^Time series/));

      // Assert
      expect(screen.getByRole('button', { name: 'Pressure' })).toBeInTheDocument();
    });

    it('shows the totals of all four views and mentions items without an asset', () => {
      // Act
      renderView();

      // Assert
      const tiles = within(screen.getByRole('list', { name: 'Totals' })).getAllByRole('listitem');
      expect(tiles.map((tile) => tile.textContent)).toEqual(['Assets2', 'Time series3', 'Activities2', 'Files1']);
      expect(screen.getByText(/^Not linked to any asset: 1 time series and 1 activity.$/)).toBeInTheDocument();
    });

    it('hides the unlinked note when everything is linked', () => {
      // Arrange
      storage = successStorage({
        assets: [makeAsset('a1', { name: 'Pump A' })],
        timeSeries: [makeTimeSeries('ts1', { assets: [ref('a1')] })],
        activities: [],
        files: [],
      });

      // Act
      renderView();

      // Assert
      expect(screen.queryByText(/Not linked to any asset/)).not.toBeInTheDocument();
    });
  });

  describe('assets view', () => {
    it('lists every asset with its linked counts and asks to select one', () => {
      // Act
      renderView();

      // Assert
      const table = within(screen.getByRole('table', { name: 'assets' }));
      expect(table.getAllByRole('row')).toHaveLength(3);
      const pumpRow = within(table.getByRole('row', { name: /^Pump A/ }));
      expect(pumpRow.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Pump A', '2', '1', '1']);
      expect(screen.getByText('Select an asset')).toBeInTheDocument();
    });

    it('highlights the selected asset and shows its details', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(screen.getByRole('button', { name: 'Pump A' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Pump A' }).closest('tr')).toHaveClass('bg-muted-background');
      expect(screen.getByRole('button', { name: 'Valve B' }).closest('tr')).not.toHaveClass('bg-muted-background');
      expect(screen.getByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
    });

    it('tells the user when the search matches no asset', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'zzz');

      // Assert
      expect(screen.getByText('No assets match your search.')).toBeInTheDocument();
    });

    it('asks for the latest values of the selected asset’s time series and shows them', async () => {
      // Arrange
      latestStorage = {
        status: 'success',
        values: new Map<string, LatestValue>([['sp.test:ts1', { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42 }]]),
      };
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(requestedRefs[requestedRefs.length - 1]).toEqual([ref('ts1'), ref('ts2')]);
      expect(screen.getByRole('cell', { name: '42 (2024-01-02 03:04 UTC)' })).toBeInTheDocument();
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

    it('announces items without an asset in an info alert', () => {
      // Act
      renderView();

      // Assert
      expect(screen.getByText(/Not linked to any asset/).closest('[role="alert"], [data-slot="alert"]')).not.toBeNull();
    });

    it('shows the type of each time series as a badge in the list', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(browseTab(/^Time series/));

      // Assert
      const row = within(screen.getByRole('table', { name: 'time series' })).getByRole('row', { name: /^Pressure/ });
      expect(within(row).getByText('numeric')).toBeInTheDocument();
    });
  });

  describe('trend', () => {
    it('requests the trend of the selected time series for the default range', async () => {
      // Arrange
      renderView();
      await userEvent.click(browseTab(/^Time series/));

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

      // Assert
      expect(requestedSeries[requestedSeries.length - 1]).toEqual({ ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h' });
    });

    it('shows the chart of the loaded series inside the time series detail', async () => {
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

    it('requests the series again when another range is picked', async () => {
      // Arrange
      seriesStorage = { status: 'pending', data: undefined, isRefreshing: false, refetch: vi.fn() };
      renderView();
      await userEvent.click(browseTab(/^Time series/));
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

      // Act
      await userEvent.click(screen.getByRole('tab', { name: '30d' }));

      // Assert
      expect(requestedSeries[requestedSeries.length - 1]).toMatchObject({ range: '30d' });
    });

    it('has no trend in the assets or activities views', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(screen.queryByRole('region', { name: 'Trend' })).not.toBeInTheDocument();
      expect(requestedSeries.every((request) => request === null)).toBe(true);
    });
  });

  describe('time series view', () => {
    it('lists every time series, including those without an asset', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(browseTab(/^Time series/));

      // Assert
      const table = within(screen.getByRole('table', { name: 'time series' }));
      expect(table.getAllByRole('button').map((button) => button.textContent)).toEqual(['Flow', 'Orphan', 'Pressure']);
      expect(screen.getByText('Select a time series')).toBeInTheDocument();
    });

    it('shows the selected time series with its latest value, assets and activities', async () => {
      // Arrange
      latestStorage = {
        status: 'success',
        values: new Map<string, LatestValue>([['sp.test:ts1', { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42 }]]),
      };
      renderView();
      await userEvent.click(browseTab(/^Time series/));

      // Act
      await userEvent.click(screen.getByRole('button', { name: 'Pressure' }));

      // Assert
      const detail = within(screen.getByRole('region', { name: 'Details for Pressure' }));
      expect(detail.getByText('42 (2024-01-02 03:04 UTC)')).toBeInTheDocument();
      expect(detail.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(detail.getByRole('button', { name: 'Inspection' })).toBeInTheDocument();
      expect(requestedRefs[requestedRefs.length - 1]).toEqual([ref('ts1')]);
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
      expect(screen.getByRole('button', { name: 'Pump A' }).closest('tr')).toHaveClass('bg-muted-background');
    });
  });

  describe('activities view', () => {
    it('lists every activity, including those without an asset', async () => {
      // Arrange
      renderView();

      // Act
      await userEvent.click(browseTab(/^Activities/));

      // Assert
      const table = within(screen.getByRole('table', { name: 'activities' }));
      expect(table.getAllByRole('button').map((button) => button.textContent)).toEqual(['Inspection', 'Standalone']);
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
      expect(requestedRefs[requestedRefs.length - 1]).toEqual([ref('ts1')]);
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

  describe('long lists', () => {
    it('renders at most the maximum number of rows and says how many are hidden', () => {
      // Arrange
      const assets = Array.from({ length: MAX_LIST_ROWS + 3 }, (_, index) => makeAsset(`a${index}`, { name: `Asset ${String(index).padStart(4, '0')}` }));
      storage = successStorage({ assets, timeSeries: [], activities: [], files: [] });

      // Act
      renderView();

      // Assert
      expect(within(screen.getByRole('table', { name: 'assets' })).getAllByRole('row')).toHaveLength(MAX_LIST_ROWS + 1);
      expect(screen.getByText('3 more not shown. Refine your search to find them.')).toBeInTheDocument();
    });

    it('does not mention hidden rows when everything fits', () => {
      // Act
      renderView();

      // Assert
      expect(screen.queryByText(/more not shown/)).not.toBeInTheDocument();
    });
  });

  function renderView() {
    const deps: AssetsViewModelContextType = {
      useCdfDatasetStorage: () => storage,
      useLatestValuesStorage: (refs) => {
        requestedRefs.push(refs);
        return latestStorage;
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

function makeDataset(): CdfDataset {
  return {
    assets: [makeAsset('a1', { name: 'Pump A' }), makeAsset('a2', { name: 'Valve B' })],
    timeSeries: [
      makeTimeSeries('ts1', { name: 'Pressure', assets: [ref('a1')] }),
      makeTimeSeries('ts2', { name: 'Flow', assets: [ref('a1')] }),
      makeTimeSeries('ts-orphan', { name: 'Orphan' }),
    ],
    activities: [
      makeActivity('act1', { name: 'Inspection', assets: [ref('a1')], timeSeries: [ref('ts1')] }),
      makeActivity('act-orphan', { name: 'Standalone' }),
    ],
    files: [makeFile('f1', { assets: [ref('a1')] })],
  };
}

function successStorage(dataset: CdfDataset): CdfDatasetStorage {
  return { status: 'success', data: linkDataset(dataset), error: null, refetch: vi.fn() };
}
