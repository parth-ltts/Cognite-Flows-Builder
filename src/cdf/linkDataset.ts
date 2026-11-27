import { refKey, type CdfActivity, type CdfAsset, type CdfDataset, type CdfFile, type CdfTimeSeries, type InstanceRef } from './types';

export type LinkedAsset = {
  asset: CdfAsset;
  timeSeries: CdfTimeSeries[];
  /** Activities that reference the asset directly, or use one of the asset's time series. */
  activities: CdfActivity[];
  files: CdfFile[];
};

export type LinkedTimeSeries = {
  timeSeries: CdfTimeSeries;
  assets: CdfAsset[];
  /** Activities that use this time series. */
  activities: CdfActivity[];
  /** Files of this time series' assets (`CogniteFile` has no direct relation to time series). */
  files: CdfFile[];
};

export type LinkedActivity = {
  activity: CdfActivity;
  /** Directly referenced assets plus the assets of the time series it uses. */
  assets: CdfAsset[];
  timeSeries: CdfTimeSeries[];
  /** Files of this activity's assets (`CogniteFile` has no direct relation to activities). */
  files: CdfFile[];
};

export type LinkedDataset = {
  assets: LinkedAsset[];
  timeSeries: LinkedTimeSeries[];
  activities: LinkedActivity[];
  files: CdfFile[];
  totals: { assets: number; timeSeries: number; activities: number; files: number };
  /** Fetched items that do not resolve to any known asset; counted so nothing is silently dropped. */
  unlinked: { timeSeries: number; activities: number; files: number };
};

type Keyed = { key: string };

/** Keeps first-seen order and drops duplicates by `key`. */
class KeyedSet<T extends Keyed> {
  private readonly items = new Map<string, T>();

  add(item: T | undefined): void {
    if (item && !this.items.has(item.key)) this.items.set(item.key, item);
  }

  addAll(items: Iterable<T>): void {
    for (const item of items) this.add(item);
  }

  toArray(): T[] {
    return [...this.items.values()];
  }
}

function indexByKey<T extends Keyed>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.key, item]));
}

function resolve<T extends Keyed>(refs: InstanceRef[], index: Map<string, T>): T[] {
  const found = new KeyedSet<T>();
  for (const ref of refs) found.add(index.get(refKey(ref)));
  return found.toArray();
}

function groupBy<T extends Keyed>(items: T[], keysOf: (item: T) => string[]): Map<string, T[]> {
  const groups = new Map<string, KeyedSet<T>>();
  for (const item of items) {
    for (const key of keysOf(item)) {
      const group = groups.get(key) ?? new KeyedSet<T>();
      group.add(item);
      groups.set(key, group);
    }
  }
  return new Map([...groups].map(([key, group]) => [key, group.toArray()]));
}

function collect<T extends Keyed>(keys: Iterable<string>, groups: Map<string, T[]>): T[] {
  const result = new KeyedSet<T>();
  for (const key of keys) result.addAll(groups.get(key) ?? []);
  return result.toArray();
}

const refKeys = (refs: InstanceRef[]) => refs.map(refKey);

export function linkDataset(dataset: CdfDataset): LinkedDataset {
  const assetIndex = indexByKey(dataset.assets);
  const timeSeriesIndex = indexByKey(dataset.timeSeries);

  const timeSeriesByAsset = groupBy(dataset.timeSeries, (series) => refKeys(series.assets));
  const filesByAsset = groupBy(dataset.files, (file) => refKeys(file.assets));
  const activitiesByTimeSeries = groupBy(dataset.activities, (activity) => refKeys(activity.timeSeries));

  // Asset keys an activity belongs to: direct references plus the assets of the time series it uses.
  const assetKeysOfActivity = (activity: CdfActivity): string[] => {
    const viaTimeSeries = resolve(activity.timeSeries, timeSeriesIndex).flatMap((series) => refKeys(series.assets));
    return [...new Set([...refKeys(activity.assets), ...viaTimeSeries])];
  };
  const activitiesByAsset = groupBy(dataset.activities, assetKeysOfActivity);

  const assets: LinkedAsset[] = dataset.assets.map((asset) => ({
    asset,
    timeSeries: timeSeriesByAsset.get(asset.key) ?? [],
    activities: activitiesByAsset.get(asset.key) ?? [],
    files: filesByAsset.get(asset.key) ?? [],
  }));

  const timeSeries: LinkedTimeSeries[] = dataset.timeSeries.map((series) => ({
    timeSeries: series,
    assets: resolve(series.assets, assetIndex),
    activities: activitiesByTimeSeries.get(series.key) ?? [],
    files: collect(refKeys(series.assets), filesByAsset),
  }));

  const activities: LinkedActivity[] = dataset.activities.map((activity) => {
    const assetKeys = assetKeysOfActivity(activity);
    return {
      activity,
      assets: assetKeys.flatMap((key) => assetIndex.get(key) ?? []),
      timeSeries: resolve(activity.timeSeries, timeSeriesIndex),
      files: collect(assetKeys, filesByAsset),
    };
  });

  return {
    assets,
    timeSeries,
    activities,
    files: dataset.files,
    totals: {
      assets: dataset.assets.length,
      timeSeries: dataset.timeSeries.length,
      activities: dataset.activities.length,
      files: dataset.files.length,
    },
    unlinked: {
      timeSeries: timeSeries.filter((item) => item.assets.length === 0).length,
      activities: activities.filter((item) => item.assets.length === 0).length,
      files: dataset.files.filter((file) => resolve(file.assets, assetIndex).length === 0).length,
    },
  };
}
