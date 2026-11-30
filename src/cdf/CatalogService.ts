import type { CogniteClient, NodeOrEdge, ViewReference } from '@cognite/sdk';

import { createCaller, defaultCallDeps, type CallDeps, type Caller } from './instanceCalls';
import { mapActivity, mapAsset, mapTimeSeries } from './mappers';
import type { CdfActivity, CdfAsset, CdfTimeSeries, Overview, Page } from './types';
import { ACTIVITY_VIEW, ASSET_VIEW, FILE_VIEW, TIME_SERIES_VIEW, viewProperty } from './views';

export type PageRequest = {
  /** Free text; blank means no search. */
  search: string;
  /** Where the previous page ended, or null for the first page. Ignored while searching. */
  cursor: string | null;
};

export interface CatalogService {
  /** Counts of every view and of the items without an asset, from aggregates: nothing is downloaded. */
  overview(): Promise<Overview>;
  assets(request: PageRequest): Promise<Page<CdfAsset>>;
  timeSeries(request: PageRequest): Promise<Page<CdfTimeSeries>>;
  activities(request: PageRequest): Promise<Page<CdfActivity>>;
}

/** Narrow slice of the SDK that this service depends on. */
export type CatalogClient = Pick<CogniteClient['instances'], 'aggregate' | 'list' | 'search'>;

/** A page is small enough to render at once; the user asks for more. */
export const PAGE_SIZE = 100;

class InstancesCatalogService implements CatalogService {
  private readonly client: CatalogClient;
  private readonly call: Caller;

  constructor(client: CatalogClient, call: Caller) {
    this.client = client;
    this.call = call;
  }

  async overview(): Promise<Overview> {
    const [assets, timeSeries, activities, files, unlinkedTimeSeries, unlinkedActivities, unlinkedFiles] = await Promise.all([
      this.count(ASSET_VIEW),
      this.count(TIME_SERIES_VIEW),
      this.count(ACTIVITY_VIEW),
      this.count(FILE_VIEW),
      this.count(TIME_SERIES_VIEW, withoutAssets(TIME_SERIES_VIEW)),
      this.count(ACTIVITY_VIEW, withoutAssets(ACTIVITY_VIEW)),
      this.count(FILE_VIEW, withoutAssets(FILE_VIEW)),
    ]);
    return {
      totals: { assets, timeSeries, activities, files },
      unlinked: { timeSeries: unlinkedTimeSeries, activities: unlinkedActivities, files: unlinkedFiles },
    };
  }

  assets(request: PageRequest): Promise<Page<CdfAsset>> {
    return this.page(ASSET_VIEW, mapAsset, request);
  }

  timeSeries(request: PageRequest): Promise<Page<CdfTimeSeries>> {
    return this.page(TIME_SERIES_VIEW, mapTimeSeries, request);
  }

  activities(request: PageRequest): Promise<Page<CdfActivity>> {
    return this.page(ACTIVITY_VIEW, mapActivity, request);
  }

  private async count(view: ViewReference, filter?: Filter): Promise<number> {
    const result = await this.call(() =>
      this.client.aggregate({ view, instanceType: 'node', aggregates: [{ count: {} }], ...(filter ? { filter } : {}) })
    );
    const aggregate = result.items[0]?.aggregates[0];
    return aggregate && 'value' in aggregate && typeof aggregate.value === 'number' ? aggregate.value : 0;
  }

  private async page<T>(view: ViewReference, map: (node: NodeOrEdge) => T | null, { search, cursor }: PageRequest): Promise<Page<T>> {
    const query = search.trim();

    if (query) {
      // Text search is served by the search index; it returns the best matches, not a cursor.
      const result = await this.call(() =>
        this.client.search({ view, query, instanceType: 'node', properties: ['name', 'description'], limit: PAGE_SIZE })
      );
      return { items: mapAll(result.items, map), nextCursor: null, limited: result.items.length >= PAGE_SIZE };
    }

    const result = await this.call(() =>
      this.client.list({ instanceType: 'node', sources: [{ source: view }], limit: PAGE_SIZE, cursor: cursor ?? undefined })
    );
    return { items: mapAll(result.items, map), nextCursor: result.nextCursor ?? null, limited: false };
  }
}

type Filter = NonNullable<Parameters<CatalogClient['aggregate']>[0]['filter']>;

/** Instances of `view` whose `assets` property is empty or missing. */
function withoutAssets(view: ViewReference): Filter {
  return { not: { exists: { property: viewProperty(view, 'assets') } } };
}

function mapAll<T>(nodes: NodeOrEdge[], map: (node: NodeOrEdge) => T | null): T[] {
  return nodes.flatMap((node) => map(node) ?? []);
}

export function createCatalogService(client: CatalogClient, overrides: Partial<CallDeps> = {}): CatalogService {
  return new InstancesCatalogService(client, createCaller({ ...defaultCallDeps, ...overrides }));
}
