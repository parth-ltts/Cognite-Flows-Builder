import { describe, expect, it } from 'vitest';

import { DEFAULT_RANGE, RANGE_PRESETS, getPreset, isRangePreset, suggestRange, windowFor } from './chartRange';

describe(isRangePreset.name, () => {
  it('accepts every preset and nothing else', () => {
    expect(RANGE_PRESETS.every((preset) => isRangePreset(preset.value))).toBe(true);
    expect(isRangePreset('2d')).toBe(false);
    expect(isRangePreset(undefined)).toBe(false);
    expect(isRangePreset(24)).toBe(false);
  });
});

describe(getPreset.name, () => {
  it('returns the definition of a preset', () => {
    expect(getPreset('7d')).toMatchObject({ value: '7d', label: '7d', description: 'the last 7 days' });
  });
});

describe(windowFor.name, () => {
  it('ends now and starts one preset length earlier', () => {
    // Arrange
    const now = Date.UTC(2024, 5, 15, 12, 0);

    // Act
    const window = windowFor('24h', now);

    // Assert
    expect(window).toEqual({ start: now - 24 * 60 * 60 * 1000, end: now });
  });

  it.each(RANGE_PRESETS.map((preset) => preset.value))('has a positive length for %s', (value) => {
    const window = windowFor(value, 1_000_000_000_000);
    expect(window.end - window.start).toBeGreaterThan(0);
  });
});

describe(suggestRange.name, () => {
  const now = Date.UTC(2024, 5, 15, 12, 0);
  const ago = (ms: number) => now - ms;
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;

  it.each([
    ['30 minutes ago', ago(30 * 60_000), '1h'],
    ['5 hours ago', ago(5 * HOUR), '24h'],
    ['3 days ago', ago(3 * DAY), '7d'],
    ['20 days ago', ago(20 * DAY), '30d'],
    ['60 days ago', ago(60 * DAY), '90d'],
    ['260 days ago', ago(260 * DAY), '1y'],
  ])('suggests the shortest range that reaches a datapoint from %s', (_label, at, expected) => {
    expect(suggestRange(at, now)).toBe(expected);
  });

  it('includes a datapoint exactly at the edge of a range', () => {
    expect(suggestRange(ago(24 * HOUR), now)).toBe('24h');
  });

  it('suggests the shortest range for a datapoint in the future (clock skew)', () => {
    expect(suggestRange(now + HOUR, now)).toBe('1h');
  });

  it('suggests nothing when the datapoint is older than the longest range', () => {
    expect(suggestRange(ago(400 * DAY), now)).toBeNull();
  });
});

describe('RANGE_PRESETS', () => {
  it('aggregates to a bounded number of points for every preset', () => {
    // Arrange
    const unitMs: Record<string, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 };

    // Act / Assert
    for (const preset of RANGE_PRESETS) {
      const match = /^(\d+)([mhd])$/.exec(preset.granularity);
      expect(match, `granularity of ${preset.value}`).not.toBeNull();
      const bucketMs = Number(match?.[1]) * (unitMs[match?.[2] ?? ''] ?? 0);
      const points = preset.ms / bucketMs;
      expect(points).toBeGreaterThanOrEqual(40);
      expect(points).toBeLessThanOrEqual(200);
    }
  });

  it('labels the time axis by hour for short ranges, by day for medium ones and by month for a year', () => {
    expect(RANGE_PRESETS.map((preset) => [preset.value, preset.axis])).toEqual([
      ['1h', 'time'],
      ['24h', 'time'],
      ['7d', 'day'],
      ['30d', 'day'],
      ['90d', 'day'],
      ['1y', 'month'],
    ]);
  });

  it('defaults to a preset that exists', () => {
    expect(isRangePreset(DEFAULT_RANGE)).toBe(true);
  });
});
