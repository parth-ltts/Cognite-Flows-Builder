import type { AggregationResponse, NodeAndEdgeCollectionResponseWithCursorV3Response, ByIdsResponse } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createCatalogService, PAGE_SIZE, type CatalogClient } from './CatalogService';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

import { makeEdge, makeNode } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type Aggregate = CatalogClient['aggregate'];
type List = CatalogClient['list'];
type Search = CatalogClient['search'];

describe('createCatalogService', () => {
  describe('overview', () => {
    it('counts the instances of each view with an aggregate, without listing any', async () => {
      // Arrange
      const { client, aggregate, list } = makeClient({ counts: { CogniteAsset: 1103, CogniteTimeSeries: 363, CogniteActivity: 2850, CogniteFile: 25 } });

      // Act
      const overview = await makeService(client).overview();

      // Assert
      expect(overview.totals).toEqual({ assets: 1103, timeSeries: 363, activities: 2850, files: 25 });
      expect(list).not.toHaveBeenCalled();
      const totalCalls = aggregate.mock.calls.map(([params]) => params).filter((params) => params.filter === undefined);
      expect(totalCalls.map((params) => params.view)).toEqual(
        expect.arrayContaining([ASSET_VIEW, TIME_SERIES_VIEW, ACTIVITY_VIEW, FILE_VIEW])
      );
      for (const params of totalCalls) {
        expect(params.instanceType).toBe('node');
        expect(params.aggregates).toEqual([{ count: {} }]);
      }
    });

    it('counts the time series, activities and files that have no asset, by filtering on the missing property', async () => {
      // Arrange
      const { client, aggregate } = makeClient({
        counts: { CogniteAsset: 10, CogniteTimeSeries: 5, CogniteActivity: 5, CogniteFile: 5 },
        unlinked: { CogniteTimeSeries: 1, CogniteActivity: 2, CogniteFile: 15 },
      });

      // Act
      const overview = await makeService(client).overview();

      // Assert
      expect(overview.unlinked).toEqual({ timeSeries: 1, activities: 2, files: 15 });
      const filtered = aggregate.mock.calls.map(([params]) => params).filter((params) => params.filter !== undefined);
      expect(filtered.map((params) => params.view.externalId).sort()).toEqual(['CogniteActivity', 'CogniteFile', 'CogniteTimeSeries']);
      for (const params of filtered) {
        expect(params.filter).toEqual({ not: { exists: { property: ['cdf_cdm', `${params.view.externalId}/v1`, 'assets'] } } });
      }
    });

    it('treats a missing aggregate value as zero', async () => {
      // Arrange
      const { client } = makeClient({ emptyAggregates: true });

      // Act
      const overview = await makeService(client).overview();

      // Assert
      expect(overview.totals).toEqual({ assets: 0, timeSeries: 0, activities: 0, files: 0 });
    });

    it('rejects with the original error when a count fails permanently', async () => {
      // Arrange
      const failure = { status: 403 };
      const { client, aggregate } = makeClient();
      aggregate.mockRejectedValue(failure);

      // Act / Assert
      await expect(makeService(client).overview()).rejects.toBe(failure);
    });
  });

  describe('pages', () => {
    it('lists the first page of assets with one page of nodes in the view, no search', async () => {
      // Arrange
      const { client, list, search } = makeClient({ listPages: [{ items: [makeNode(ASSET_VIEW, 'a1', { name: 'Pump' })], nextCursor: 'c2' }] });

      // Act
      const page = await makeService(client).assets({ search: '', cursor: null });

      // Assert
      expect(list).toHaveBeenCalledWith({ instanceType: 'node', sources: [{ source: ASSET_VIEW }], limit: PAGE_SIZE, cursor: undefined });
      expect(search).not.toHaveBeenCalled();
      expect(page.items.map((asset) => asset.name)).toEqual(['Pump']);
      expect(page.nextCursor).toBe('c2');
      expect(page.limited).toBe(false);
    });

    it('continues from the cursor and reports no more when the last page is reached', async () => {
      // Arrange
      const { client, list } = makeClient({ listPages: [{ items: [makeNode(TIME_SERIES_VIEW, 'ts9')] }] });

      // Act
      const page = await makeService(client).timeSeries({ search: '', cursor: 'c2' });

      // Assert
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ cursor: 'c2', sources: [{ source: TIME_SERIES_VIEW }] }));
      expect(page.nextCursor).toBeNull();
    });

    it('lists activities from the activity view', async () => {
      // Arrange
      const { client, list } = makeClient({ listPages: [{ items: [makeNode(ACTIVITY_VIEW, 'act1', { name: 'Inspection' })] }] });

      // Act
      const page = await makeService(client).activities({ search: '', cursor: null });

      // Assert
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ sources: [{ source: ACTIVITY_VIEW }] }));
      expect(page.items.map((activity) => activity.name)).toEqual(['Inspection']);
    });

    it('skips edges among the items', async () => {
      // Arrange
      const { client } = makeClient({ listPages: [{ items: [makeEdge(), makeNode(ASSET_VIEW, 'a1')] }] });

      // Act
      const page = await makeService(client).assets({ search: '', cursor: null });

      // Assert
      expect(page.items.map((asset) => asset.ref.externalId)).toEqual(['a1']);
    });

    it('does not fetch a second page by itself', async () => {
      // Arrange
      const { client, list } = makeClient({ listPages: [{ items: [makeNode(ASSET_VIEW, 'a1')], nextCursor: 'c2' }] });

      // Act
      await makeService(client).assets({ search: '', cursor: null });

      // Assert
      expect(list).toHaveBeenCalledTimes(1);
    });
  });

  describe('search', () => {
    it('searches name and description on the server and does not list', async () => {
      // Arrange
      const { client, list, search } = makeClient({ searchItems: [makeNode(ASSET_VIEW, 'a1', { name: 'Pump A' })] });

      // Act
      const page = await makeService(client).assets({ search: '  pump  ', cursor: null });

      // Assert
      expect(search).toHaveBeenCalledWith({
        view: ASSET_VIEW,
        query: 'pump',
        instanceType: 'node',
        properties: ['name', 'description'],
        limit: PAGE_SIZE,
      });
      expect(list).not.toHaveBeenCalled();
      expect(page.items.map((asset) => asset.name)).toEqual(['Pump A']);
      expect(page.nextCursor).toBeNull();
      expect(page.limited).toBe(false);
    });

    it('says the matches were limited when the search filled a whole page', async () => {
      // Arrange
      const items = Array.from({ length: PAGE_SIZE }, (_, index) => makeNode(TIME_SERIES_VIEW, `ts${index}`));
      const { client } = makeClient({ searchItems: items });

      // Act
      const page = await makeService(client).timeSeries({ search: 'flow', cursor: null });

      // Assert
      expect(page.items).toHaveLength(PAGE_SIZE);
      expect(page.limited).toBe(true);
    });

    it('searches the view that matches the list', async () => {
      // Arrange
      const { client, search } = makeClient();

      // Act
      await makeService(client).activities({ search: 'inspection', cursor: null });

      // Assert
      expect(search).toHaveBeenCalledWith(expect.objectContaining({ view: ACTIVITY_VIEW }));
    });

    it('treats a blank search as no search', async () => {
      // Arrange
      const { client, list, search } = makeClient();

      // Act
      await makeService(client).assets({ search: '   ', cursor: null });

      // Assert
      expect(list).toHaveBeenCalledTimes(1);
      expect(search).not.toHaveBeenCalled();
    });
  });

  describe('failures', () => {
    it('retries a transient failure of a page request', async () => {
      // Arrange
      const { client, list } = makeClient();
      list.mockReset();
      list.mockRejectedValueOnce({ status: 503 }).mockResolvedValue({ items: [makeNode(ASSET_VIEW, 'a1')] });

      // Act
      const page = await makeService(client).assets({ search: '', cursor: null });

      // Assert
      expect(page.items).toHaveLength(1);
      expect(list).toHaveBeenCalledTimes(2);
    });

    it('rejects with the original error when a search fails permanently', async () => {
      // Arrange
      const failure = { status: 403 };
      const { client, search } = makeClient();
      search.mockReset();
      search.mockRejectedValue(failure);

      // Act / Assert
      await expect(makeService(client).assets({ search: 'x', cursor: null })).rejects.toBe(failure);
    });
  });
});

type ClientOptions = {
  counts?: Partial<Record<'CogniteAsset' | 'CogniteTimeSeries' | 'CogniteActivity' | 'CogniteFile', number>>;
  unlinked?: Partial<Record<'CogniteTimeSeries' | 'CogniteActivity' | 'CogniteFile', number>>;
  emptyAggregates?: boolean;
  listPages?: NodeAndEdgeCollectionResponseWithCursorV3Response[];
  searchItems?: ByIdsResponse['items'];
};

function makeClient({ counts = {}, unlinked = {}, emptyAggregates = false, listPages = [{ items: [] }], searchItems = [] }: ClientOptions = {}) {
  const aggregate = vi.fn<Aggregate>((params): Promise<AggregationResponse> => {
    if (emptyAggregates) return Promise.resolve({ items: [] });
    const name = params.view.externalId;
    const table = params.filter ? unlinked : counts;
    const value = table[name as keyof typeof table] ?? 0;
    return Promise.resolve({ items: [{ instanceType: 'node', aggregates: [{ aggregate: 'count', value }] }] });
  });
  let page = 0;
  const list = vi.fn<List>(() => Promise.resolve(listPages[Math.min(page++, listPages.length - 1)] ?? { items: [] }));
  const search = vi.fn<Search>(() => Promise.resolve({ items: searchItems }));
  const client: CatalogClient = { aggregate, list, search };
  return { client, aggregate, list, search };
}

function makeService(client: CatalogClient) {
  return createCatalogService(client, {
    taskRunner: new ConcurrencyLimitedTaskRunner(4),
    retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
  });
}

