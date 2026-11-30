import type { CdfActivity, CdfAsset, CdfTimeSeries } from '@/cdf/types';

/** What to call an item on screen: its name, or its external ID when it has none. */
export const assetName = (asset: CdfAsset): string => asset.name ?? asset.ref.externalId;
export const timeSeriesName = (series: CdfTimeSeries): string => series.name ?? series.ref.externalId;
export const activityName = (activity: CdfActivity): string => activity.name ?? activity.ref.externalId;
