import { describe, expect, it } from 'vitest';

import { formatLatest } from './latestCell';

describe(formatLatest.name, () => {
  it('shows the value with the time it was recorded', () => {
    // Arrange
    const latest = { timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 42.5 };

    // Act / Assert
    expect(formatLatest(latest, 'success')).toBe('42.5 (2024-01-02 03:04 UTC)');
  });

  it('shows string values as they are', () => {
    expect(formatLatest({ timestamp: Date.UTC(2024, 0, 2, 3, 4), value: 'ON' }, 'success')).toBe('ON (2024-01-02 03:04 UTC)');
  });

  it('shows a loading marker while the values are loading', () => {
    expect(formatLatest(undefined, 'pending')).toBe('Loading…');
  });

  it.each(['idle', 'success', 'error'] as const)('shows a dash when there is no value and the status is %s', (status) => {
    expect(formatLatest(undefined, status)).toBe('—');
  });

  it('prefers a known value over the loading marker', () => {
    expect(formatLatest({ timestamp: 0, value: 1 }, 'pending')).toContain('1 (');
  });
});
