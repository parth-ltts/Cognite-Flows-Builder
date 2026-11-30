export type InstanceRef = { space: string; externalId: string };

type CommonFields = {
  ref: InstanceRef;
  /** `space:externalId`, stable key for lookups. */
  key: string;
  name: string | null;
  description: string | null;
  tags: string[];
  createdTime: number;
  lastUpdatedTime: number;
};

export type CdfAsset = CommonFields & {
  parent: InstanceRef | null;
  root: InstanceRef | null;
  path: InstanceRef[];
  assetClass: InstanceRef | null;
  type: InstanceRef | null;
  sourceId: string | null;
};

export type CdfTimeSeries = CommonFields & {
  /** Assets this time series belongs to (`CogniteTimeSeries.assets`). */
  assets: InstanceRef[];
  valueType: 'numeric' | 'string' | 'state' | null;
  isStep: boolean | null;
  unit: InstanceRef | null;
  sourceUnit: string | null;
  sourceId: string | null;
};

export type CdfActivity = CommonFields & {
  /** `CogniteActivity.assets` */
  assets: InstanceRef[];
  /** `CogniteActivity.timeSeries`: the time series this activity uses. */
  timeSeries: InstanceRef[];
  startTime: number | null;
  endTime: number | null;
  scheduledStartTime: number | null;
  scheduledEndTime: number | null;
  sourceId: string | null;
};

export type CdfFile = CommonFields & {
  /** `CogniteFile.assets` */
  assets: InstanceRef[];
  mimeType: string | null;
  directory: string | null;
  isUploaded: boolean | null;
  uploadedTime: number | null;
  category: InstanceRef | null;
  sourceId: string | null;
};

/** How many instances each of the four Core Data Model views holds (from aggregates, never by downloading). */
export type Totals = { assets: number; timeSeries: number; activities: number; files: number };

/** How many instances reference no asset at all. Assets themselves cannot be unlinked. */
export type Unlinked = { timeSeries: number; activities: number; files: number };

export type Overview = { totals: Totals; unlinked: Unlinked };

/** One page of a list. `nextCursor` is null when there is nothing more to load. */
export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  /** True when a text search returned as many matches as it was allowed to: there may be more. */
  limited: boolean;
};

/** Related items of one selected item are capped; `truncated` says a cap was hit. */
export type LinkedAsset = {
  asset: CdfAsset;
  timeSeries: CdfTimeSeries[];
  /** Activities that reference the asset directly, or use one of its time series. */
  activities: CdfActivity[];
  files: CdfFile[];
  truncated: boolean;
};

export type LinkedTimeSeries = {
  timeSeries: CdfTimeSeries;
  assets: CdfAsset[];
  /** Activities that use this time series. */
  activities: CdfActivity[];
  /** Files of this time series' assets (`CogniteFile` has no direct relation to time series). */
  files: CdfFile[];
  truncated: boolean;
};

export type LinkedActivity = {
  activity: CdfActivity;
  /** Directly referenced assets plus the assets of the time series it uses. */
  assets: CdfAsset[];
  timeSeries: CdfTimeSeries[];
  /** Files of this activity's assets (`CogniteFile` has no direct relation to activities). */
  files: CdfFile[];
  truncated: boolean;
};

/** One plotted point: `value` is what is drawn; `label` is the state name of a state time series. */
export type SeriesPoint = { timestamp: number; value: number; label: string | null };

/** `string` series hold text and cannot be drawn on an axis, so they carry no points. */
export type SeriesKind = 'numeric' | 'state' | 'string';

export type SeriesData = {
  kind: SeriesKind;
  points: SeriesPoint[];
  /** Where the plotted window ends: the time of the latest datapoint. Null when there is nothing to plot. */
  windowEnd: number | null;
};

/** The most recent datapoint of a time series. */
export type LatestValue = { timestamp: number; value: number | string };

export function refKey(ref: InstanceRef): string {
  return `${ref.space}:${ref.externalId}`;
}

/** Splits a `space:externalId` key. Spaces cannot contain a colon, external IDs can, so split at the first one. */
export function parseRefKey(key: string): InstanceRef | null {
  const split = key.indexOf(':');
  if (split <= 0 || split === key.length - 1) return null;
  return { space: key.slice(0, split), externalId: key.slice(split + 1) };
}
