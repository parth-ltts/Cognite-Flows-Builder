import type { CogniteClient, NodeOrEdge, QueryRequest, ViewReference } from '@cognite/sdk';

import { chunk, createCaller, defaultCallDeps, type CallDeps, type Caller } from './instanceCalls';
import { mapActivity, mapAsset, mapFile, mapTimeSeries } from './mappers';
import {
  refKey,
  type CdfActivity,
  type CdfFile,
  type InstanceRef,
  type LinkedActivity,
  type LinkedAsset,
  type LinkedTimeSeries,
} from './types';
import {
  ACTIVITY_PROPERTIES,
  ACTIVITY_VIEW,
  ASSET_VIEW,
  FILE_PROPERTIES,
  FILE_VIEW,
  TIME_SERIES_PROPERTIES,
  TIME_SERIES_VIEW,
  viewProperty,
} from './views';

export interface RelatedService {
  /** An asset and its time series, activities and files; null if it does not exist. */
  asset(ref: InstanceRef): Promise<LinkedAsset | null>;
  /** A time series and its assets, the activities that use it, and the files of its assets. */
  timeSeries(ref: InstanceRef): Promise<LinkedTimeSeries | null>;
  /** An activity and its assets, the time series it uses, and the files of its assets. */
  activity(ref: InstanceRef): Promise<LinkedActivity | null>;
}

/** Narrow slice of the SDK that this service depends on. */
export type RelatedClient = Pick<CogniteClient['instances'], 'retrieve' | 'query'>;

/** At most this many related items of one kind are read for the selected item. */
export const MAX_RELATED = 500;

/**
 * Filters such as "references any of these items" are applied with a bounded list of references.
 * Anything beyond it is not followed, and the result is marked as cut.
 */
const MAX_FOLLOWED_REFS = 100;

/** Instance IDs per `retrieve` request. */
const RETRIEVE_BATCH = 1000;

type Mapper<T> = (node: NodeOrEdge) => T | null;

type Expression = {
  view: ViewReference;
  properties: string[];
  /** Property of `view` that holds references. */
  property: string;
  refs: InstanceRef[];
};

type Related<T> = { items: T[]; truncated: boolean };

const byName = <T extends { name: string | null; ref: InstanceRef }>(a: T, b: T): number =>
  (a.name ?? a.ref.externalId).localeCompare(b.name ?? b.ref.externalId);

const toValue = ({ space, externalId }: InstanceRef) => ({ space, externalId });

function unique(refs: InstanceRef[]): InstanceRef[] {
  return [...new Map(refs.map((ref) => [refKey(ref), ref])).values()];
}

/** Maps nodes, drops the one extra item that only exists to detect that a cap was hit, and sorts by name. */
function take<T extends { name: string | null; ref: InstanceRef }>(nodes: NodeOrEdge[], map: Mapper<T>): Related<T> {
  const mapped = nodes.flatMap((node) => map(node) ?? []);
  return { items: mapped.slice(0, MAX_RELATED).sort(byName), truncated: mapped.length > MAX_RELATED };
}

function mergeUnique<T extends { key: string; name: string | null; ref: InstanceRef }>(first: Related<T>, second: Related<T>): Related<T> {
  const merged = [...new Map([...first.items, ...second.items].map((item) => [item.key, item])).values()];
  return { items: merged.slice(0, MAX_RELATED).sort(byName), truncated: first.truncated || second.truncated || merged.length > MAX_RELATED };
}

const none = <T>(): Related<T> => ({ items: [], truncated: false });

class InstancesRelatedService implements RelatedService {
  private readonly client: RelatedClient;
  private readonly call: Caller;

  constructor(client: RelatedClient, call: Caller) {
    this.client = client;
    this.call = call;
  }

  async asset(ref: InstanceRef): Promise<LinkedAsset | null> {
    const asset = await this.retrieveOne(ASSET_VIEW, ref, mapAsset);
    if (!asset) return null;

    const direct = await this.related({
      timeSeries: { view: TIME_SERIES_VIEW, properties: TIME_SERIES_PROPERTIES, property: 'assets', refs: [ref] },
      activities: { view: ACTIVITY_VIEW, properties: ACTIVITY_PROPERTIES, property: 'assets', refs: [ref] },
      files: { view: FILE_VIEW, properties: FILE_PROPERTIES, property: 'assets', refs: [ref] },
    });
    const timeSeries = take(direct.timeSeries ?? [], mapTimeSeries);

    // Activities also count when they use one of the asset's time series.
    const followed = timeSeries.items.slice(0, MAX_FOLLOWED_REFS).map((series) => series.ref);
    const viaTimeSeries = followed.length
      ? take(
          (await this.related({ activities: { view: ACTIVITY_VIEW, properties: ACTIVITY_PROPERTIES, property: 'timeSeries', refs: followed } })).activities ?? [],
          mapActivity
        )
      : none<CdfActivity>();
    const activities = mergeUnique(take(direct.activities ?? [], mapActivity), viaTimeSeries);
    const files = take(direct.files ?? [], mapFile);

    return {
      asset,
      timeSeries: timeSeries.items,
      activities: activities.items,
      files: files.items,
      truncated: timeSeries.truncated || activities.truncated || files.truncated || timeSeries.items.length > followed.length,
    };
  }

  async timeSeries(ref: InstanceRef): Promise<LinkedTimeSeries | null> {
    const timeSeries = await this.retrieveOne(TIME_SERIES_VIEW, ref, mapTimeSeries);
    if (!timeSeries) return null;

    const assetRefs = timeSeries.assets.slice(0, MAX_FOLLOWED_REFS);
    const [assets, related] = await Promise.all([
      this.retrieveMany(ASSET_VIEW, assetRefs, mapAsset),
      this.related({
        activities: { view: ACTIVITY_VIEW, properties: ACTIVITY_PROPERTIES, property: 'timeSeries', refs: [ref] },
        ...(assetRefs.length ? { files: { view: FILE_VIEW, properties: FILE_PROPERTIES, property: 'assets', refs: assetRefs } } : {}),
      }),
    ]);
    const activities = take(related.activities ?? [], mapActivity);
    const files = take(related.files ?? [], mapFile);

    return {
      timeSeries,
      assets: assets.sort(byName),
      activities: activities.items,
      files: files.items,
      truncated: activities.truncated || files.truncated || timeSeries.assets.length > assetRefs.length,
    };
  }

  async activity(ref: InstanceRef): Promise<LinkedActivity | null> {
    const activity = await this.retrieveOne(ACTIVITY_VIEW, ref, mapActivity);
    if (!activity) return null;

    const seriesRefs = activity.timeSeries.slice(0, MAX_FOLLOWED_REFS);
    const timeSeries = await this.retrieveMany(TIME_SERIES_VIEW, seriesRefs, mapTimeSeries);
    const allAssetRefs = unique([...activity.assets, ...timeSeries.flatMap((series) => series.assets)]);
    const assetRefs = allAssetRefs.slice(0, MAX_FOLLOWED_REFS);

    const [assets, related] = await Promise.all([
      this.retrieveMany(ASSET_VIEW, assetRefs, mapAsset),
      assetRefs.length
        ? this.related({ files: { view: FILE_VIEW, properties: FILE_PROPERTIES, property: 'assets', refs: assetRefs } })
        : Promise.resolve<Record<string, NodeOrEdge[]>>({}),
    ]);
    const files = take<CdfFile>(related.files ?? [], mapFile);

    return {
      activity,
      assets: assets.sort(byName),
      timeSeries: timeSeries.sort(byName),
      files: files.items,
      truncated: files.truncated || activity.timeSeries.length > seriesRefs.length || allAssetRefs.length > assetRefs.length,
    };
  }

  private async retrieveOne<T>(view: ViewReference, ref: InstanceRef, map: Mapper<T>): Promise<T | null> {
    const result = await this.call(() =>
      this.client.retrieve({ items: [{ instanceType: 'node', space: ref.space, externalId: ref.externalId }], sources: [{ source: view }] })
    );
    return result.items.flatMap((node) => map(node) ?? [])[0] ?? null;
  }

  private async retrieveMany<T>(view: ViewReference, refs: InstanceRef[], map: Mapper<T>): Promise<T[]> {
    const batches = await Promise.all(
      chunk(refs, RETRIEVE_BATCH).map((batch) =>
        this.call(() =>
          this.client.retrieve({
            items: batch.map(({ space, externalId }) => ({ instanceType: 'node' as const, space, externalId })),
            sources: [{ source: view }],
          })
        )
      )
    );
    return batches.flatMap((result) => result.items.flatMap((node) => map(node) ?? []));
  }

  /**
   * One `query` with a result set per expression: each returns the nodes of its view whose reference
   * property contains any of the given references, capped at one more than the cap to detect overflow.
   */
  private async related(expressions: Record<string, Expression>): Promise<Record<string, NodeOrEdge[]>> {
    const request: QueryRequest = { with: {}, select: {} };
    for (const [name, { view, properties, property, refs }] of Object.entries(expressions)) {
      request.with[name] = {
        nodes: {
          filter: {
            and: [{ hasData: [view] }, { containsAny: { property: viewProperty(view, property), values: refs.map(toValue) } }],
          },
        },
        limit: MAX_RELATED + 1,
      };
      request.select[name] = { sources: [{ source: view, properties }] };
    }
    const result = await this.call(() => this.client.query(request));
    return result.items;
  }
}

export function createRelatedService(client: RelatedClient, overrides: Partial<CallDeps> = {}): RelatedService {
  return new InstancesRelatedService(client, createCaller({ ...defaultCallDeps, ...overrides }));
}
