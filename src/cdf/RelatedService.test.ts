import type { NodeDefinition, NodeOrEdge, QueryRequest } from '@cognite/sdk';
import { describe, expect, it, vi } from 'vitest';

import { createRelatedService, MAX_RELATED, type RelatedClient } from './RelatedService';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW } from './views';

import { makeNode, ref } from '@/__mocks__/cdfNodes';
import { ConcurrencyLimitedTaskRunner } from '@/lib/taskRunner';

type Retrieve = RelatedClient['retrieve'];
type Query = RelatedClient['query'];
type Answers = Record<string, NodeOrEdge[]>;

describe('createRelatedService', () => {
  describe('asset', () => {
    it('is null when the asset does not exist', async () => {
      // Arrange
      const { client } = makeClient();

      // Act / Assert
      await expect(makeService(client).asset(ref('missing'))).resolves.toBeNull();
    });

    it('reads the asset itself by instance ID from the asset view', async () => {
      // Arrange
      const { client, retrieve } = makeClient({ store: [makeNode(ASSET_VIEW, 'a1', { name: 'Pump A' })] });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      expect(retrieve).toHaveBeenCalledWith({
        items: [{ instanceType: 'node', space: 'sp.test', externalId: 'a1' }],
        sources: [{ source: ASSET_VIEW }],
      });
      expect(linked?.asset.name).toBe('Pump A');
    });

    it('finds the time series, activities and files that point at the asset in one filtered query', async () => {
      // Arrange
      const { client, query } = makeClient({ store: [makeNode(ASSET_VIEW, 'a1')] });

      // Act
      await makeService(client).asset(ref('a1'));

      // Assert
      const request = query.mock.calls[0]?.[0];
      expect(Object.keys(request?.with ?? {}).sort()).toEqual(['activities', 'files', 'timeSeries']);
      expect(request?.with.timeSeries).toEqual({
        nodes: {
          filter: {
            and: [
              { hasData: [TIME_SERIES_VIEW] },
              { containsAny: { property: ['cdf_cdm', 'CogniteTimeSeries/v1', 'assets'], values: [{ space: 'sp.test', externalId: 'a1' }] } },
            ],
          },
        },
        limit: MAX_RELATED + 1,
      });
      expect(request?.with.files).toMatchObject({
        nodes: { filter: { and: [{ hasData: [FILE_VIEW] }, { containsAny: { property: ['cdf_cdm', 'CogniteFile/v1', 'assets'] } }] } },
      });
      expect(request?.select.timeSeries?.sources?.[0]?.source).toEqual(TIME_SERIES_VIEW);
      expect(request?.select.timeSeries?.sources?.[0]?.properties).toContain('assets');
      expect(request?.select.timeSeries?.sources?.[0]?.properties).not.toContain('*');
    });

    it('maps the related items and sorts them by name', async () => {
      // Arrange
      const { client } = makeClient({
        store: [makeNode(ASSET_VIEW, 'a1')],
        answers: () => ({
          timeSeries: [makeNode(TIME_SERIES_VIEW, 'ts-b', { name: 'Beta' }), makeNode(TIME_SERIES_VIEW, 'ts-a', { name: 'Alpha' })],
          activities: [],
          files: [makeNode(FILE_VIEW, 'f1', { name: 'manual.pdf' })],
        }),
      });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      expect(linked?.timeSeries.map((series) => series.name)).toEqual(['Alpha', 'Beta']);
      expect(linked?.files.map((file) => file.name)).toEqual(['manual.pdf']);
      expect(linked?.truncated).toBe(false);
    });

    it('also finds activities that use the asset’s time series, without duplicating ones that reference the asset directly', async () => {
      // Arrange
      let call = 0;
      const { client, query } = makeClient({
        store: [makeNode(ASSET_VIEW, 'a1')],
        answers: (): Answers => {
          call += 1;
          return call === 1
            ? {
                timeSeries: [makeNode(TIME_SERIES_VIEW, 'ts1', { name: 'Pressure' })],
                activities: [makeNode(ACTIVITY_VIEW, 'act-direct', { name: 'Direct' })],
                files: [],
              }
            : { activities: [makeNode(ACTIVITY_VIEW, 'act-direct', { name: 'Direct' }), makeNode(ACTIVITY_VIEW, 'act-ts', { name: 'ViaSeries' })] };
        },
      });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      expect(query).toHaveBeenCalledTimes(2);
      expect(query.mock.calls[1]?.[0].with.activities).toMatchObject({
        nodes: { filter: { and: [{ hasData: [ACTIVITY_VIEW] }, { containsAny: { property: ['cdf_cdm', 'CogniteActivity/v1', 'timeSeries'], values: [{ space: 'sp.test', externalId: 'ts1' }] } }] } },
      });
      expect(linked?.activities.map((activity) => activity.name)).toEqual(['Direct', 'ViaSeries']);
    });

    it('makes no second query when the asset has no time series', async () => {
      // Arrange
      const { client, query } = makeClient({ store: [makeNode(ASSET_VIEW, 'a1')] });

      // Act
      await makeService(client).asset(ref('a1'));

      // Assert
      expect(query).toHaveBeenCalledTimes(1);
    });

    it('keeps at most the cap per kind and says the list was cut', async () => {
      // Arrange
      const many = Array.from({ length: MAX_RELATED + 1 }, (_, index) => makeNode(FILE_VIEW, `f${index}`, { name: `File ${String(index).padStart(4, '0')}` }));
      const { client } = makeClient({ store: [makeNode(ASSET_VIEW, 'a1')], answers: () => ({ timeSeries: [], activities: [], files: many }) });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      expect(linked?.files).toHaveLength(MAX_RELATED);
      expect(linked?.truncated).toBe(true);
    });

    it('says the list was cut when more time series exist than can be checked for activities', async () => {
      // Arrange
      const series = Array.from({ length: 101 }, (_, index) => makeNode(TIME_SERIES_VIEW, `ts${index}`));
      let call = 0;
      const { client, query } = makeClient({
        store: [makeNode(ASSET_VIEW, 'a1')],
        answers: (): Answers => {
          call += 1;
          return call === 1 ? { timeSeries: series, activities: [], files: [] } : { activities: [] };
        },
      });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      const followed = JSON.stringify(query.mock.calls[1]?.[0].with.activities).match(/"externalId":"ts\d+"/g) ?? [];
      expect(followed).toHaveLength(100);
      expect(linked?.truncated).toBe(true);
    });

    it('retries a transient failure of the related query', async () => {
      // Arrange
      const { client, query } = makeClient({ store: [makeNode(ASSET_VIEW, 'a1')] });
      query.mockReset();
      query.mockRejectedValueOnce({ status: 429 }).mockResolvedValue({ items: { timeSeries: [], activities: [], files: [] }, nextCursor: {} });

      // Act
      const linked = await makeService(client).asset(ref('a1'));

      // Assert
      expect(linked?.asset.ref.externalId).toBe('a1');
      expect(query).toHaveBeenCalledTimes(2);
    });

    it('rejects with the original error on a permanent failure', async () => {
      // Arrange
      const failure = { status: 403 };
      const { client, retrieve } = makeClient();
      retrieve.mockReset();
      retrieve.mockRejectedValue(failure);

      // Act / Assert
      await expect(makeService(client).asset(ref('a1'))).rejects.toBe(failure);
    });
  });

  describe('timeSeries', () => {
    it('is null when the time series does not exist', async () => {
      // Arrange
      const { client } = makeClient();

      // Act / Assert
      await expect(makeService(client).timeSeries(ref('missing'))).resolves.toBeNull();
    });

    it('reads its assets by ID and finds the activities that use it and the files of its assets', async () => {
      // Arrange
      const { client, retrieve, query } = makeClient({
        store: [
          makeNode(TIME_SERIES_VIEW, 'ts1', { name: 'Pressure', assets: [ref('a1'), ref('a2')] }),
          makeNode(ASSET_VIEW, 'a1', { name: 'Pump A' }),
          makeNode(ASSET_VIEW, 'a2', { name: 'Valve B' }),
        ],
        answers: () => ({ activities: [makeNode(ACTIVITY_VIEW, 'act1', { name: 'Inspection' })], files: [makeNode(FILE_VIEW, 'f1', { name: 'manual.pdf' })] }),
      });

      // Act
      const linked = await makeService(client).timeSeries(ref('ts1'));

      // Assert
      expect(retrieve).toHaveBeenCalledWith(expect.objectContaining({ sources: [{ source: ASSET_VIEW }], items: [expect.objectContaining({ externalId: 'a1' }), expect.objectContaining({ externalId: 'a2' })] }));
      const request = query.mock.calls[0]?.[0];
      expect(request?.with.activities).toMatchObject({
        nodes: { filter: { and: [{ hasData: [ACTIVITY_VIEW] }, { containsAny: { property: ['cdf_cdm', 'CogniteActivity/v1', 'timeSeries'], values: [{ space: 'sp.test', externalId: 'ts1' }] } }] } },
      });
      expect(request?.with.files).toMatchObject({
        nodes: { filter: { and: [{ hasData: [FILE_VIEW] }, { containsAny: { property: ['cdf_cdm', 'CogniteFile/v1', 'assets'], values: [{ space: 'sp.test', externalId: 'a1' }, { space: 'sp.test', externalId: 'a2' }] } }] } },
      });
      expect(linked?.assets.map((asset) => asset.name)).toEqual(['Pump A', 'Valve B']);
      expect(linked?.activities.map((activity) => activity.name)).toEqual(['Inspection']);
      expect(linked?.files.map((file) => file.name)).toEqual(['manual.pdf']);
      expect(linked?.truncated).toBe(false);
    });

    it('does not look for files when the time series has no assets, but still finds its activities', async () => {
      // Arrange
      const { client, query } = makeClient({ store: [makeNode(TIME_SERIES_VIEW, 'ts1')] });

      // Act
      const linked = await makeService(client).timeSeries(ref('ts1'));

      // Assert
      expect(Object.keys(query.mock.calls[0]?.[0].with ?? {})).toEqual(['activities']);
      expect(linked?.assets).toEqual([]);
      expect(linked?.files).toEqual([]);
    });

    it('says the lists were cut when the series has more assets than can be followed', async () => {
      // Arrange
      const assets = Array.from({ length: 101 }, (_, index) => ref(`a${index}`));
      const { client } = makeClient({ store: [makeNode(TIME_SERIES_VIEW, 'ts1', { assets })] });

      // Act
      const linked = await makeService(client).timeSeries(ref('ts1'));

      // Assert
      expect(linked?.truncated).toBe(true);
    });
  });

  describe('activity', () => {
    it('is null when the activity does not exist', async () => {
      // Arrange
      const { client } = makeClient();

      // Act / Assert
      await expect(makeService(client).activity(ref('missing'))).resolves.toBeNull();
    });

    it('reads the time series it uses, joins its assets with those of the time series, and finds their files', async () => {
      // Arrange
      const { client, query } = makeClient({
        store: [
          makeNode(ACTIVITY_VIEW, 'act1', { name: 'Inspection', assets: [ref('a1')], timeSeries: [ref('ts1')] }),
          makeNode(TIME_SERIES_VIEW, 'ts1', { name: 'Pressure', assets: [ref('a1'), ref('a2')] }),
          makeNode(ASSET_VIEW, 'a1', { name: 'Pump A' }),
          makeNode(ASSET_VIEW, 'a2', { name: 'Valve B' }),
        ],
        answers: () => ({ files: [makeNode(FILE_VIEW, 'f1', { name: 'manual.pdf' })] }),
      });

      // Act
      const linked = await makeService(client).activity(ref('act1'));

      // Assert
      expect(linked?.timeSeries.map((series) => series.name)).toEqual(['Pressure']);
      expect(linked?.assets.map((asset) => asset.name)).toEqual(['Pump A', 'Valve B']);
      expect(linked?.files.map((file) => file.name)).toEqual(['manual.pdf']);
      expect(JSON.stringify(query.mock.calls[0]?.[0].with.files)).toContain('a2');
    });

    it('has nothing related when it references no assets or time series, and makes no related query', async () => {
      // Arrange
      const { client, query } = makeClient({ store: [makeNode(ACTIVITY_VIEW, 'act1')] });

      // Act
      const linked = await makeService(client).activity(ref('act1'));

      // Assert
      expect(linked).toMatchObject({ assets: [], timeSeries: [], files: [], truncated: false });
      expect(query).not.toHaveBeenCalled();
    });
  });
});

type ClientOptions = {
  /** Nodes that exist, found by `retrieve` through their external ID. */
  store?: NodeDefinition[];
  /** What `query` returns for each result expression; empty by default. */
  answers?: (request: QueryRequest) => Answers;
};

function makeClient({ store = [], answers }: ClientOptions = {}) {
  const retrieve = vi.fn<Retrieve>(({ items }) =>
    Promise.resolve({ items: items.flatMap((item) => store.filter((node) => node.externalId === item.externalId && node.space === item.space)) })
  );
  const query = vi.fn<Query>((request) => {
    const given = answers?.(request) ?? {};
    const items: Answers = {};
    for (const name of Object.keys(request.with)) items[name] = given[name] ?? [];
    return Promise.resolve({ items, nextCursor: {} });
  });
  const client: RelatedClient = { retrieve, query };
  return { client, retrieve, query };
}

function makeService(client: RelatedClient) {
  return createRelatedService(client, {
    taskRunner: new ConcurrencyLimitedTaskRunner(4),
    retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 1, sleep: () => Promise.resolve(), random: () => 1 },
  });
}
