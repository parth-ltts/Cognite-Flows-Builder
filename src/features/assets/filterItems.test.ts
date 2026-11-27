import { describe, expect, it } from 'vitest';

import {
  activityName,
  assetName,
  filterActivities,
  filterAssets,
  filterTimeSeries,
  sortActivitiesByName,
  sortAssetsByName,
  sortTimeSeriesByName,
  timeSeriesName,
} from './filterItems';

import { makeActivity, makeAsset, makeTimeSeries } from '@/__mocks__/cdfNodes';
import type { LinkedActivity, LinkedAsset, LinkedTimeSeries } from '@/cdf/linkDataset';

describe(filterAssets.name, () => {
  const assets = [
    linkedAsset('pump-1', { name: 'Pump One', description: 'Feeds the boiler', tags: ['rotating'] }),
    linkedAsset('valve-9', { name: 'Valve Nine', description: null, tags: ['critical'] }),
  ];

  it('returns every asset for an empty or blank query', () => {
    expect(filterAssets(assets, '')).toBe(assets);
    expect(filterAssets(assets, '   ')).toBe(assets);
  });

  it.each([
    ['name', 'pump one'],
    ['external ID', 'VALVE-9'],
    ['description', 'boiler'],
    ['tag', 'critical'],
  ])('matches on %s, ignoring case', (_field, query) => {
    expect(filterAssets(assets, query)).toHaveLength(1);
  });

  it('returns nothing when no field matches', () => {
    expect(filterAssets(assets, 'compressor')).toEqual([]);
  });
});

describe(filterTimeSeries.name, () => {
  const items = [
    linkedTimeSeries('ts-pressure', { name: 'Pressure', description: 'Inlet side', tags: ['process'] }),
    linkedTimeSeries('ts-temp', { name: 'Temperature' }),
  ];

  it.each([
    ['name', 'pressure'],
    ['external ID', 'TS-PRESSURE'],
    ['description', 'inlet'],
    ['tag', 'process'],
  ])('matches on %s, ignoring case', (_field, query) => {
    expect(filterTimeSeries(items, query).map(timeSeriesName)).toEqual(['Pressure']);
  });

  it('returns every time series for a blank query and none when nothing matches', () => {
    expect(filterTimeSeries(items, ' ')).toBe(items);
    expect(filterTimeSeries(items, 'zzz')).toEqual([]);
  });
});

describe(filterActivities.name, () => {
  const items = [
    linkedActivity('act-inspect', { name: 'Inspection', description: 'Yearly check', tags: ['safety'] }),
    linkedActivity('act-repair', { name: 'Repair' }),
  ];

  it.each([
    ['name', 'inspection'],
    ['external ID', 'ACT-INSPECT'],
    ['description', 'yearly'],
    ['tag', 'safety'],
  ])('matches on %s, ignoring case', (_field, query) => {
    expect(filterActivities(items, query).map(activityName)).toEqual(['Inspection']);
  });

  it('returns every activity for a blank query and none when nothing matches', () => {
    expect(filterActivities(items, '')).toBe(items);
    expect(filterActivities(items, 'zzz')).toEqual([]);
  });
});

describe('sorting by name', () => {
  it('sorts assets without mutating the input, using the external ID when there is no name', () => {
    // Arrange
    const input = [linkedAsset('b', { name: 'Beta' }), linkedAsset('c', { name: null }), linkedAsset('a', { name: 'Alpha' })];

    // Act
    const sorted = sortAssetsByName(input);

    // Assert
    expect(sorted.map(assetName)).toEqual(['Alpha', 'Beta', 'c']);
    expect(input.map(assetName)).toEqual(['Beta', 'c', 'Alpha']);
  });

  it('sorts time series and activities by name', () => {
    expect(
      sortTimeSeriesByName([linkedTimeSeries('b', { name: 'B' }), linkedTimeSeries('a', { name: 'A' })]).map(timeSeriesName)
    ).toEqual(['A', 'B']);
    expect(
      sortActivitiesByName([linkedActivity('b', { name: 'B' }), linkedActivity('a', { name: 'A' })]).map(activityName)
    ).toEqual(['A', 'B']);
  });
});

describe('display names', () => {
  it('fall back to the external ID when there is no name', () => {
    expect(assetName(linkedAsset('x', { name: null }))).toBe('x');
    expect(timeSeriesName(linkedTimeSeries('y', { name: null }))).toBe('y');
    expect(activityName(linkedActivity('z', { name: null }))).toBe('z');
  });
});

function linkedAsset(externalId: string, overrides: Parameters<typeof makeAsset>[1]): LinkedAsset {
  return { asset: makeAsset(externalId, overrides), timeSeries: [], activities: [], files: [] };
}

function linkedTimeSeries(externalId: string, overrides: Parameters<typeof makeTimeSeries>[1]): LinkedTimeSeries {
  return { timeSeries: makeTimeSeries(externalId, overrides), assets: [], activities: [], files: [] };
}

function linkedActivity(externalId: string, overrides: Parameters<typeof makeActivity>[1]): LinkedActivity {
  return { activity: makeActivity(externalId, overrides), assets: [], timeSeries: [], files: [] };
}
