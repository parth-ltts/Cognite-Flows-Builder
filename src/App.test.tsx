import type { HostAppAPI, ConnectToHostAppResult } from '@cognite/app-sdk';
import { CogniteClient } from '@cognite/sdk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';

import { makeActivity, makeAsset, makeFile, makeTimeSeries, ref } from '@/__mocks__/cdfNodes';
import { stubChartLayout } from '@/__mocks__/chartLayout';
import type { CdfDataService } from '@/cdf/CdfDataService';
import type { LatestValueService } from '@/cdf/LatestValueService';
import type { SeriesService } from '@/cdf/SeriesService';
import type { CdfDataset, LatestValue } from '@/cdf/types';
import { CdfDatasetStorageContext } from '@/cdf/useCdfDatasetStorage';
import { LatestValuesStorageContext } from '@/cdf/useLatestValuesStorage';
import { SeriesStorageContext } from '@/cdf/useSeriesStorage';
import { DEFAULT_ASSETS_STATE, type AssetsState } from '@/state/assetsState';

type AppDeps = NonNullable<ComponentProps<typeof App>['deps']>;
type AppApi = Pick<HostAppAPI, 'syncInternalState'>;

describe('App', () => {
  let loadDataset: ReturnType<typeof vi.fn<CdfDataService['loadDataset']>>;
  let retrieveLatest: ReturnType<typeof vi.fn<LatestValueService['retrieveLatest']>>;
  let retrieveSeries: ReturnType<typeof vi.fn<SeriesService['retrieveSeries']>>;

  beforeEach(() => {
    vi.clearAllMocks();
    stubChartLayout();
    retrieveSeries = vi.fn<SeriesService['retrieveSeries']>(() =>
      Promise.resolve({
        kind: 'numeric',
        points: [1, 3, 2].map((value, index) => ({ timestamp: Date.UTC(2024, 5, 15, index), value, label: null })),
      })
    );
    loadDataset = vi.fn<CdfDataService['loadDataset']>(() => Promise.resolve(makeDataset()));
    retrieveLatest = vi.fn<LatestValueService['retrieveLatest']>(() =>
      Promise.resolve(new Map<string, LatestValue>([['sp.test:ts1', { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42 }]]))
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the project loading state while connecting to the host', () => {
    renderApp({ deps: makeLoadingDeps() });
    expect(screen.getByText('Loading project...')).toBeInTheDocument();
  });

  it('shows the totals and every asset with its linked counts once loaded', async () => {
    // Act
    renderApp();

    // Assert
    expect(await screen.findByRole('heading', { level: 1, name: 'Assets 360' })).toBeInTheDocument();
    const tiles = within(screen.getByRole('list', { name: 'Totals' })).getAllByRole('listitem');
    expect(tiles.map((tile) => tile.textContent)).toEqual(['Assets2', 'Time series2', 'Activities1', 'Files1']);
    expect(screen.getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Valve B' })).toBeInTheDocument();
  });

  it('reports items that are not linked to any asset', async () => {
    // Act
    renderApp();

    // Assert
    expect(await screen.findByText(/Not linked to any asset: 1 time series, 0 activities, 0 files/)).toBeInTheDocument();
  });

  it('shows the time series, activities and files of the selected asset, with the latest value', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Pump A' }));

    // Assert
    const detail = within(screen.getByRole('region', { name: 'Details for Pump A' }));
    expect(detail.getByRole('cell', { name: 'Pressure' })).toBeInTheDocument();
    expect(await detail.findByRole('cell', { name: '42 (2024-01-02 03:04 UTC)' })).toBeInTheDocument();
    expect(retrieveLatest).toHaveBeenCalledWith([ref('ts1')]);
    await user.click(detail.getByRole('tab', { name: /Activities/ }));
    expect(detail.getByRole('cell', { name: 'Inspection' })).toBeInTheDocument();
    await user.click(detail.getByRole('tab', { name: /Files/ }));
    expect(detail.getByRole('cell', { name: 'manual.pdf' })).toBeInTheDocument();
  });

  it('shows an empty message for an asset without linked items', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Valve B' }));

    // Assert
    expect(screen.getByText('No time series linked to this asset.')).toBeInTheDocument();
  });

  it('filters the asset list by the search text', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Pump A' });

    // Act
    await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'valve');

    // Assert
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Pump A' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Valve B' })).toBeInTheDocument();
  });

  it('lists time series that belong to no asset and shows the latest value of a selected one', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Pump A' });

    // Act
    await user.click(browseTab(/^Time series/));
    await user.click(screen.getByRole('button', { name: 'Pressure' }));

    // Assert
    expect(screen.getByRole('button', { name: 'Orphan' })).toBeInTheDocument();
    const detail = within(screen.getByRole('region', { name: 'Details for Pressure' }));
    expect(await detail.findByText('42 (2024-01-02 03:04 UTC)')).toBeInTheDocument();
    expect(detail.getByRole('button', { name: 'Inspection' })).toBeInTheDocument();
  });

  it('draws the trend of a selected time series and loads another range when one is picked', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Pump A' });

    // Act
    await user.click(browseTab(/^Time series/));
    await user.click(screen.getByRole('button', { name: 'Pressure' }));

    // Assert
    const trend = within(await screen.findByRole('region', { name: 'Trend' }));
    expect(await trend.findByRole('img', { name: /^Pressure over the last 24 hours: 3 points/ })).toBeInTheDocument();
    expect(retrieveSeries).toHaveBeenCalledWith({
      ref: ref('ts1'),
      valueType: 'numeric',
      isStep: false,
      range: '24h',
      now: Date.UTC(2024, 5, 15, 12),
    });

    await user.click(trend.getByRole('tab', { name: '7d' }));
    await waitFor(() => expect(retrieveSeries).toHaveBeenCalledWith(expect.objectContaining({ range: '7d' })));
  });

  it('shows an error with a retry when the trend cannot be loaded, without breaking the rest of the detail', async () => {
    // Arrange
    retrieveSeries.mockRejectedValueOnce(new Error('Forbidden'));
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Pump A' });

    // Act
    await user.click(browseTab(/^Time series/));
    await user.click(screen.getByRole('button', { name: 'Pressure' }));

    // Assert
    const trend = within(await screen.findByRole('region', { name: 'Trend' }));
    expect(await trend.findByText('Could not load the datapoints of this time series.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Assets (1)' })).toBeInTheDocument();
    await user.click(trend.getByRole('button', { name: 'Retry' }));
    expect(await trend.findByRole('img')).toBeInTheDocument();
  });

  it('keeps working when the latest values cannot be read', async () => {
    // Arrange
    retrieveLatest.mockRejectedValue(new Error('Forbidden'));
    renderApp();
    const user = userEvent.setup();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Pump A' }));

    // Assert
    const detail = within(screen.getByRole('region', { name: 'Details for Pump A' }));
    expect(detail.getByRole('cell', { name: 'Pressure' })).toBeInTheDocument();
    await waitFor(() => expect(retrieveLatest).toHaveBeenCalled());
    expect(screen.queryByText('Failed to load data from CDF.')).not.toBeInTheDocument();
  });

  it('follows a link from an activity to its time series and from there to an asset', async () => {
    // Arrange
    renderApp();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Pump A' });

    // Act
    await user.click(browseTab(/^Activities/));
    await user.click(screen.getByRole('button', { name: 'Inspection' }));
    await user.click(within(screen.getByRole('region', { name: 'Details for Inspection' })).getByRole('button', { name: 'Pressure' }));
    await user.click(within(screen.getByRole('region', { name: 'Details for Pressure' })).getByRole('button', { name: 'Pump A' }));

    // Assert
    expect(browseTab(/^Assets/)).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('region', { name: 'Details for Pump A' })).toBeInTheDocument();
  });

  it('syncs the view, selection and tab to the host once they settle', async () => {
    // Arrange
    const api = makeApi();
    renderApp({ api });
    const user = userEvent.setup();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Pump A' }));
    await user.click(screen.getByRole('tab', { name: /Files/ }));

    // Assert: the host is updated once the changes have settled (debounced)
    await waitFor(() =>
      expect(api.syncInternalState).toHaveBeenLastCalledWith(stateJson({ selectedAssetKey: 'sp.test:a1', tab: 'files' }))
    );
  });

  it('restores the view, selection and tab from the initial state', async () => {
    // Arrange
    const initialState = stateJson({ view: 'timeSeries', selectedTimeSeriesKey: 'sp.test:ts1', selectedAssetKey: 'sp.test:a1', tab: 'files' });

    // Act
    renderApp({ initialState });

    // Assert
    const detail = await screen.findByRole('region', { name: 'Details for Pressure' });
    expect(browseTab(/^Time series/)).toHaveAttribute('aria-selected', 'true');
    expect(within(detail).getByRole('button', { name: 'Pump A' })).toBeInTheDocument();
  });

  it('shows the error and loads again when retry is clicked', async () => {
    // Arrange
    loadDataset.mockRejectedValueOnce(new Error('Request failed'));
    renderApp();
    const user = userEvent.setup();

    // Act
    expect(await screen.findByText('Request failed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    // Assert
    expect(await screen.findByRole('button', { name: 'Pump A' })).toBeInTheDocument();
    expect(loadDataset).toHaveBeenCalledTimes(2);
  });

  it('shows an empty state when the project has no data', async () => {
    // Arrange
    loadDataset.mockResolvedValue({ assets: [], timeSeries: [], activities: [], files: [] });

    // Act
    renderApp();

    // Assert
    expect(await screen.findByText('No data found')).toBeInTheDocument();
  });

  function renderApp({
    deps = makeDeps(),
    api = makeApi(),
    initialState,
  }: { deps?: AppDeps; api?: AppApi; initialState?: string } = {}) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const dataSource = { service: { loadDataset }, scope: 'test-project' };
    const latestSource = { service: { retrieveLatest }, scope: 'test-project' };
    const seriesSource = { service: { retrieveSeries }, scope: 'test-project', now: () => Date.UTC(2024, 5, 15, 12) };

    return render(
      <QueryClientProvider client={queryClient}>
        <CdfDatasetStorageContext.Provider value={{ useCdfDataSource: () => dataSource }}>
          <LatestValuesStorageContext.Provider value={{ useLatestValueSource: () => latestSource }}>
            <SeriesStorageContext.Provider value={{ useSeriesSource: () => seriesSource }}>
              <App deps={deps} connectToHostApp={() => Promise.resolve({ api, initialState })} />
            </SeriesStorageContext.Provider>
          </LatestValuesStorageContext.Provider>
        </CdfDatasetStorageContext.Provider>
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

function makeDataset(): CdfDataset {
  return {
    assets: [makeAsset('a1', { name: 'Pump A', tags: ['rotating'] }), makeAsset('a2', { name: 'Valve B' })],
    timeSeries: [
      makeTimeSeries('ts1', { name: 'Pressure', assets: [ref('a1')] }),
      makeTimeSeries('ts-orphan', { name: 'Orphan' }),
    ],
    activities: [makeActivity('act1', { name: 'Inspection', timeSeries: [ref('ts1')] })],
    files: [makeFile('f1', { name: 'manual.pdf', assets: [ref('a1')], mimeType: 'application/pdf' })],
  };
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
