import type { NodeOrEdge } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createCdfDataService, type InstancesListClient } from './CdfDataService';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

import { makeNode, ref } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type ListFn = InstancesListClient['list'];
type ListParams = Parameters<ListFn>[0];
type Page = { items: NodeOrEdge[]; nextCursor?: string };

describe('createCdfDataService', () => {
  it('requests every one of the four Core Data Model views as nodes with page size 1000', async () => {
    // Arrange
    const list = vi.fn<ListFn>(() => Promise.resolve({ items: [] }));
    const service = makeService(list);

    // Act
    await service.loadDataset();

    // Assert
    const requested = list.mock.calls.map(([params]) => params);
    expect(requested.map((params) => params.sources?.[0]?.source)).toEqual(
      expect.arrayContaining([ASSET_VIEW, TIME_SERIES_VIEW, ACTIVITY_VIEW, FILE_VIEW])
    );
    expect(requested).toHaveLength(4);
    for (const params of requested) {
      expect(params.instanceType).toBe('node');
      expect(params.limit).toBe(1000);
    }
  });

  it('maps the nodes of each view into the dataset', async () => {
    // Arrange
    const list = vi.fn<ListFn>((params) =>
      Promise.resolve({ items: itemsFor(params, { 'cdf_cdm/CogniteAsset': [makeNode(ASSET_VIEW, 'a1', { name: 'A1' })] }) })
    );
    const service = makeService(list);

    // Act
    const dataset = await service.loadDataset();

    // Assert
    expect(dataset.assets.map((asset) => asset.name)).toEqual(['A1']);
    expect(dataset.timeSeries).toEqual([]);
    expect(dataset.activities).toEqual([]);
    expect(dataset.files).toEqual([]);
  });

  it('follows nextCursor until every page of a view is fetched', async () => {
    // Arrange
    const pages: Record<string, Page> = {
      first: { items: [makeNode(TIME_SERIES_VIEW, 'ts1', { assets: [ref('a1')] })], nextCursor: 'c2' },
      c2: { items: [makeNode(TIME_SERIES_VIEW, 'ts2')], nextCursor: 'c3' },
      c3: { items: [makeNode(TIME_SERIES_VIEW, 'ts3')] },
    };
    const list = vi.fn<ListFn>((params) => {
      if (params.sources?.[0]?.source.externalId !== 'CogniteTimeSeries') return Promise.resolve({ items: [] });
      return Promise.resolve(pages[params.cursor ?? 'first'] ?? { items: [] });
    });
    const service = makeService(list);

    // Act
    const dataset = await service.loadDataset();

    // Assert
    expect(dataset.timeSeries.map((series) => series.ref.externalId)).toEqual(['ts1', 'ts2', 'ts3']);
    const cursors = list.mock.calls
      .filter(([params]) => params.sources?.[0]?.source.externalId === 'CogniteTimeSeries')
      .map(([params]) => params.cursor);
    expect(cursors).toEqual([undefined, 'c2', 'c3']);
  });

  it('retries a transient failure and still returns all data', async () => {
    // Arrange
    let failedOnce = false;
    const list = vi.fn<ListFn>((params) => {
      const isAssets = params.sources?.[0]?.source.externalId === 'CogniteAsset';
      if (isAssets && !failedOnce) {
        failedOnce = true;
        return Promise.reject({ status: 429 });
      }
      return Promise.resolve({ items: isAssets ? [makeNode(ASSET_VIEW, 'a1')] : [] });
    });
    const service = makeService(list);

    // Act
    const dataset = await service.loadDataset();

    // Assert
    expect(dataset.assets).toHaveLength(1);
  });

  it('lets other requests run while a failed request waits to retry', async () => {
    // Arrange: one slot only; the retry back-off stays closed until another view has been requested.
    let openGate: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    let failedOnce = false;
    const list = vi.fn<ListFn>((params) => {
      const externalId = params.sources?.[0]?.source.externalId;
      if (externalId === 'CogniteAsset' && !failedOnce) {
        failedOnce = true;
        return Promise.reject({ status: 429 });
      }
      if (externalId === 'CogniteFile') openGate();
      return Promise.resolve({ items: [] });
    });
    const service = createCdfDataService(
      { list },
      { taskRunner: new ConcurrencyLimitedTaskRunner(1), retry: { retries: 2, baseDelayMs: 1, sleep: () => gate } }
    );

    // Act / Assert: would hang if the back-off held the only slot
    await expect(service.loadDataset()).resolves.toMatchObject({ assets: [] });
  }, 2000);

  it('rejects with the original error when a request fails permanently', async () => {
    // Arrange
    const failure = { status: 403, message: 'forbidden' };
    const list = vi.fn<ListFn>(() => Promise.reject(failure));
    const service = makeService(list);

    // Act / Assert
    await expect(service.loadDataset()).rejects.toBe(failure);
  });

  it('skips edges returned among the items', async () => {
    // Arrange
    const edge: NodeOrEdge = {
      instanceType: 'edge',
      space: 'sp.test',
      externalId: 'e1',
      version: 1,
      createdTime: 1,
      lastUpdatedTime: 2,
      type: ref('t'),
      startNode: ref('a'),
      endNode: ref('b'),
    };
    const list = vi.fn<ListFn>((params) =>
      Promise.resolve({ items: itemsFor(params, { 'cdf_cdm/CogniteFile': [edge, makeNode(FILE_VIEW, 'f1')] }) })
    );
    const service = makeService(list);

    // Act
    const dataset = await service.loadDataset();

    // Assert
    expect(dataset.files.map((file) => file.ref.externalId)).toEqual(['f1']);
  });
});

function makeService(list: ListFn) {
  return createCdfDataService(
    { list },
    {
      taskRunner: new ConcurrencyLimitedTaskRunner(4),
      retry: { retries: 2, baseDelayMs: 1, sleep: () => Promise.resolve() },
    }
  );
}

function itemsFor(params: ListParams, byView: Record<string, NodeOrEdge[]>): NodeOrEdge[] {
  const source = params.sources?.[0]?.source;
  return source ? (byView[`${source.space}/${source.externalId}`] ?? []) : [];
}
