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

/** Everything fetched from the four Core Data Model views, before linking. */
export type CdfDataset = {
  assets: CdfAsset[];
  timeSeries: CdfTimeSeries[];
  activities: CdfActivity[];
  files: CdfFile[];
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
