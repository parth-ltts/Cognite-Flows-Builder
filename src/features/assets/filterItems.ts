import type { LinkedActivity, LinkedAsset, LinkedTimeSeries } from '@/cdf/linkDataset';

type Searchable = string | null | undefined;

/** Case-insensitive "contains" match on any of the given fields. Empty query matches all. */
function search<T>(items: T[], query: string, fieldsOf: (item: T) => Searchable[]): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) => fieldsOf(item).some((value) => value?.toLowerCase().includes(needle)));
}

function sortByName<T>(items: T[], nameOf: (item: T) => string): T[] {
  return [...items].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
}

export const assetName = ({ asset }: LinkedAsset): string => asset.name ?? asset.ref.externalId;
export const timeSeriesName = ({ timeSeries }: LinkedTimeSeries): string => timeSeries.name ?? timeSeries.ref.externalId;
export const activityName = ({ activity }: LinkedActivity): string => activity.name ?? activity.ref.externalId;

/** Matches on name, external ID, description and tags. */
export function filterAssets(assets: LinkedAsset[], query: string): LinkedAsset[] {
  return search(assets, query, ({ asset }) => [asset.name, asset.ref.externalId, asset.description, ...asset.tags]);
}

export function filterTimeSeries(items: LinkedTimeSeries[], query: string): LinkedTimeSeries[] {
  return search(items, query, ({ timeSeries }) => [
    timeSeries.name,
    timeSeries.ref.externalId,
    timeSeries.description,
    ...timeSeries.tags,
  ]);
}

export function filterActivities(items: LinkedActivity[], query: string): LinkedActivity[] {
  return search(items, query, ({ activity }) => [
    activity.name,
    activity.ref.externalId,
    activity.description,
    ...activity.tags,
  ]);
}

export const sortAssetsByName = (items: LinkedAsset[]): LinkedAsset[] => sortByName(items, assetName);
export const sortTimeSeriesByName = (items: LinkedTimeSeries[]): LinkedTimeSeries[] => sortByName(items, timeSeriesName);
export const sortActivitiesByName = (items: LinkedActivity[]): LinkedActivity[] => sortByName(items, activityName);
