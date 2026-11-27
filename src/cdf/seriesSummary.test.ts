import { describe, expect, it } from 'vitest';

import { describeSeries, summarize } from './seriesSummary';
import type { SeriesPoint } from './types';

describe(summarize.name, () => {
  it('returns null when there are no points', () => {
    expect(summarize([])).toBeNull();
  });

  it('computes count, extremes, mean, first, last and change', () => {
    // Arrange
    const points = [point(1_000, 2), point(2_000, 6), point(3_000, 4)];

    // Act
    const summary = summarize(points);

    // Assert
    expect(summary).toEqual({
      count: 3,
      min: 2,
      max: 6,
      mean: 4,
      first: points[0],
      last: points[2],
      change: 2,
    });
  });

  it('handles a single point', () => {
    // Act
    const summary = summarize([point(1_000, 5)]);

    // Assert
    expect(summary).toMatchObject({ count: 1, min: 5, max: 5, mean: 5, change: 0 });
  });

  it('finds the extremes regardless of order and for negative values', () => {
    expect(summarize([point(1, -3), point(2, -9), point(3, -1)])).toMatchObject({ min: -9, max: -1 });
  });
});

describe(describeSeries.name, () => {
  it('describes a numeric series with its unit, range, extremes and trend', () => {
    // Arrange
    const summary = summarize([point(1_000, 1.2), point(2_000, 3.4), point(3_000, 3)]);

    // Act
    const text = describeSeries({ name: 'Pressure', unit: 'bar', kind: 'numeric', summary, rangeDescription: 'the last 24 hours' });

    // Assert
    expect(text).toBe(
      'Pressure over the last 24 hours: 3 points, from 1.2 bar to 3.4 bar, average 2.533 bar. Last value 3 bar, up 1.8 bar from the first point.'
    );
  });

  it('says a value went down, and that it did not change', () => {
    // Arrange
    const down = summarize([point(1, 5), point(2, 3)]);
    const flat = summarize([point(1, 5), point(2, 5)]);

    // Act / Assert
    expect(describeSeries({ name: 'T', unit: null, kind: 'numeric', summary: down, rangeDescription: 'the last hour' })).toContain(
      'down 2 from the first point'
    );
    expect(describeSeries({ name: 'T', unit: null, kind: 'numeric', summary: flat, rangeDescription: 'the last hour' })).toContain(
      'unchanged from the first point'
    );
  });

  it('uses singular wording for a single point', () => {
    // Arrange
    const summary = summarize([point(1_000, 5)]);

    // Act
    const text = describeSeries({ name: 'T', unit: 'bar', kind: 'numeric', summary, rangeDescription: 'the last hour' });

    // Assert
    expect(text).toContain('1 point');
    expect(text).not.toContain('from the first point');
  });

  it('describes a state series by its readings and last state', () => {
    // Arrange
    const summary = summarize([point(1_000, 0, 'OFF'), point(2_000, 1, 'ON')]);

    // Act
    const text = describeSeries({ name: 'Pump', unit: null, kind: 'state', summary, rangeDescription: 'the last 7 days' });

    // Assert
    expect(text).toBe('Pump over the last 7 days: 2 readings. Last state ON.');
  });

  it('falls back to the state number when the state has no name', () => {
    // Arrange
    const summary = summarize([point(1_000, 3, null)]);

    // Act
    const text = describeSeries({ name: 'Pump', unit: null, kind: 'state', summary, rangeDescription: 'the last hour' });

    // Assert
    expect(text).toBe('Pump over the last hour: 1 reading. Last state 3.');
  });

  it('says there is no data when the summary is empty', () => {
    // Act
    const text = describeSeries({ name: 'Pressure', unit: 'bar', kind: 'numeric', summary: null, rangeDescription: 'the last 24 hours' });

    // Assert
    expect(text).toBe('Pressure has no datapoints in the last 24 hours.');
  });
});

function point(timestamp: number, value: number, label: string | null = null): SeriesPoint {
  return { timestamp, value, label };
}
