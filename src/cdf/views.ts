import type { ViewReference } from '@cognite/sdk';

const CORE_DATA_MODEL_SPACE = 'cdf_cdm';

function coreView(externalId: string): ViewReference {
  return { type: 'view', space: CORE_DATA_MODEL_SPACE, externalId, version: 'v1' };
}

export const ASSET_VIEW = coreView('CogniteAsset');
export const TIME_SERIES_VIEW = coreView('CogniteTimeSeries');
export const ACTIVITY_VIEW = coreView('CogniteActivity');
export const FILE_VIEW = coreView('CogniteFile');

/**
 * The properties the `query` result sets are read with. Listed explicitly because `query` requires it.
 * Assets are never part of a result set (they are read by ID), so they need no list.
 */
export const TIME_SERIES_PROPERTIES = [
  'name',
  'description',
  'tags',
  'sourceId',
  'type',
  'isStep',
  'sourceUnit',
  'unit',
  'assets',
];
export const ACTIVITY_PROPERTIES = [
  'name',
  'description',
  'tags',
  'sourceId',
  'startTime',
  'endTime',
  'scheduledStartTime',
  'scheduledEndTime',
  'assets',
  'timeSeries',
];
export const FILE_PROPERTIES = [
  'name',
  'description',
  'tags',
  'sourceId',
  'assets',
  'mimeType',
  'directory',
  'isUploaded',
  'uploadedTime',
  'category',
];

/** A view property as a filter/aggregate reference: `[space, 'View/version', property]`. */
export function viewProperty(view: ViewReference, property: string): string[] {
  return [view.space, `${view.externalId}/${view.version}`, property];
}
