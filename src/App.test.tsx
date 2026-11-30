import type { HostAppAPI, ConnectToHostAppResult } from '@cognite/app-sdk';
import { CogniteClient } from '@cognite/sdk';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';

import { makeActivity, makeAsset, makeFile, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';
import { EMPTY_OVERVIEW, makeQueryClient, makeServices } from '@/__mocks__/cdfServices';
import { stubChartLayout } from '@/__mocks__/chartLayout';
import { CdfServicesContext } from '@/cdf/cdfServices';
import type { LatestValueService } from '@/cdf/LatestValueService';
import type { SeriesService } from '@/cdf/SeriesService';
import type { LatestValue, Overview } from '@/cdf/types';
import { LatestValuesStorageContext } from '@/cdf/useLatestValuesStorage';
import { SeriesStorageContext } from '@/cdf/useSeriesStorage';
import { DEFAULT_ASSETS_STATE, type AssetsState } from '@/state/assetsState';

type AppDeps = NonNullable<ComponentProps<typeof App>['deps']>;
type AppApi = Pick<HostAppAPI, 'syncInternalState'>;

const OVERVIEW: Overview = {
  totals: { assets: 1103, timeSeries: 363, activities: 2850, files: 25 },
  unlinked: { timeSeries: 0, activities: 0, files: 15 },
};

const PUMP = makeAsset('a1', { name: 'Pump A' });
const VALVE = makeAsset('a2', { name: 'Valve B' });
const PRESSURE = makeTimeSeries('ts1', { name: 'Pressure', assets: [ref('a1')] });
const ORPHAN = makeTimeSeries('ts-orphan', { name: 'Orphan' });
const INSPECTION = makeActivity('act1', { name: 'Inspection', assets: [ref('a1')], timeSeries: [ref('ts1')] });

describe('App', () => {
  let mocks: ReturnType<typeof makeServices>;
  let retrieveLatest: ReturnType<typeof vi.fn<LatestValueService['retrieveLatest']>>;
  let retrieveSeries: ReturnType<typeof vi.fn<SeriesService['retrieveSeries']>>;

  beforeEach(() => {
    vi.clearAllMocks();
    stubChartLayout();
    mocks = makeServices();
    mocks.catalog.overview.mockResolvedValue(OVERVIEW);
    mocks.catalog.assets.mockResolvedValue({ items: [PUMP, VALVE], nextCursor: null, limited: false });
    mocks.catalog.timeSeries.mockResolvedValue({ items: [PRESSURE, ORPHAN], nextCursor: null, limited: false });
    mocks.catalog.activities.mockResolvedValue({ items: [INSPECTION], nextCursor: null, limited: false });
    mocks.related.asset.mockImplementation((key) =>
      Promise.resolve(
        key.externalId === 'a1'
          ? { asset: PUMP, timeSeries: [PRESSURE], activities: [INSPECTION], files: [makeFile('f1', { name: 'manual.pdf' })], truncated: false }
          : { asset: VALVE, timeSeries: [], activities: [], files: [], truncated: false }
      )
    );
    mocks.related.timeSeries.mockImplementation((key) =>
      Promise.resolve(
        key.externalId === 'ts1'
          ? { timeSeries: PRESSURE, assets: [PUMP], activities: [INSPECTION], files: [], truncated: false }
          : { timeSeries: ORPHAN, assets: [], activities: [], files: [], truncated: false }
      )
    );
    mocks.related.activity.mockResolvedValue({ activity: INSPECTION, assets: [PUMP], timeSeries: [PRESSURE], files: [], truncated: false });
    retrieveLatest = vi.fn<LatestValueService['retrieveLatest']>(() =>
      Promise.resolve(new Map<string, LatestValue>([['sp.test:ts1', { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42 }]]))
    );
    retrieveSeries = vi.fn<SeriesService['retrieveSeries']>(() =>
      Promise.resolve({
        kind: 'numeric',
        points: [1, 3, 2].map((value, index) => ({ timestamp: Date.UTC(2024, 5, 15, index), value, label: null })),
        windowEnd: Date.UTC(2024, 5, 15, 2),
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the project loading state while connecting to the host', () => {
    renderApp({ deps: makeLoadingDeps() });
    expect(screen.getByText('Loading project...')).toBeInTheDocument();
  });

  it('shows an error instead of loading forever when the host connection fails', async () => {
    // Arrange
    const connect = () => Promise.reject(new Error('no host'));

    // Act
    render(<App deps={makeDeps()} connectToHostApp={connect} />);

    // Assert
    expect(await screen.findByText('Failed to connect to Fusion host')).toBeInTheDocument();
  });

  describe('what is loaded, and when', () => {
    it('shows the exact totals and the first page of assets, and loads nothing else up front', async () => {
      // Act
      renderApp();

      // Assert
      expect(await screen.findByRole('heading', { level: 1, name: 'Assets 360' })).toBeInTheDocument();
      const tiles = within(screen.getByRole('list', { name: 'Totals' })).getAllByRole('listitem');
      expect(tiles.map((tile) => tile.textContent)).toEqual(['Assets1,103', 'Time series363', 'Activities2,850', 'Files25']);
      expect(await screen.findByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(mocks.catalog.assets).toHaveBeenCalledTimes(1);
      expect(mocks.catalog.assets).toHaveBeenCalledWith({ search: '', cursor: null });
      expect(mocks.catalog.timeSeries).not.toHaveBeenCalled();
      expect(mocks.catalog.activities).not.toHaveBeenCalled();
      expect(mocks.related.asset).not.toHaveBeenCalled();
      expect(mocks.related.timeSeries).not.toHaveBeenCalled();
      expect(mocks.related.activity).not.toHaveBeenCalled();
    });

    it('names only what is not linked to an asset', async () => {
      // Act
      renderApp();

      // Assert
      expect(await screen.findByText('Not linked to any asset: 15 files.')).toBeInTheDocument();
    });

    it('loads the related items only when an asset is selected', async () => {
      // Arrange
      renderApp();
      const user = userEvent.setup();

      // Act
      await user.click(await screen.findByRole('button', { name: 'Pump A' }));

      // Assert
      const detail = within(await screen.findByRole('region', { name: 'Details for Pump A' }));
      expect(await detail.findByRole('cell', { name: 'Pressure' })).toBeInTheDocument();
      expect(mocks.related.asset).toHaveBeenCalledTimes(1);
      expect(mocks.related.asset).toHaveBeenCalledWith(ref('a1'));
      expect(await detail.findByRole('cell', { name: '42 (2024-01-02 03:04 UTC)' })).toBeInTheDocument();
      expect(retrieveLatest).toHaveBeenCalledWith([ref('ts1')]);
      await user.click(detail.getByRole('tab', { name: /Activities/ }));
      expect(detail.getByRole('cell', { name: 'Inspection' })).toBeInTheDocument();
      await user.click(detail.getByRole('tab', { name: /Files/ }));
      expect(detail.getByRole('cell', { name: 'manual.pdf' })).toBeInTheDocument();
    });

    it('loads the next page only when asked, and adds it to the list', async () => {
      // Arrange
      mocks.catalog.assets
        .mockResolvedValueOnce({ items: [PUMP], nextCursor: 'c2', limited: false })
        .mockResolvedValueOnce({ items: [VALVE], nextCursor: null, limited: false });
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });
      expect(mocks.catalog.assets).toHaveBeenCalledTimes(1);

      // Act
      await user.click(screen.getByRole('button', { name: 'Load more' }));

      // Assert
      expect(await screen.findByRole('button', { name: 'Valve B' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(mocks.catalog.assets).toHaveBeenLastCalledWith({ search: '', cursor: 'c2' });
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('searches on the server once the user stops typing', async () => {
      // Arrange
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });
      mocks.catalog.assets.mockResolvedValue({ items: [VALVE], nextCursor: null, limited: false });

      // Act
      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'valve');

      // Assert
      await waitFor(() => expect(mocks.catalog.assets).toHaveBeenCalledWith({ search: 'valve', cursor: null }));
      expect(await screen.findByRole('button', { name: 'Valve B' })).toBeInTheDocument();
      const searches = mocks.catalog.assets.mock.calls.map(([request]) => request.search);
      expect(searches).toEqual(['', 'valve']);
    });
  });

  describe('time series and activities', () => {
    it('lists time series that belong to no asset and loads a selected one with its latest value', async () => {
      // Arrange
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });

      // Act
      await user.click(browseTab(/^Time series/));
      await user.click(await screen.findByRole('button', { name: 'Pressure' }));

      // Assert
      expect(screen.getByRole('button', { name: 'Orphan' })).toBeInTheDocument();
      const detail = within(await screen.findByRole('region', { name: 'Details for Pressure' }));
      expect(await detail.findByText('42 (2024-01-02 03:04 UTC)')).toBeInTheDocument();
      expect(detail.getByRole('button', { name: 'Inspection' })).toBeInTheDocument();
      expect(mocks.related.timeSeries).toHaveBeenCalledWith(ref('ts1'));
    });

    it('draws the trend of a selected time series and loads another range when one is picked', async () => {
      // Arrange
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });

      // Act
      await user.click(browseTab(/^Time series/));
      await user.click(await screen.findByRole('button', { name: 'Pressure' }));

      // Assert
      const trend = within(await screen.findByRole('region', { name: 'Trend' }));
      expect(await trend.findByRole('img', { name: /^Pressure over 24 hours up to 2024-06-15 02:00 UTC: 3 points/ })).toBeInTheDocument();
      expect(retrieveSeries).toHaveBeenCalledWith({ ref: ref('ts1'), valueType: 'numeric', isStep: false, range: '24h' });
      await user.click(trend.getByRole('tab', { name: '7d' }));
      await waitFor(() => expect(retrieveSeries).toHaveBeenCalledWith(expect.objectContaining({ range: '7d' })));
    });

    it('shows an error with a retry when the trend cannot be loaded, without breaking the rest of the details', async () => {
      // Arrange
      retrieveSeries.mockRejectedValueOnce(new Error('Forbidden'));
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });

      // Act
      await user.click(browseTab(/^Time series/));
      await user.click(await screen.findByRole('button', { name: 'Pressure' }));

      // Assert
      const trend = within(await screen.findByRole('region', { name: 'Trend' }));
      expect(await trend.findByText('Could not load the datapoints of this time series.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Assets (1)' })).toBeInTheDocument();
      await user.click(trend.getByRole('button', { name: 'Retry' }));
      expect(await trend.findByRole('img')).toBeInTheDocument();
    });

    it('follows a link from an activity to its time series and from there to an asset', async () => {
      // Arrange
      renderApp();
      const user = userEvent.setup();
      await screen.findByRole('button', { name: 'Pump A' });

      // Act
      await user.click(browseTab(/^Activities/));
      await user.click(await screen.findByRole('button', { name: 'Inspection' }));
      await user.click(within(await screen.findByRole('region', { name: 'Details for Inspection' })).getByRole('button', { name: 'Pressure' }));
      await user.click(within(await screen.findByRole('region', { name: 'Details for Pressure' })).getByRole('button', { name: 'Pump A' }));

      // Assert
      expect(browseTab(/^Assets/)).toHaveAttribute('aria-selected', 'true');
      expect(await screen.findByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
    });
  });

  describe('failures and empty states', () => {
    it('shows the error and loads the totals again when retry is clicked', async () => {
      // Arrange
      mocks.catalog.overview.mockRejectedValueOnce(new Error('Request failed'));
      renderApp();
      const user = userEvent.setup();

      // Act
      expect(await screen.findByText('Request failed')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Retry' }));

      // Assert
      expect(await screen.findByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(mocks.catalog.overview).toHaveBeenCalledTimes(2);
    });

    it('shows a failed list with a retry inside the list, keeping the totals', async () => {
      // Arrange
      mocks.catalog.assets.mockRejectedValueOnce(new Error('Forbidden'));
      renderApp();
      const user = userEvent.setup();

      // Act
      expect(await screen.findByText('Could not load the assets.')).toBeInTheDocument();
      expect(screen.getByRole('list', { name: 'Totals' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Retry' }));

      // Assert
      expect(await screen.findByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    });

    it('shows a failed detail with a retry, keeping the list', async () => {
      // Arrange
      mocks.related.asset.mockRejectedValueOnce(new Error('Forbidden'));
      renderApp();
      const user = userEvent.setup();

      // Act
      await user.click(await screen.findByRole('button', { name: 'Pump A' }));

      // Assert
      expect(await screen.findByText('Could not load the details of this asset.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Valve B' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
    });

    it('shows an empty state when the project has no data', async () => {
      // Arrange
      mocks.catalog.overview.mockResolvedValue(EMPTY_OVERVIEW);

      // Act
      renderApp();

      // Assert
      expect(await screen.findByText('No data found')).toBeInTheDocument();
    });
  });

  describe('host state', () => {
    it('syncs the view, selection and tab to the host once they settle', async () => {
      // Arrange
      const api = makeApi();
      renderApp({ api });
      const user = userEvent.setup();

      // Act
      await user.click(await screen.findByRole('button', { name: 'Pump A' }));
      await user.click(await screen.findByRole('tab', { name: /Files/ }));

      // Assert: the host is updated once the changes have settled (debounced)
      await waitFor(() =>
        expect(api.syncInternalState).toHaveBeenLastCalledWith(stateJson({ selectedAssetKey: 'sp.test:a1', tab: 'files' }))
      );
    });

    it('restores the view, selection and tab from the initial state, loading only what that needs', async () => {
      // Arrange
      const initialState = stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts1', tab: 'files' });

      // Act
      renderApp({ initialState });

      // Assert
      const detail = await screen.findByRole('region', { name: 'Details for Pressure' });
      expect(browseTab(/^Time series/)).toHaveAttribute('aria-selected', 'true');
      expect(within(detail).getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
      expect(mocks.related.timeSeries).toHaveBeenCalledWith(ref('ts1'));
      expect(mocks.related.asset).not.toHaveBeenCalled();
    });

    it('says a restored selection no longer exists instead of failing', async () => {
      // Arrange
      mocks.related.asset.mockResolvedValue(null);
      const initialState = stateJson({ selectedAssetKey: 'sp.test:gone' });

      // Act
      renderApp({ initialState });

      // Assert
      expect(await screen.findByText('Asset not found')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    });
  });

  function renderApp({
    deps = makeDeps(),
    api = makeApi(),
    initialState,
  }: { deps?: AppDeps; api?: AppApi; initialState?: string } = {}) {
    const queryClient = makeQueryClient();
    const latestSource = { service: { retrieveLatest }, scope: 'test-project' };
    const seriesSource = { service: { retrieveSeries }, scope: 'test-project' };

    return render(
      <QueryClientProvider client={queryClient}>
        <CdfServicesContext.Provider value={{ useCdfServices: () => mocks.services }}>
          <LatestValuesStorageContext.Provider value={{ useLatestValueSource: () => latestSource }}>
            <SeriesStorageContext.Provider value={{ useSeriesSource: () => seriesSource }}>
              <App deps={deps} connectToHostApp={() => Promise.resolve({ api, initialState })} />
            </SeriesStorageContext.Provider>
          </LatestValuesStorageContext.Provider>
        </CdfServicesContext.Provider>
      </QueryClientProvider>
    );
  }
});

/** One of the three top-level tabs (Assets, Time series, Activities). */
function browseTab(name: RegExp): HTMLElement {
  return within(screen.getByRole('tablist', { name: 'Browse by' })).getByRole('tab', { name });
}

function stateJson(patch: Partial<AssetsState>): string {
  return JSON.stringify({ ...DEFAULT_ASSETS_STATE, ...patch });
}

function makeApi(): AppApi {
  return {
    syncInternalState: vi.fn<HostAppAPI['syncInternalState']>(() => Promise.resolve(true)),
  };
}

function makeDeps(): AppDeps {
  return {
    connectToHostApp: vi.fn<AppDeps['connectToHostApp']>(() =>
      Promise.resolve({
        api: {
          getProject: vi.fn<HostAppAPI['getProject']>(() => Promise.resolve('publicdatacdm')),
          getBaseUrl: vi.fn<HostAppAPI['getBaseUrl']>(() => Promise.resolve('https://cognite.test')),
          getAccessToken: vi.fn<HostAppAPI['getAccessToken']>(() => Promise.resolve('test-token')),
          getAppId: vi.fn<HostAppAPI['getAppId']>(() => Promise.resolve('test-app-id')),
        } as Partial<HostAppAPI> as HostAppAPI,
      })
    ),
    createClient: vi.fn<AppDeps['createClient']>((config) => new CogniteClient(config)),
  };
}

function makeLoadingDeps(): AppDeps {
  return {
    connectToHostApp: vi.fn<AppDeps['connectToHostApp']>(() => new Promise<ConnectToHostAppResult>(() => undefined)),
    createClient: vi.fn<AppDeps['createClient']>((config) => new CogniteClient(config)),
  };
}
