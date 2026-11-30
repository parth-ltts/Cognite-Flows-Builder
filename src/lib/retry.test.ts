import { describe, expect, it, vi } from 'vitest';

import { isTransientError, readRetryAfterMs, withRetry, type RetryOptions } from './retry';

describe(isTransientError.name, () => {
  it.each([408, 425, 429, 500, 503])('treats status %i as transient', (status) => {
    expect(isTransientError({ status })).toBe(true);
  });

  it.each([400, 401, 403, 404])('treats status %i as permanent', (status) => {
    expect(isTransientError({ status })).toBe(false);
  });

  it('treats errors without a numeric status as permanent', () => {
    expect(isTransientError(new Error('x'))).toBe(false);
    expect(isTransientError({ status: 'nope' })).toBe(false);
    expect(isTransientError(null)).toBe(false);
  });
});

describe(withRetry.name, () => {
  it('returns the result without sleeping when the first attempt succeeds', async () => {
    // Arrange
    const options = makeOptions();

    // Act
    const result = await withRetry(() => Promise.resolve('ok'), options);

    // Assert
    expect(result).toBe('ok');
    expect(options.sleep).not.toHaveBeenCalled();
  });

  it('retries transient failures with exponential backoff and then succeeds', async () => {
    // Arrange
    const options = makeOptions();
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce({ status: 429 })
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValue('done');

    // Act
    const result = await withRetry(task, options);

    // Assert
    expect(result).toBe('done');
    expect(task).toHaveBeenCalledTimes(3);
    expect(options.sleep).toHaveBeenNthCalledWith(1, 100);
    expect(options.sleep).toHaveBeenNthCalledWith(2, 200);
  });

  it('spreads waits with jitter between half and all of the backoff', async () => {
    // Arrange
    const options = { ...makeOptions(), random: () => 0 };
    const task = vi.fn<() => Promise<string>>().mockRejectedValueOnce({ status: 503 }).mockResolvedValue('ok');

    // Act
    await withRetry(task, options);

    // Assert
    expect(options.sleep).toHaveBeenCalledWith(50);
  });

  it('waits for the Retry-After the server sent, capped at the maximum', async () => {
    // Arrange
    const options = makeOptions();
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce({ status: 429, headers: { 'Retry-After': '2' } })
      .mockRejectedValueOnce({ status: 429, headers: { 'retry-after': '9999' } })
      .mockResolvedValue('ok');

    // Act
    await withRetry(task, options);

    // Assert
    expect(options.sleep).toHaveBeenNthCalledWith(1, 2000);
    expect(options.sleep).toHaveBeenNthCalledWith(2, 5000);
  });

  it('gives up after the configured number of retries', async () => {
    // Arrange
    const options = makeOptions();
    const failure = { status: 429 };
    const task = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

    // Act / Assert
    await expect(withRetry(task, options)).rejects.toBe(failure);
    expect(task).toHaveBeenCalledTimes(4);
  });

  it('does not retry permanent failures', async () => {
    // Arrange
    const options = makeOptions();
    const failure = { status: 403 };
    const task = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

    // Act / Assert
    await expect(withRetry(task, options)).rejects.toBe(failure);
    expect(task).toHaveBeenCalledTimes(1);
    expect(options.sleep).not.toHaveBeenCalled();
  });
});

describe(readRetryAfterMs.name, () => {
  it('returns null without a usable header', () => {
    expect(readRetryAfterMs(new Error('x'))).toBeNull();
    expect(readRetryAfterMs({ headers: null })).toBeNull();
    expect(readRetryAfterMs({ headers: {} })).toBeNull();
    expect(readRetryAfterMs({ headers: { 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' } })).toBeNull();
  });

  it('reads seconds regardless of header name case', () => {
    expect(readRetryAfterMs({ headers: { 'Retry-After': '3' } })).toBe(3000);
  });
});

function makeOptions(): RetryOptions {
  return { retries: 3, baseDelayMs: 100, maxDelayMs: 5000, sleep: vi.fn(() => Promise.resolve()), random: () => 1 };
}
