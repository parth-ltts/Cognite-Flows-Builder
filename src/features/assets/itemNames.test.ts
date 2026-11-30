import { describe, expect, it } from 'vitest';

import { activityName, assetName, timeSeriesName } from './itemNames';

import { makeActivity, makeAsset, makeTimeSeries } from '@/__mocks__/cdfNodes';

describe('display names', () => {
  it('use the name when there is one', () => {
    expect(assetName(makeAsset('a1', { name: 'Pump' }))).toBe('Pump');
    expect(timeSeriesName(makeTimeSeries('ts1', { name: 'Pressure' }))).toBe('Pressure');
    expect(activityName(makeActivity('act1', { name: 'Inspection' }))).toBe('Inspection');
  });

  it('fall back to the external ID when there is no name', () => {
    expect(assetName(makeAsset('a1', { name: null }))).toBe('a1');
    expect(timeSeriesName(makeTimeSeries('ts1', { name: null }))).toBe('ts1');
    expect(activityName(makeActivity('act1', { name: null }))).toBe('act1');
  });
});
