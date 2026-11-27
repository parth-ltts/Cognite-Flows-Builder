import { describe, expect, it } from 'vitest';

import { DEFAULT_ASSETS_STATE, isAssetsTab, isBrowseView, parseAssetsState } from './assetsState';

describe(parseAssetsState.name, () => {
  it('parses a valid state', () => {
    // Arrange
    const state = {
      view: 'activities',
      selectedAssetKey: 'sp:a1',
      selectedTimeSeriesKey: 'sp:ts1',
      selectedActivityKey: 'sp:act1',
      tab: 'files',
      range: '30d',
      search: 'pump',
    };

    // Act / Assert
    expect(parseAssetsState(JSON.stringify(state))).toEqual(state);
  });

  it('fills defaults for missing fields', () => {
    expect(parseAssetsState('{}')).toEqual(DEFAULT_ASSETS_STATE);
  });

  it('reads state saved before the view and per-view selections existed', () => {
    // Arrange
    const legacy = JSON.stringify({ selectedAssetKey: 'sp:a1', tab: 'files', search: 'x' });

    // Act / Assert
    expect(parseAssetsState(legacy)).toEqual({
      ...DEFAULT_ASSETS_STATE,
      selectedAssetKey: 'sp:a1',
      tab: 'files',
      search: 'x',
    });
  });

  it('defaults to the last 24 hours when no range was saved', () => {
    expect(parseAssetsState('{}')?.range).toBe('24h');
  });

  it('accepts explicit null selections', () => {
    const raw = JSON.stringify({ selectedAssetKey: null, selectedTimeSeriesKey: null, selectedActivityKey: null });
    expect(parseAssetsState(raw)).toEqual(DEFAULT_ASSETS_STATE);
  });

  it.each([
    ['malformed JSON', '{nope'],
    ['a non-object', '"text"'],
    ['null', 'null'],
    ['a numeric asset selection', JSON.stringify({ selectedAssetKey: 5 })],
    ['a numeric time series selection', JSON.stringify({ selectedTimeSeriesKey: 5 })],
    ['a numeric activity selection', JSON.stringify({ selectedActivityKey: 5 })],
    ['an unknown tab', JSON.stringify({ tab: 'nope' })],
    ['an unknown view', JSON.stringify({ view: 'nope' })],
    ['an unknown range', JSON.stringify({ range: '2d' })],
    ['a numeric range', JSON.stringify({ range: 24 })],
    ['a non-string search', JSON.stringify({ search: 5 })],
  ])('returns null for %s', (_label, raw) => {
    expect(parseAssetsState(raw)).toBeNull();
  });
});

describe(isAssetsTab.name, () => {
  it('accepts the three tabs only', () => {
    expect(['timeSeries', 'activities', 'files'].every(isAssetsTab)).toBe(true);
    expect(isAssetsTab('assets')).toBe(false);
    expect(isAssetsTab(undefined)).toBe(false);
  });
});

describe(isBrowseView.name, () => {
  it('accepts the three views only', () => {
    expect(['assets', 'timeSeries', 'activities'].every(isBrowseView)).toBe(true);
    expect(isBrowseView('files')).toBe(false);
    expect(isBrowseView(undefined)).toBe(false);
  });
});
