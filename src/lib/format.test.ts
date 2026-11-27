import { describe, expect, it } from 'vitest';

import { formatAxisTime, formatCompactNumber, formatCount, formatNumber, formatText, formatTimestamp } from './format';

describe(formatTimestamp.name, () => {
  it('formats epoch milliseconds as UTC date and time', () => {
    expect(formatTimestamp(Date.UTC(2024, 0, 2, 3, 4))).toBe('2024-01-02 03:04 UTC');
  });

  it('shows a dash when there is no value', () => {
    expect(formatTimestamp(null)).toBe('—');
  });
});

describe(formatAxisTime.name, () => {
  const at = Date.UTC(2024, 0, 2, 3, 4);

  it.each([
    ['time', '03:04'],
    ['day', 'Jan 2'],
    ['month', 'Jan 2024'],
  ] as const)('formats a %s axis label in UTC', (style, expected) => {
    expect(formatAxisTime(at, style)).toBe(expected);
  });
});

describe(formatText.name, () => {
  it('returns the text, or a dash when null or empty', () => {
    expect(formatText('abc')).toBe('abc');
    expect(formatText(null)).toBe('—');
    expect(formatText('')).toBe('—');
  });
});

describe(formatNumber.name, () => {
  it.each([
    [42, '42'],
    [42.5, '42.5'],
    [1234.5678, '1,235'],
    [0.000123456, '0.0001235'],
    [-3.14159, '-3.142'],
    [0, '0'],
  ])('formats %d as %s with at most four significant digits', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});

describe(formatCount.name, () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1234, '1,234'],
    [1_234_567, '1,234,567'],
  ])('formats the count %d exactly as %s', (value, expected) => {
    expect(formatCount(value)).toBe(expected);
  });
});

describe(formatCompactNumber.name, () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1500, '1.5K'],
    [2_000_000, '2M'],
    [-12_000, '-12K'],
    [0.25, '0.25'],
  ])('formats %d as %s', (value, expected) => {
    expect(formatCompactNumber(value)).toBe(expected);
  });
});
