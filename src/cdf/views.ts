import type { ViewReference } from '@cognite/sdk';

const CORE_DATA_MODEL_SPACE = 'cdf_cdm';

function coreView(externalId: string): ViewReference {
  return { type: 'view', space: CORE_DATA_MODEL_SPACE, externalId, version: 'v1' };
}

export const ASSET_VIEW = coreView('CogniteAsset');
export const TIME_SERIES_VIEW = coreView('CogniteTimeSeries');
export const ACTIVITY_VIEW = coreView('CogniteActivity');
export const FILE_VIEW = coreView('CogniteFile');
